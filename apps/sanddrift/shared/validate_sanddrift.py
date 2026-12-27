#!/usr/bin/env python3
"""Repository gate. No network, pip or npm install required."""
import os
import sys
import shutil
import subprocess
import struct
import re
import plistlib
import xml.etree.ElementTree as ET
from pathlib import Path

sys.dont_write_bytecode = True
from sync_assets import ROOT, WEB, MAIN, TARGETS, ICON, APPICON, SIZES, files


def require(condition, message):
    if not condition:
        raise ValueError(message)


def check_web():
    runtime = shutil.which('node')
    env = os.environ.copy()
    if not runtime:
        runtime = '/Applications/Antigravity.app/Contents/MacOS/Antigravity'
        env['ELECTRON_RUN_AS_NODE'] = '1'
    subprocess.run([runtime, '--input-type=module', '-e', """
import assert from 'node:assert/strict'
import {locales,names} from './engine/i18n.js'
import {levels} from './engine/levels.js'
import {shapes} from './engine/sandEngine.js'
import {scenes} from './engine/gallery.js'
import {hasLevel} from './engine/storage.js'
import {palettes} from './engine/paint.js'
const ids='en zh-Hans zh-Hant ja ko de fr es pt-BR it'.split(' ')
assert.deepEqual(Object.keys(locales),ids)
assert.deepEqual(Object.keys(names),ids)
assert.deepEqual(Object.keys(locales.en),'play best undo puzzle palette calm score goal moves restart home settings language privacy sound haptic tutorial restore pro more unlimited colors once buy offline retry pick fall connect skip done again share name record bridges chain won lost back daily themes none pending music track coast wind reduced colorblind magnet vortex leveler gallery streak chains dunes barriers ice gates prisms energy aurora next theme0 theme1 theme2 theme3 theme4 hint1 hint2 hint3 hint4 hint5 tactics'.split(' '))
for (const dict of Object.values(locales)){
 assert.deepEqual(Object.keys(dict).sort(),Object.keys(locales.en).sort())
 for (const str of Object.values(dict))assert.ok(str.trim()&&!/TODO|TBD|placeholder/i.test(str))
}
assert.equal(scenes.length,10)
assert.equal(levels.length,100)
assert.equal(new Set(levels.map(({id,...l})=>JSON.stringify(l))).size,100)
for(const [id,dict] of Object.entries(locales)){
 assert.ok(dict.more.includes('80'),id)
 for(const key of ['music','colorblind','gallery','hint1','hint2','hint3','hint4','hint5','tactics']){
  if(id!=='en')assert.notEqual(dict[key],locales.en[key],id+' '+key)
 }
}
for(const [i,l] of levels.entries()){
 assert.deepEqual([l.id,l.chapter,l.free,l.width,l.height],[i+1,1+Math.floor(i/20),i<20,96,144])
 assert.equal(hasLevel({isPro:false},l.id),l.free)
 assert.equal(hasLevel({isPro:true},l.id),true)
 if(l.chapter===2||l.chapter===4)assert.ok(l.stones.some(([x,y])=>y<100))
 for(const [x,y,w,h,c] of l.ice??[])assert.ok(x>=0&&y>=16&&w>0&&h>0&&x+w<=96&&y+h<=144&&c===l.color)
 for(const [x,y,r,c] of l.prisms??[])assert.ok(r>0&&x>=r&&x+r<96&&y>=16+r&&y+r<144&&c>=1&&c<=5)
 if(l.chapter===3)assert.ok(l.ice.length)
 if(l.chapter===5)assert.ok(l.prisms.length)
 assert.ok(l.queue.length>=3&&l.queue.every(p=>shapes[p[0]]&&/^[A-Z][1-5]$/.test(p)))
 assert.ok(l.targetBridges>=1&&l.stones.length&&l.surface>=16&&l.surface<144)
 assert.ok(l.left>=0&&l.left<l.right&&l.right<=96)
 for(const [x,y,w,h] of l.stones)assert.ok(x>=0&&y>=16&&w>0&&h>0&&x+w<=96&&y+h<=144)
}
assert.equal(palettes.length,5)
for(const p of palettes)assert.ok(p.length===8&&p.slice(1).every(c=>/^#[a-f0-9]{6}$/i.test(c)))
"""], env=env, cwd=WEB, check=True)
    expected = {f.relative_to(WEB):f.read_bytes() for f in files()}
    for dest in TARGETS:
        actual = {f.relative_to(dest):f.read_bytes() for f in dest.rglob('*') if f.is_file()}
        require(expected == actual, f'Unsynchronized {dest}: ' + str([
            str(k) for k in set(expected) | set(actual) if expected.get(k) != actual.get(k)]))
    for f in files():
        if f.suffix != '.png':
            require('render_game_to_text' not in f.read_text(), 'QA hook in bundle')
    def light(rgb):
        v = [int(rgb[i:i+2],16)/255 for i in (0,2,4)]
        return .05 + sum(w*(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4)
                         for x,w in zip(v,(.2126,.7152,.0722)))
    css = re.search(r'\.primary\{([^}]+)', (WEB/'style.css').read_text())[1]
    values = re.findall(r'#([a-f0-9]{6})',css)
    require(values[2]=='fff8f2' and all(light(values[2])/light(c)>=4.76 for c in values[:2]), 'CTA contrast')


