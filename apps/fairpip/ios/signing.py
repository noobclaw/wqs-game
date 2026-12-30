"""Prepare a temporary App Store keychain and profile on a GitHub-hosted macOS runner."""
import base64
import datetime
import os
import plistlib
import secrets
import subprocess
import time
from pathlib import Path

import jwt
import requests
from cryptography.hazmat.primitives.serialization.pkcs12 import load_key_and_certificates
from cryptography.hazmat.primitives.serialization import Encoding

BUNDLE = 'com.wqs.fairpip'
env = os.environ
team = env['APPLE_TEAM_ID'].strip()
if team != '32LC7XDUPD':
    raise ValueError('Expected FairPip distribution team')
root = Path(env['RUNNER_TEMP'])
p8 = env['ASC_API_KEY_P8'].strip().replace('\\n','\n')
if 'BEGIN PRIVATE KEY' not in p8:
    p8 = base64.b64decode(p8).decode()
key_id = env['ASC_API_KEY_ID'].strip()
keys = Path.home()/'.appstoreconnect/private_keys'
keys.mkdir(mode=0o700, parents=True, exist_ok=True)
keyfile = keys/f'AuthKey_{key_id}.p8'
# Record paths before writing so cleanup also covers a partially failed setup.
def record_file(path):
    with (root/'fairpip-signing-files').open('a') as manifest:
        print(path,file=manifest)

record_file(keyfile)
keyfile.write_text(p8)
keyfile.chmod(0o600)
now = int(time.time())
token = jwt.encode(dict(iss=env['ASC_API_ISSUER_ID'].strip(),iat=now,exp=now+900,aud='appstoreconnect-v1'),
                   p8,algorithm='ES256',headers={'kid':key_id})
api = requests.Session()
api.headers['Authorization'] = 'Bearer '+token
def call(path, data=None):
    response = api.request('POST' if data else 'GET','https://api.appstoreconnect.apple.com/v1/'+path,json=data,timeout=35)
    response.raise_for_status()
    return response.json()['data']

def security(*args):
    subprocess.run(['security',*args],check=True,stdout=subprocess.DEVNULL)

raw = base64.b64decode(env['IOS_DIST_CERT_P12'])
password = env['IOS_CERT_PASSWORD']
_, cert, _ = load_key_and_certificates(raw,password.encode())
identity = cert.public_bytes(Encoding.DER)
certificate = next(c['id'] for c in call('certificates?limit=200')
                   if base64.b64decode(c['attributes']['certificateContent']) == identity)
p12=root/'fairpip.p12'
p12.write_bytes(raw)
chain=str(root/'fairpip.keychain-db')
pwd=secrets.token_urlsafe(32)
security('create-keychain','-p',pwd,chain)
security('set-keychain-settings','-lut','14400',chain)
security('unlock-keychain','-p',pwd,chain)
security('import',str(p12),'-P',password,'-A','-k',chain)
security('set-key-partition-list','-S','apple-tool:,apple:,codesign:','-s','-k',pwd,chain)
security('list-keychains','-d','user','-s',chain)
bundle = next(b['id'] for b in call('bundleIds?filter[identifier]='+BUNDLE) if b['attributes']['identifier']==BUNDLE)
name='FairPip App Store '+certificate
profile=None
for row in call('profiles?filter[profileType]=IOS_APP_STORE&limit=200'):
    if row['attributes']['name'].startswith(name) and row['attributes']['profileState']=='ACTIVE':
        profile=row
        break
if not profile:
    attrs=dict(name=name+' '+str(now),profileType='IOS_APP_STORE')
    rel=dict(bundleId=dict(data=dict(type='bundleIds',id=bundle)),certificates=dict(data=[dict(type='certificates',id=certificate)]))
    profile=call('profiles',dict(data=dict(type='profiles',attributes=attrs,relationships=rel)))
attrs=profile['attributes']
content=base64.b64decode(attrs['profileContent'])
for folder in ['MobileDevice/Provisioning Profiles','Developer/Xcode/UserData/Provisioning Profiles']:
    directory=Path.home()/'Library'/folder
    directory.mkdir(parents=True,exist_ok=True)
    destination=directory/(attrs['uuid']+'.mobileprovision')
    record_file(destination)
    destination.write_bytes(content)
export=dict(method='app-store-connect',teamID=team,signingStyle='manual',signingCertificate='Apple Distribution',
            provisioningProfiles={BUNDLE:attrs['name']},manageAppVersionAndBuildNumber=False)
(root/'fair-export.plist').write_bytes(plistlib.dumps(export))
with open(env['GITHUB_ENV'],'a') as f:
    f.write('PROFILE_NAME='+attrs['name']+'\n')
