"""Use --sync explicitly to update native resources. CI always runs read-only."""
import csv
import hashlib
import json
import plistlib
import re
import shutil
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

app=Path(__file__).resolve().parents[1]
web=app/'web'
mirrors=[app/'ios/FairPip/www',app/'android/app/src/main/assets/www']
def check(ok,message):
    if not ok:raise SystemExit('FAIL '+str(message))
def hashes(path):
    return {str(f.relative_to(path)):hashlib.sha256(f.read_bytes()).hexdigest() for f in path.rglob('*') if f.is_file()}
for folder in mirrors:
    if '--sync' in sys.argv:
        shutil.copytree(web,folder,dirs_exist_ok=True)
    check(hashes(web)==hashes(folder),'stale mirror '+str(folder))
print('Web + two native mirrors identical',len(hashes(web)),'files')
locale=(web/'i18n.js').read_text()
codes=['en','zh-Hant','zh-Hans','ja','ko','de','fr','es','pt-BR','it','ar']
check(json.loads(re.search(r'codes=(\[.*?\])',locale)[1].replace("'",'"'))==codes,'locales')
entries={}
for row in locale.split('const rows=`')[1].split('`.trim()')[0].strip().splitlines():
    key,*values=row.split('|')
    check(key not in entries and len(values)==11 and all(v.strip() and 'TODO' not in v for v in values),key)
    entries[key]=values
    for i in (1,2,3,4,10):
        check(any(ord(c)>255 for c in values[i]),(codes[i],key))
check(len(entries)>=70 and 'subtitle' in entries,len(entries))
script=(web/'app.js').read_text()
for k in re.findall(r"\bt\('([a-z]+)'\)",script):check(k in entries,k)
check('rtl' in script and 'dir="ltr"' in script,'RTL')
print('11 locales ×',len(entries),'entries')
billing='com.wqs.fairpip.full_unlock'
for file in [app/'ios/FairPip/App.swift',app/'android/app/src/main/java/com/wqs/fairpip/MainActivity.kt']:
    src=file.read_text()
    check(billing in src and 'https://bigpump.cc/privacy/' in src,file)
check('billing-ktx:8.3.0' in (app/'android/app/build.gradle.kts').read_text(),'Billing')
for f in app.rglob('*'):
    if not f.is_file() or f.resolve()==Path(__file__).resolve() or any(k in f.parts for k in ['build','test-results','node_modules','.gradle','tmp']):continue
    if f.suffix in ['.kt','.py','.js','.mjs','.swift','.html','.yml','.kts','.xml','.plist','.css','.md','.csv']:
        content=f.read_text()
        check(not re.search('256'+'btc|lau'+'ra|oak'+'pegs|billing-ktx:'+'7',content,re.I),f)
        if web in f.parents:check('$4.99' not in content and 'render_game_to_text' not in content,f)
        if f.suffix=='.xml':ET.parse(f)
plist=plistlib.loads((app/'ios/FairPip/Info.plist').read_bytes())
check(plist['CFBundleLocalizations']==codes and len(plist['UISupportedInterfaceOrientations~ipad'])==4,'plist')
check((app/'shared/icon.png').read_bytes()[16:24]==bytes.fromhex('0000040000000400'),'icon')
icons=app/'ios/FairPip/Assets.xcassets/AppIcon.appiconset'
for row in json.loads((icons/'Contents.json').read_text())['images']:check((icons/row['filename']).exists(),row)
for name in ['mdpi','hdpi','xhdpi','xxhdpi','xxxhdpi']:
    check(len(list((app/('android/app/src/main/res/mipmap-'+name)).glob('*.png')))==3,name)
for row in csv.DictReader((app/'docs/ASSETS-LICENSE.csv').open()):check((app/row['file']).is_file(),row)
android=app/'android/app'
gradle=(android/'build.gradle.kts').read_text()
for needle in ['compileSdk = 35','targetSdk = 35','minSdk = 26','applicationId = "com.wqs.fairpip"',
               'jvmToolchain(17)','JvmTarget.JVM_17','GP-公司','review:2.0.2']:
    check(needle in gradle,needle)
swift=(app/'ios/FairPip/App.swift').read_text()
project=(app/'ios/project.yml').read_text()
check('TARGETED_DEVICE_FAMILY: "1"' in project and 'com.wqs.fairpip' in project,'iPhone project')
check('HTTPURLResponse(' not in swift and swift.count('.standardizedFileURL')>=2,'non-HTTP scheme')
for required in ['stoppedTasks', 'url.path.drop(while:', 'URLResponse(url: url, mimeType: mime',
                 'expectedContentLength: bytes.count', 'textEncodingName: text ? "utf-8" : nil',
                 'web.isOpaque = false', 'web.backgroundColor = .clear', 'web.scrollView.backgroundColor = .clear',
                 'WKWebView(frame: UIScreen.main.bounds', 'web.frame = view.bounds', 'window.fairResize?.()',
                 'AppStore.requestReview(in: scene)', 'if owned { lastPhase = "" }', 'if lastPhase != "pending"']:
    check(required in swift,required)
check(plist['UILaunchScreen']['UIColorName']=='LaunchBackground','launch color')
color=json.loads((icons.parent/'LaunchBackground.colorset/Contents.json').read_text())['colors'][0]['color']
check(color['color-space']=='srgb' and [round(float(color['components'][k])*255) for k in ('red','green','blue','alpha')]==[35,20,14,255],'walnut launch background')
tests=(app/'ios/FairPipTests/FairPipTests.swift').read_text()
check('FairPipTests' in project and len(re.findall(r'func test\w+\(',tests))>=5,'hosted XCTest')
check((app/'ios/verify_launch.py').is_file(),'launch screenshot verifier')
kotlin=(android/'src/main/java/com/wqs/fairpip/MainActivity.kt').read_text()
for required in ['queued != "products"', 'isAppearanceLightStatusBars = false',
                 'isAppearanceLightNavigationBars = false', 'onPageFinished', 'runCatching { share(data) }']:
    check(required in kotlin,required)
check(plist['NSAppTransportSecurity']['NSAllowsLocalNetworking'] and plist['UIRequiresFullScreen'] and not plist['ITSAppUsesNonExemptEncryption'],'iOS metadata')
check((android/'src/main/res/mipmap-anydpi-v26/ic_launcher.xml').is_file(),'adaptive launcher')
for name in ['ci','android-release','testflight']:
    path=app.parents[1]/'.github/workflows'/('fairpip-'+name+'.yml')
    check(path.is_file() and 'apps/fairpip' in path.read_text(),name)
    workflow=path.read_text()
    if name in ('testflight','ci'):
        check('xcode-select -s' in workflow and '-ge 26' in workflow,name+' Xcode')
    if name=='ci':
        for required in ['workflow_call:', 'lintDebug', 'testDebugUnitTest', 'xcodebuild test', 'kill -0 "$PID"',
                         'verify_launch.py sim-launch.png', 'fairpip-simulator', 'fairpip-debug-apk']:
            check(required in workflow,required)
    else:
        check('if: always()' in workflow,name+' cleanup')
    if name=='testflight':
        check('needs: verify' in workflow and '$GITHUB_RUN_NUMBER.$GITHUB_RUN_ATTEMPT' in workflow,name)
print('Native configuration and three workflows present')
print('FairPip checks passed')
