"""Create/reuse the exact distribution profile on the disposable TestFlight runner."""
import base64
import json
import os
import plistlib
import re
import subprocess
import time
import urllib.request
from pathlib import Path

import jwt
from cryptography.hazmat.primitives.serialization import Encoding, pkcs12


def secret(name):
    text = os.environ[name].strip().lstrip('\ufeff').strip()
    if not text:
        raise RuntimeError(f'Missing {name}')
    return text


def decode(text):
    return base64.b64decode(''.join(text.split()), validate=True)


def security(*args, **kwargs):
    return subprocess.check_output(['security', *args], **kwargs)


team = secret('APPLE_TEAM_ID')
bundle = 'com.wqs.pocketrewind'
kid = secret('ASC_API_KEY_ID')
issuer = secret('ASC_API_ISSUER_ID')
if team != '32LC7XDUPD' or not re.fullmatch('[A-Z0-9]+', kid) or not re.fullmatch('[a-fA-F0-9-]+', issuer):
    raise RuntimeError('Invalid AppleID-2 credentials')
key = secret('ASC_API_KEY_P8')
if 'BEGIN PRIVATE KEY' not in key:
    key = decode(key).decode('utf-8-sig').strip()
key = key.replace('\\n', '\n').lstrip('\ufeff')
p12 = decode(secret('IOS_DIST_CERT_P12')).removeprefix(b'\xef\xbb\xbf')
password = secret('IOS_CERT_PASSWORD')
_, certificate, _ = pkcs12.load_key_and_certificates(p12, password.encode())
der = certificate.public_bytes(Encoding.DER)
os.umask(0o077)
tmp = Path(os.environ['RUNNER_TEMP'])
keys = tmp / 'private_keys'
keys.mkdir(exist_ok=True)
(keys / f'AuthKey_{kid}.p8').write_text(key + '\n')
store = str(tmp / 'workshop.keychain-db')
pwd = os.urandom(32).hex()
security('create-keychain', '-p', pwd, store)
security('set-keychain-settings', '-lut', '3600', store)
security('unlock-keychain', '-p', pwd, store)
p12path = tmp / 'workshop.p12'
p12path.write_bytes(p12)
security('import', str(p12path), '-P', password, '-A', '-k', store)
p12path.unlink()
security('set-key-partition-list', '-S', 'apple-tool:,apple:,codesign:', '-s', '-k', pwd, store)
security('list-keychains', '-d', 'user', '-s', store, str(Path.home() / 'Library/Keychains/login.keychain-db'))
stamp = int(time.time())
token = jwt.encode(dict(iss=issuer, iat=stamp, exp=stamp+600, aud='appstoreconnect-v1'),
                   key, algorithm='ES256', headers={'kid': kid, 'typ': 'JWT'})


def api(route, payload=None):
    data = json.dumps({'data': payload}).encode() if payload else None
    req = urllib.request.Request('https://api.appstoreconnect.apple.com/v1/' + route, data=data,
        headers={'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=45) as response:
        return json.load(response)['data']


bundle_record, = api('bundleIds?filter%5Bidentifier%5D=' + bundle)
cert_id = next(row['id'] for row in api('certificates?limit=200')
               if decode(row['attributes']['certificateContent']) == der)
name = 'PocketRewind App Store ' + cert_id
profiles = api('profiles?filter%5BprofileType%5D=IOS_APP_STORE&filter%5Bname%5D=' + name.replace(' ', '%20'))
profile = next((p for p in profiles if p['attributes']['profileState'] == 'ACTIVE'
                and p['attributes']['name'] == name), None)
if not profile:
    profile = api('profiles', dict(type='profiles', attributes=dict(name=name, profileType='IOS_APP_STORE'),
        relationships=dict(bundleId={'data':dict(type='bundleIds', id=bundle_record['id'])},
                           certificates={'data':[dict(type='certificates', id=cert_id)]})))
raw = decode(profile['attributes']['profileContent'])
info = plistlib.loads(security('cms', '-D', input=raw))
if info['Entitlements']['application-identifier'] != team+'.'+bundle or der not in info['DeveloperCertificates']:
    raise RuntimeError('Distribution profile does not match the selected team, bundle or certificate')
folder = Path.home() / 'Library/Developer/Xcode/UserData/Provisioning Profiles'
folder.mkdir(parents=True, exist_ok=True)
(folder / (info['UUID']+'.mobileprovision')).write_bytes(raw)
options = dict(method='app-store-connect', signingStyle='manual', teamID=team,
               signingCertificate='Apple Distribution', provisioningProfiles={bundle:name},
               manageAppVersionAndBuildNumber=False)
(tmp / 'ExportOptions.plist').write_bytes(plistlib.dumps(options))
with open(os.environ['GITHUB_ENV'], 'a') as env:
    for k, v in dict(PROFILE=name, KEY_ID=kid, ISSUER=issuer, API_PRIVATE_KEYS_DIR=keys).items():
        print(f'{k}={v}', file=env)
