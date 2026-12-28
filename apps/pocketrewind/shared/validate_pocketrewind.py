"""Read-only validation. Run sync_assets.py separately so CI detects stale assets."""
import sys
sys.dont_write_bytecode = True
import zlib
import os
import plistlib
import shutil
import struct
import subprocess
import xml.etree.ElementTree as ET
from pathlib import Path
from sync_assets import ROOT, WEB, IOS, ANDROID, BUNDLES, SOURCE_ICON, ICONS, files


def require(ok, message):
    if not ok:
        raise ValueError(message)


def header(file):
    with file.open('rb') as stream:
        data = stream.read(26)
    require(data[:8] == b'\x89PNG\r\n\x1a\n' and data[12:16] == b'IHDR', str(file))
    return struct.unpack('>IIBB', data[16:])


def check_layer(path, size):
    # The studio writes Sub-filtered, non-interlaced RGBA. Decode the alpha
    # channel even on the Python-only CI worker before Pillow is installed.
    require(header(path) == (*size, 8, 6), f'Layer size or format {path}')
    data = path.read_bytes()
    chunks = []
    offset = 8
    while offset < len(data):
        length, tag = struct.unpack_from('>I4s', data, offset)
        end = offset + 8 + length
        crc, = struct.unpack_from('>I', data, end)
        require(crc == zlib.crc32(data[offset+4:end]), f'Corrupt {tag} in {path}')
        if tag == b'IDAT':
            chunks.append(data[offset+8:end])
        offset = end + 4
    require(tag == b'IEND' and offset == len(data), f'Missing end of {path}')
    w, h = size
    raw = zlib.decompress(b''.join(chunks))
    stride = 1 + w * 4
    require(len(raw) == stride * h, f'Truncated pixels in {path}')
    visible = 0
    for i in range(0, len(raw), stride):
        require(raw[i] == 1, f'Unexpected studio scanline in {path}')
        alpha = 0
        for delta in raw[i+4:i+stride:4]:
            alpha = (alpha + delta) & 255
            visible += alpha > 0
    require(0.05 < visible / (w*h) < 0.98, f'Missing subject or transparency in {path}')


def check_engine():
    runtime = shutil.which('node')
    env = os.environ.copy()
    if not runtime:
        # Desktop macOS installation with a bundled Node runtime.
        runtime = '/Applications/Antigravity.app/Contents/MacOS/Antigravity'
        require(Path(runtime).is_file(), 'Node 20+ is required')
        env['ELECTRON_RUN_AS_NODE'] = '1'
    def run(*args):
        subprocess.run([runtime, *args], env=env, cwd=WEB, check=True)
    for script in (ROOT/'shared').glob('*.mjs'):
        run('--check', str(script))
    for path in files(WEB):
        if path.suffix in {'.mjs', '.js'}:
            run('--check', str(path))
    suite = WEB / 'tests/engine.test.mjs'
    for number in range(1, 10):
        require(suite.read_text().count('TC-G25-%02d' % number) == 1, 'Missing or duplicate case')
    run('--test', str(suite), 'tests/layers.test.mjs', 'tests/audio.test.mjs')
    run('--input-type=module', '-e', """
        import assert from 'node:assert/strict'
        import {contracts,devices,tools,inspectorData} from './engine/contracts.js'
        import {messages,languages} from './engine/i18n.js'
        import {start,act,product} from './engine/repairEngine.js'
        import {targets} from './deviceRenderer.js'
        import {defaults} from './engine/storage.js'
        import {statSync} from 'node:fs'
        assert.equal(product, 'com.wqs.pocketrewind.full_unlock')
        assert.equal(Object.keys(messages).length,10)
        assert.equal(Object.keys(devices).length,10)
        assert.equal(contracts.length,30)
        assert.equal(contracts.filter(c=>c.free).length,9)
        for(const dict of Object.values(messages)){
          assert.deepEqual(Object.keys(dict),Object.keys(messages.en))
          for(const k of [...tools,...Object.keys(devices),...Object.keys(inspectorData)])assert.ok(dict[k]?.trim(),k)
          for(const v of Object.values(dict))assert.ok(v.trim()&&!/\\b(TODO|TBD)\\b/i.test(v))
        }
        for(const id of [...tools,...Object.keys(devices),...Object.keys(devices).map(id=>id+'-front'),
            ...Object.keys(devices).flatMap(id=>[id+'-inside',id+'-lid']),
            'open','cover','blades','guard','mat','emblem','lock','gear','screw','walnut','dish0','dish1','dish2','dish3','dish4']){
          assert.ok(statSync('assets/'+id+'.png').size>1024,id)
        }
        const p={...defaults(),isPro:true}
        for(const c of contracts){
          const j=start(p,c.id).job
          const hit=(type,target=null,tool='')=>{
            const list=targets(j)
            const control=list.find(b=>b[0]===type&&b[1]===target)
            assert.ok(control,[j.id,type,target].join('/'))
            const [,,x,y]=control
            assert.ok(x>=20&&x<=370&&y>=20&&y<=460)
            assert.ok(act(j,{type,target,tool}).ok)
          }
          hit('power')
          for(let n=0;n<4;n++)hit('screw',n,'screwdriver')
          hit('cover')
          assert.deepEqual(targets(j).map(b=>b[1]).sort(),[...devices[j.device]].sort())
          for(const f of c.faults)for(const tool of f.tools)hit('part',f.id,tool)
          if(j.calibration)hit('calibrate',j.calibration)
          hit('cover')
          for(let n=0;n<4;n++)hit('screw',n,'screwdriver')
          hit('power')
          assert.equal(j.stage,'resurrected')
        }
        assert.equal(p.completedContracts.length,30)
        console.log('Validated 30 contracts through renderer targets,',Object.keys(messages.en).length,'keys × 10 locales')
    """)