def check_native():
    plist = plistlib.loads((ROOT/'ios/Info.plist').read_bytes())
    require(plist['ITSAppUsesNonExemptEncryption'] is False and plist['UIRequiresFullScreen'] is True
            and len(set(plist['UISupportedInterfaceOrientations~ipad']))==4
            and 'NSUserTrackingUsageDescription' not in plist, 'iOS metadata')
    project = (ROOT/'ios/project.yml').read_text()
    require('DEVELOPMENT_TEAM: 32LC7XDUPD' in project and 'PRODUCT_BUNDLE_IDENTIFIER: com.wqs.sanddrift\n' in project,'iOS identity')
    require('applicationId = "com.wqs.sanddrift"' in (ROOT/'android/app/build.gradle.kts').read_text(), 'Android identity')
    gradle = (ROOT/'android/app/build.gradle.kts').read_text()
    require('versionCode = 2' in gradle and 'versionName = "2.0"' in gradle, 'Android version')
    require("MARKETING_VERSION: '2.0'" in project and "CURRENT_PROJECT_VERSION: '2'" in project, 'iOS version')
    workflow = (ROOT.parents[1]/'.github/workflows/sanddrift-android-release.yml').read_text()
    require(all('sanddrift-v2.0-release.'+ext in workflow for ext in ('aab','apk'))
            and 'sanddrift-v1.' not in workflow, 'release names')
    require(not re.search(r'\$[0-9]',(WEB/'app.js').read_text()),'hardcoded price')
    xml = ET.parse(MAIN/'AndroidManifest.xml')
    perms = [n.get('{http://schemas.android.com/apk/res/android}name') for n in xml.getroot() if n.tag.startswith('uses-permission')]
    require(perms==['com.android.vending.BILLING'],'Android permissions')
    for f in (WEB/'engine/storage.js',ROOT/'ios/Core/Rules.swift',MAIN/'java/com/wqs/sanddrift/Store.kt'):
        require('com.wqs.sanddrift.full_unlock' in f.read_text(),f)
    for f in (WEB/'engine/storage.js',ROOT/'ios/Core/Rules.swift',MAIN/'java/com/wqs/sanddrift/MainActivity.kt'):
        require('https://bigpump.cc/privacy/' in f.read_text(),f)
    if ICON.exists():
        require(ICON.read_bytes()==APPICON.read_bytes(), 'App Icon A differs')
    for f,n in [(APPICON,1024)]+[(MAIN/'res'/('mipmap-'+d)/'ic_launcher.png',size) for d,size in SIZES.items()]:
        data = f.read_bytes()
        require(data[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack('>IIBB',data[16:26])==(n,n,8,2),f)


def isolation():
    forbidden = ['lau'+'ra','noob'+'claw','256'+'btc','sand'+'tris','tet'+'ris','up'+'geo','5D7Q'+'94WC2A','googlemobile'+'ads',
                 'google.android.gms.'+'ads','ad'+'mob','app'+'sflyer','adver'+'tisingid','fire'+'base',
                 'facebook'+'sdk','app'+'lovin','unity'+'ads','adjust'+'sdk','mix'+'panel','ad'+'_id']
    ignored = {'build','node_modules','test-results','.cache','.gradle','.swiftpm','tmp','.build','__pycache__'}
    sources = list((ROOT.parents[1]/'.github/workflows').glob('sanddrift-*.yml'))
    require({p.name for p in sources} == {
        'sanddrift-ci.yml', 'sanddrift-testflight.yml', 'sanddrift-android-release.yml'
    }, 'Unexpected SandDrift workflow set')
    for parent,dirs,paths in os.walk(ROOT):
        dirs[:] = [d for d in dirs if d not in ignored]
        sources.extend(Path(parent)/p for p in paths)
    for path in sources:
        if path.suffix in {'.png','.jar','.pyc'}: continue
        content = path.read_text(errors='ignore').lower()
        require(not any(token in content for token in forbidden), 'Forbidden token in '+str(path))


if __name__ == '__main__':
    check_web()
    check_native()
    isolation()
    print('SandDrift OK • 10 locales • 100 puzzles • 10 gallery cards • 5 palettes • identity, icons, permissions and both offline bundles')
