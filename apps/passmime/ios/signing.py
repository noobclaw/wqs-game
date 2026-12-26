"""Prepare distribution signing on the disposable macOS runner only."""
import base64
import hashlib
import json
import os
import plistlib
import subprocess
import time
import urllib.request
from pathlib import Path

import jwt
from cryptography.hazmat.primitives.serialization.pkcs12 import load_key_and_certificates
from cryptography.hazmat.primitives.serialization import Encoding


def secret(name):
    value = os.environ[name].lstrip('\ufeff').strip()
    if not value:
        raise ValueError(f"Missing {name}")
    return value


team = secret("APPLE_TEAM_ID")
if team != "32LC7XDUPD":
    raise ValueError("Unexpected signing team")
bundle = "com.wqs.passmime"
issuer = secret("ASC_API_ISSUER_ID")
key_id = secret("ASC_API_KEY_ID")
key = secret("ASC_API_KEY_P8")
if "BEGIN PRIVATE KEY" not in key:
    key = base64.b64decode(key).decode().lstrip('\ufeff').strip()
p12 = base64.b64decode(secret("IOS_DIST_CERT_P12"))
password = secret("IOS_CERT_PASSWORD")
_, cert, _ = load_key_and_certificates(p12, password.encode())
der = cert.public_bytes(Encoding.DER)

os.umask(0o077)
temp = Path(os.environ["RUNNER_TEMP"])
keys = temp / "private_keys"
keys.mkdir(exist_ok=True)
(keys / f"AuthKey_{key_id}.p8").write_text(key)
p12_file = temp / "sign.p12"
p12_file.write_bytes(p12)
chain = str(temp / "passmime.keychain-db")
pw = os.urandom(24).hex()


def security(*args):
    if subprocess.run(["security", *args]).returncode:
        raise RuntimeError("Keychain operation failed")


security("create-keychain", "-p", pw, chain)
security("set-keychain-settings", "-lut", "3600", chain)
security("unlock-keychain", "-p", pw, chain)
security("import", str(p12_file), "-P", password, "-A", "-t", "cert", "-f", "pkcs12", "-k", chain)
security("set-key-partition-list", "-S", "apple-tool:,apple:,codesign:", "-s", "-k", pw, chain)
security("list-keychains", "-d", "user", "-s", chain, str(Path.home()/"Library/Keychains/login.keychain-db"))
p12_file.unlink()
now = int(time.time())
token = jwt.encode(dict(iss=issuer, iat=now, exp=now+600, aud="appstoreconnect-v1"), key,
                   algorithm="ES256", headers={"kid":key_id,"typ":"JWT"})


def api(path, data=None):
    request = urllib.request.Request("https://api.appstoreconnect.apple.com/v1/" + path,
        headers={"Authorization":"Bearer " + token, "Content-Type":"application/json"},
        data=None if data is None else json.dumps({"data":data}).encode())
    with urllib.request.urlopen(request, timeout=45) as r:
        return json.load(r)["data"]


app, = api(f"apps?filter%5BbundleId%5D={bundle}")
if not app["id"].isdigit():
    raise RuntimeError("Missing App Store ID")
bundle_id, = api(f"bundleIds?filter%5Bidentifier%5D={bundle}")
certificate = next(item for item in api("certificates?limit=200")
                   if base64.b64decode(item["attributes"]["certificateContent"]) == der)
name = "PassMime App Store " + certificate["id"]
profile = next((p for p in api("profiles?limit=200&filter%5BprofileType%5D=IOS_APP_STORE")
                if p["attributes"]["name"] == name and p["attributes"]["profileState"] == "ACTIVE"), None)
if profile is None:
    profile = api("profiles", {
        "type":"profiles",
        "attributes":{"name":name, "profileType":"IOS_APP_STORE"},
        "relationships":{
            "bundleId":{"data":{"type":"bundleIds","id":bundle_id["id"]}},
            "certificates":{"data":[{"type":"certificates","id":certificate["id"]}]}
        }
    })
raw = base64.b64decode(profile["attributes"]["profileContent"])
info = plistlib.loads(subprocess.check_output(["security","cms","-D"], input=raw))
if info["Entitlements"]["application-identifier"] != team+"."+bundle or der not in info["DeveloperCertificates"]:
    raise RuntimeError("Unexpected provisioning profile")
profiles = Path.home()/"Library/Developer/Xcode/UserData/Provisioning Profiles"
profiles.mkdir(exist_ok=True, parents=True)
(profiles / (info["UUID"] + ".mobileprovision")).write_bytes(raw)
with (temp / "ExportOptions.plist").open("wb") as out:
    plistlib.dump(dict(method="app-store-connect", teamID=team, signingStyle="manual",
        signingCertificate=hashlib.sha1(der).hexdigest().upper(), provisioningProfiles={bundle:name},
        manageAppVersionAndBuildNumber=False),out)
with open(os.environ["GITHUB_ENV"],"a") as out:
    for field, value in dict(STORE_ITEM_ID=app["id"], SIGN_TEAM=team, KEY_ID=key_id, ISSUER=issuer, PROFILE=name,
                             API_PRIVATE_KEYS_DIR=keys).items():
        print(f"{field}={value}",file=out)
