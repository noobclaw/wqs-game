"""Run from any directory. Explicit --sync copies source files before checking."""
import hashlib
from pathlib import Path
import os
import plistlib
import re
import shutil
import struct
import subprocess
import sys
import xml.etree.ElementTree as ET

root = Path(__file__).resolve().parents[1]
web = root/"web"
ios = root/"ios/OakPegs"
android = root/"android/app/src/main"
mirrors = (ios/"Resources/www", android/"assets/www")
app = "com.wqs.oakpegs"
sku = app+".full_unlock"
privacy = "https://bigpump.cc/privacy/"


def check(test, message):
    if not test:
        raise SystemExit("FAIL "+str(message))


def inventory(folder):
    return {p.relative_to(folder): hashlib.sha256(p.read_bytes()).hexdigest()
            for p in folder.rglob("*") if p.is_file()}


def contains(file, *strings):
    content = file.read_text()
    for part in strings:
        check(part in content, f"{file.name} missing {part}")


expected = inventory(web)
check(len(expected) >= 9 and Path("index.html") in expected, "Incomplete web")
for mirror in mirrors:
    if "--sync" in sys.argv:
        shutil.copytree(web, mirror, dirs_exist_ok=True)
    actual = inventory(mirror)
    check(expected == actual, f"{mirror} differs: {set(expected.items()) ^ set(actual.items())}")
print(f"Three identical trees × {len(expected)} files", flush=True)
plist = plistlib.loads((ios/"Info.plist").read_bytes())
check(plist["NSAppTransportSecurity"]["NSAllowsLocalNetworking"] is True, "ATS")
check(plist["ITSAppUsesNonExemptEncryption"] is False and plist["UIRequiresFullScreen"] is True, "flags")
check(len(set(plist["UISupportedInterfaceOrientations~ipad"])) == 4, "iPad")
contains(ios.parent/"project.yml", 'TARGETED_DEVICE_FAMILY: "1"', 'PRODUCT_BUNDLE_IDENTIFIER: '+app, 'type: folder')
contains(ios.parent/"signing.py", app, '32LC7XDUPD')
swift=ios/"OakPegs.swift"
contains(swift, sku, privacy, "WKURLSchemeHandler", "stoppedTasks", "URLResponse(url: url, mimeType: mime",
         'textEncodingName: text ? "utf-8" : nil', "view.isOpaque = false",
         "view.backgroundColor = .clear", "view.scrollView.backgroundColor = .clear",
         "mediaTypesRequiringUserActionForPlayback = []", "WKUIDelegate", "AppStore.sync()", "StoreKit.Transaction.updates",
         "AppStore.requestReview", "SKStoreReviewController", "lastPhase", "lastOwned",
         "AVAudioSession.sharedInstance()", "setCategory(.ambient, options: [.mixWithOthers])", "setActive(true)")
check(swift.read_text().count(".standardizedFileURL")>=2, "file containment")
contains(root/"android/app/build.gradle.kts", "compileSdk = 35", "targetSdk = 35", "minSdk = 26",
         f'applicationId = "{app}"', 'billing-ktx:8.3.0', 'review:2.0.2', 'GP_UPLOAD_KEYSTORE_PATH',
         'jvmToolchain(17)', 'JvmTarget.JVM_17')
ET.parse(android/"AndroidManifest.xml")
contains(android/"java/com/wqs/oakpegs/MainActivity.kt", privacy, "onResume()", "WebViewAssetLoader", "mediaPlaybackRequiresUserGesture = false",
         "enableEdgeToEdge", "window.oakBack", "runOnUiThread")
contains(android/"java/com/wqs/oakpegs/Shop.kt", sku, "enableAutoServiceReconnection()", "queryPurchasesAsync", "acknowledgePurchase(")
contains(web/"app.js", sku, privacy, "t('localPrice')", "visualViewport", "ResizeObserver", "window.oakBack")
for file in web.glob("*.js"):
    check(not re.search(r"\$\d+\.\d{2}", file.read_text()), f"hardcoded USD price in {file}")
contains(android/"res/mipmap-anydpi-v26/ic_launcher.xml", "@drawable/oak_background", "@drawable/oak_foreground")
for layer, color in (("background", 2), ("foreground", 6)):
    file=android/"res/drawable-xxxhdpi"/f"oak_{layer}.png"
    b=file.read_bytes()
    check(b[:8]==b"\x89PNG\r\n\x1a\n" and struct.unpack(">II", b[16:24])==(432,432) and b[25]==color,file)
for folder in (web,ios.parent,root/"android"):
    for file in folder.rglob("*"):
        if file.suffix not in {".kt",".kts",".swift",".js",".html",".plist",".xml",".yml",".py",".css"} or "build" in file.parts:
            continue
        code = file.read_text()
        check(not re.search(r"256btc|laura|sanddrift|admob|googlemobileads|doubleclick|billing-ktx:7|TODO|FIXME",code,re.I),file)
        check(set(re.findall(r'com\.wqs\.\w+\.\w*unlock',code)) <= {sku}, file)
        check(all(url==privacy for url in re.findall(r'https?://[^\s"\'<>]+/privacy/',code)),file)
for file,size in [(ios/"Assets.xcassets/AppIcon.appiconset/icon.png",1024),(root/"shared/icon.png",1024)]+[
    (android/"res"/("mipmap-"+d)/"ic_launcher.png",s) for d,s in zip(["mdpi","hdpi","xhdpi","xxhdpi","xxxhdpi"],[48,72,96,144,192])]:
    b=file.read_bytes()
    check(b[:8]==b"\x89PNG\r\n\x1a\n" and struct.unpack(">II", b[16:24])==(size,size) and b[25]==2,file)
check((ios/"Assets.xcassets/AppIcon.appiconset/icon.png").read_bytes()==(root/"shared/icon.png").read_bytes(),"iOS master differs")
for file in (root/"android/app/src/main").rglob("*.xml"):
    ET.parse(file)
workflows=root.parents[1]/".github/workflows"
for name in ("ci","android-release","testflight"):
    file=workflows/("oakpegs-"+name+".yml")
    check("setup-android@" not in file.read_text(),file)
    if name!="android-release":
        contains(file,"macos-15","Xcode 26+")
    if name=="testflight":
        contains(file, 'venv "$RUNNER_TEMP/signing"', '"$RUNNER_TEMP/signing/bin/python" -m pip install',
                 'PyJWT[crypto]', '"$RUNNER_TEMP/signing/bin/python" apps/oakpegs/ios/signing.py')
    if name=="ci":
        contains(file,"sim-launch.png","ubuntu-24.04","simctl launch","verify_launch.py")
electron = Path("/Applications/Antigravity.app/Contents/MacOS/Antigravity")
node = str(electron) if electron.exists() else "node"
for script in ["locale","puzzles"]:
    subprocess.run([node,"tests/"+script+".mjs"],cwd=root,env=dict(os.environ,ELECTRON_RUN_AS_NODE="1"),check=True)
print("PASS Oak Pegs")
