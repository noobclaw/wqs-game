"""Provision SandDrift for App Store distribution on a disposable CI worker."""
import base64
import datetime
import json
import os
from pathlib import Path
import plistlib
import re
import secrets
import subprocess
import time
from urllib.parse import urlencode
from urllib.request import Request, urlopen

import jwt
from cryptography.x509.oid import NameOID
from cryptography.hazmat.primitives.serialization import Encoding, pkcs12


API = 'https://api.appstoreconnect.apple.com/v1/'
APP = 'com.wqs.sanddrift'


def clean(value):
    return value.lstrip('\ufeff').strip().lstrip('\ufeff').strip()


def secret(name):
    text = clean(os.environ[name])
    if not text or '\x00' in text:
        raise ValueError('Missing or invalid '+name)
    return text


def binary(name):
    data = base64.b64decode(''.join(secret(name).split()), validate=True)
    return data.removeprefix(b'\xef\xbb\xbf')


def security(*args):
    result = subprocess.run(['security',*args],stdout=subprocess.PIPE)
    if result.returncode:
        raise RuntimeError('Failed security '+args[0])
    return result.stdout


class AppStoreConnect:
    def __init__(self, key_id, issuer, key):
        self.key_id = key_id
        self.issuer = issuer
        self.key = key

    def request(self, url, payload=None):
        if not url.startswith(API):
            raise ValueError('Unexpected App Store Connect URL')
        now = int(time.time())
        token = jwt.encode(
            {'iss': self.issuer, 'iat': now, 'exp': now + 600, 'aud': 'appstoreconnect-v1'},
            self.key, algorithm='ES256', headers={'kid': self.key_id})
        body = json.dumps(payload).encode() if payload is not None else None
        request = Request(url, data=body, headers={
            'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json'})
        with urlopen(request, timeout=60) as response:
            return json.load(response)

    def resources(self, path, filters):
        url = API + path + '?' + urlencode(filters)
        while url:
            page = self.request(url)
            yield from page['data']
            url = page.get('links', {}).get('next')


def matching_profile(api, resource, path, team, der):
    attrs = resource['attributes']
    if attrs.get('profileType') != 'IOS_APP_STORE' or attrs.get('profileState') != 'ACTIVE':
        return None
    if not attrs.get('profileContent'):
        attrs = api.request(API + 'profiles/' + resource['id'])['data']['attributes']
    path.write_bytes(base64.b64decode(attrs['profileContent']))
    metadata = plistlib.loads(security('cms', '-D', '-i', str(path)))
    ent = metadata['Entitlements']
    if (metadata['TeamIdentifier'] != [team] or ent['application-identifier'] != team+'.'+APP or
            der not in metadata['DeveloperCertificates'] or ent.get('get-task-allow') or
            'ProvisionedDevices' in metadata or metadata.get('ProvisionsAllDevices') or
            metadata['ExpirationDate'] <= datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)):
        return None
    return metadata['UUID']


def provision(api, path, team, der):
    bundles = api.resources('bundleIds', {'filter[identifier]': APP, 'filter[platform]': 'IOS'})
    bundle = next((b for b in bundles if b['attributes']['identifier'] == APP), None)
    if not bundle:
        raise ValueError('No registered iOS bundle ID for ' + APP)
    certs = api.resources('certificates', {'filter[certificateType]': 'DISTRIBUTION,IOS_DISTRIBUTION'})
    for cert in certs:
        attrs = cert['attributes']
        if not attrs.get('certificateContent'):
            attrs = api.request(API + 'certificates/' + cert['id'])['data']['attributes']
        if base64.b64decode(attrs['certificateContent']) == der:
            break
    else:
        raise ValueError('No App Store Connect distribution certificate matches the P12')

    for profile in api.resources('profiles', {'filter[profileType]': 'IOS_APP_STORE',
                                               'filter[profileState]': 'ACTIVE'}):
        uuid = matching_profile(api, profile, path, team, der)
        if uuid:
            return uuid

    created = api.request(API + 'profiles', {'data': {
        'type': 'profiles',
        'attributes': {'name': 'SandDrift App Store ' + secrets.token_hex(6),
                       'profileType': 'IOS_APP_STORE'},
        'relationships': {
            'bundleId': {'data': {'type': 'bundleIds', 'id': bundle['id']}},
            'certificates': {'data': [{'type': 'certificates', 'id': cert['id']}]},
        },
    }})
    uuid = matching_profile(api, created['data'], path, team, der)
    if not uuid:
        raise ValueError('Created profile failed SandDrift signing checks')
    return uuid


