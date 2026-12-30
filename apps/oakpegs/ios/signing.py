"""Prepare an ephemeral, team-specific signing environment for Oak Pegs CI."""
import base64
import datetime as dt
import json
import os
from pathlib import Path
import plistlib
import re
import secrets
import subprocess
import time
import urllib.parse
import urllib.request

import jwt
from cryptography.hazmat.primitives.serialization import Encoding, pkcs12
from cryptography.x509.oid import NameOID

APP = "com.wqs.oakpegs"
TEAM = "32LC7XDUPD"
HOST = "https://api.appstoreconnect.apple.com/v1/"


def required(name):
    value = os.environ[name].strip().strip("\ufeff").strip()
    if not value:
        raise ValueError(name)
    return value


def decode(text):
    return base64.b64decode("".join(text.split()), validate=True).removeprefix(b"\xef\xbb\xbf")


def security(*args):
    return subprocess.check_output(["security", *args])


def prepare():
    os.umask(0o077)
    temp = Path(required("RUNNER_TEMP"))
    kid = required("ASC_API_KEY_ID")
    issuer = required("ASC_API_ISSUER_ID")
    if required("APPLE_TEAM_ID") != TEAM or not re.fullmatch("[A-Z0-9]+", kid) or not re.fullmatch("[a-fA-F0-9-]{36}", issuer):
        raise ValueError("Team or ASC key mismatch")
    key = required("ASC_API_KEY_P8")
    if not key.startswith("-----BEGIN PRIVATE KEY"):
        key = decode(key).decode("utf-8-sig")
    pwd = required("IOS_CERT_PASSWORD")
    blob = decode(required("IOS_DIST_CERT_P12"))
    private, certificate, _ = pkcs12.load_key_and_certificates(blob, pwd.encode())
    if not private or not certificate or TEAM not in {
        item.value for item in certificate.subject.get_attributes_for_oid(NameOID.ORGANIZATIONAL_UNIT_NAME)
    }:
        raise ValueError("Unexpected distribution identity")
    der = certificate.public_bytes(Encoding.DER)

    def api(url, body=None):
        if not url.startswith(HOST):
            raise ValueError("Unexpected API origin")
        now = int(time.time())
        token = jwt.encode(dict(iss=issuer, aud="appstoreconnect-v1", iat=now, exp=now+600),
                           key, algorithm="ES256", headers=dict(kid=kid))
        req = urllib.request.Request(url, data=json.dumps(body).encode() if body else None,
              headers={"Authorization": "Bearer "+token, "Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=60) as result:
            return json.load(result)

    def entries(resource, **filters):
        query = urllib.parse.urlencode({f"filter[{k}]": v for k, v in filters.items()})
        url = HOST+resource+"?"+query
        while url:
            page = api(url)
            yield from page["data"]
            url = page.get("links", {}).get("next")

    def content(row, key):
        if not row["attributes"].get(key):
            row = api(HOST+row["type"]+"/"+row["id"])["data"]
        return decode(row["attributes"][key])

    bundle = next(b for b in entries("bundleIds", platform="IOS", identifier=APP)
                  if b["attributes"]["identifier"] == APP)
    cert = next(c for c in entries("certificates", certificateType="DISTRIBUTION,IOS_DISTRIBUTION")
                if content(c, "certificateContent") == der)
    profile = temp/"app.mobileprovision"

    def compatible(row):
        profile.write_bytes(content(row, "profileContent"))
        meta = plistlib.loads(security("cms", "-D", "-i", str(profile)))
        rights = meta["Entitlements"]
        if (meta["TeamIdentifier"] == [TEAM] and rights["application-identifier"] == TEAM+"."+APP
                and not rights.get("get-task-allow") and "ProvisionedDevices" not in meta
                and not meta.get("ProvisionsAllDevices") and der in meta["DeveloperCertificates"]
                and meta["ExpirationDate"] > dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)):
            return meta["UUID"]

    uuid = None
    for row in entries("profiles", profileState="ACTIVE", profileType="IOS_APP_STORE"):
        uuid = compatible(row)
        if uuid:
            break
    if not uuid:
        relations = dict(bundleId=dict(data=dict(type="bundleIds", id=bundle["id"])),
                         certificates=dict(data=[dict(type="certificates", id=cert["id"])]))
        attrs = dict(profileType="IOS_APP_STORE", name="Oak Pegs "+secrets.token_hex(6))
        created = api(HOST+"profiles", dict(data=dict(type="profiles", attributes=attrs, relationships=relations)))
        uuid = compatible(created["data"])
    if not uuid or not re.fullmatch("[0-9A-Fa-f-]{36}", uuid):
        raise ValueError("Invalid distribution profile")
    folder = Path.home()/"Library/Developer/Xcode/UserData/Provisioning Profiles"
    folder.mkdir(exist_ok=True, parents=True)
    (folder/(uuid+".mobileprovision")).write_bytes(profile.read_bytes())
    keys = temp/"private_keys"
    keys.mkdir(exist_ok=True)
    (keys/f"AuthKey_{kid}.p8").write_text(key.strip()+"\n")
    p12 = temp/"sign.p12"
    p12.write_bytes(blob)
    chain = str(temp/"oakpegs.keychain-db")
    password = secrets.token_hex(24)
    security("create-keychain", "-p", password, chain)
    security("set-keychain-settings", "-lut", "3600", chain)
    security("unlock-keychain", "-p", password, chain)
    security("import", str(p12), "-k", chain, "-P", pwd, "-A", "-t", "cert", "-f", "pkcs12")
    security("set-key-partition-list", "-S", "apple-tool:,apple:,codesign:", "-s", "-k", password, chain)
    security("list-keychains", "-d", "user", "-s", chain, str(Path.home()/"Library/Keychains/login.keychain-db"))
    if TEAM.encode() not in security("find-identity", "-v", "-p", "codesigning", chain):
        raise ValueError("No signing identity")
    config = dict(teamID=TEAM, method="app-store-connect", signingStyle="manual",
                  signingCertificate="Apple Distribution", provisioningProfiles={APP: uuid},
                  manageAppVersionAndBuildNumber=False)
    (temp/"ExportOptions.plist").write_bytes(plistlib.dumps(config))
    with open(required("GITHUB_ENV"), "a") as env:
        env.write(f"KEY_ID={kid}\nISSUER={issuer}\nPROFILE={uuid}\n")


if __name__ == "__main__":
    prepare()