def validate():
    check_engine()
    require(header(SOURCE_ICON) == (1024, 1024, 8, 2), 'Icon must be 24-bit RGB')
    for icon in ICONS:
        require(icon.read_bytes() == SOURCE_ICON.read_bytes(), f'Wrong icon {icon}')
    dimensions = {'': (484, 348), '-front': (840, 768), '-lid': (800, 740), '-inside': (800, 740)}
    names = 'cassette torch clock camera radio fan handheld turntable musicbox pager'.split()
    for name in names:
        for suffix, size in dimensions.items():
            file = WEB/'assets'/f'{name}{suffix}.png'
            check_layer(file, size)
        if name in names[6:]:
            bare = WEB/'assets'/f'{name}-bare.png'
            check_layer(bare, (800, 740))
            require(bare.read_bytes() != (WEB/'assets'/f'{name}-inside.png').read_bytes(), f'Empty removal {name}')
    for png in (WEB/'assets').glob('*.png'):
        if png.stem not in {'mat', 'walnut'}:
            require(header(png)[2:] == (8, 6), f'Expected RGBA {png}')
    source = set(files(WEB))
    for folder in BUNDLES:
        diff = set(files(folder)) ^ source
        require(not diff, f'{folder} missing or stale files {diff}')
        for path in source:
            require((WEB/path).read_bytes() == (folder/path).read_bytes(), f'Out of sync {folder/path}')
    plist = plistlib.loads((IOS/'Info.plist').read_bytes())
    require(plist['ITSAppUsesNonExemptEncryption'] is False and plist['UIRequiresFullScreen'] is True, 'iOS flags')
    require(len(set(plist['UISupportedInterfaceOrientations~ipad'])) == 4, 'iPad orientations')
    require('NSUserTracking'+'UsageDescription' not in plist, 'Tracking prompt')
    app = 'com.wqs.pocketrewind'
    config = (ROOT/'ios/project.yml').read_text()
    require('MARKETING_VERSION: "2.0"' in config and 'CURRENT_PROJECT_VERSION: "4"' in config, 'iOS version')
    gradle = (ROOT/'android/app/build.gradle.kts').read_text()
    require('versionCode = 3\n' in gradle and 'versionName = "2.0"' in gradle, 'Android version')
    require("connect-src 'none'" in (WEB/'index.html').read_text(), 'Offline policy')
    require('32LC7XDUPD' in config and 'PRODUCT_BUNDLE_IDENTIFIER: '+app+'\n' in config, 'iOS identity')
    require('applicationId = "'+app+'"' in (ROOT/'android/app/build.gradle.kts').read_text(), 'Android identity')
    manifest = ET.parse(ANDROID/'AndroidManifest.xml')
    permissions = [e.attrib['{http://schemas.android.com/apk/res/android}name'] for e in manifest.iter() if e.tag.startswith('uses-permission')]
    require(permissions == ['com.android.vending.BILLING'], f'Permissions {permissions}')
    for path in [IOS/'Workshop.swift', ANDROID/'java/com/wqs/pocketrewind/Policy.kt']:
        require(app+'.full_unlock' in path.read_text() and 'https://bigpump.cc/privacy/' in path.read_text(), f'Bridge constants {path}')
    forbidden = ['lau'+'ra','noob'+'claw','256'+'btc','game'+'boy','pola'+'roid','moto'+'rola','5d7q'+'94wc2a','so'+'ny','walk'+'man',
                 'ko'+'dak','nin'+'tendo','ca'+'sio','ad'+'mob','google'+'mobileads','firebase'+'analytics',
                 'appsf'+'lyer','com.google.android.gms.'+'ads','apptrack'+'ingtransparency','face'+'booksdk']
    paths = [ROOT / f for f in files(ROOT) if f.suffix not in {'.png','.jar'}]
    for suffix in ['ci','testflight']:
        paths.append(ROOT.parents[1]/'.github/workflows'/f'pocketrewind-{suffix}.yml')
    for path in paths:
        text = path.read_text(encoding='utf-8').lower()
        for term in forbidden:
            require(term not in text, f'Forbidden token {term} in {path}')
    print(f'PASS: {len(paths)} text files, RGB icon A, {len(source)} files per identical bundle, IDs and permissions')


if __name__ == '__main__':
    validate()