def prepare():
    os.umask(0o077)
    root = Path(os.environ['RUNNER_TEMP'])
    team = secret('APPLE_TEAM_ID')
    key_id = secret('ASC_API_KEY_ID')
    issuer = secret('ASC_API_ISSUER_ID')
    key = secret('ASC_API_KEY_P8')
    if not key.startswith('-----BEGIN PRIVATE KEY-----'):
        key = clean(binary('ASC_API_KEY_P8').decode('utf-8-sig'))
    password = secret('IOS_CERT_PASSWORD')
    cert = binary('IOS_DIST_CERT_P12')
    if team!='32LC7XDUPD' or not re.fullmatch('[A-Z0-9]+',key_id) or not re.fullmatch('[a-fA-F0-9-]{36}',issuer):
        raise ValueError('Invalid team or API credentials')
    private_key, leaf, _ = pkcs12.load_key_and_certificates(cert, password.encode())
    if not private_key or not leaf or team not in [
            attr.value for attr in leaf.subject.get_attributes_for_oid(NameOID.ORGANIZATIONAL_UNIT_NAME)]:
        raise ValueError('Expected a signing identity for the configured team')
    profile_file = root/'app.mobileprovision'
    api = AppStoreConnect(key_id, issuer, key)
    uuid = provision(api, profile_file, team, leaf.public_bytes(Encoding.DER))
    if not re.fullmatch('[a-fA-F0-9-]{36}',uuid):
        raise ValueError('Invalid profile identifier')
    folder = Path.home()/'Library/Developer/Xcode/UserData/Provisioning Profiles'
    folder.mkdir(parents=True,exist_ok=True)
    keys = root/'private_keys'
    keys.mkdir(exist_ok=True)
    (keys/f'AuthKey_{key_id}.p8').write_text(key+'\n')
    p12 = root/'sign.p12'
    p12.write_bytes(cert)
    chain = str(root/'sanddrift.keychain-db')
    pw = secrets.token_hex(24)
    security('create-keychain','-p',pw,chain)
    security('set-keychain-settings','-lut','3600',chain)
    security('unlock-keychain','-p',pw,chain)
    security('import',str(p12),'-P',password,'-A','-t','cert','-f','pkcs12','-k',chain)
    security('set-key-partition-list','-S','apple-tool:,apple:,codesign:','-s','-k',pw,chain)
    security('list-keychains','-d','user','-s',chain,str(Path.home()/'Library/Keychains/login.keychain-db'))
    if team.encode() not in security('find-identity','-v','-p','codesigning',chain):
        raise ValueError('Wrong distribution identity')
    options = dict(method='app-store-connect',signingStyle='manual',teamID=team,
                   signingCertificate='Apple Distribution',provisioningProfiles={APP:uuid},
                   manageAppVersionAndBuildNumber=False)
    (root/'ExportOptions.plist').write_bytes(plistlib.dumps(options))
    with open(os.environ['GITHUB_ENV'],'a') as env:
        env.write(f'KEY_ID={key_id}\nISSUER={issuer}\nPROFILE={uuid}\n')
    (folder/(uuid+'.mobileprovision')).write_bytes(profile_file.read_bytes())


if __name__=='__main__':
    prepare()
