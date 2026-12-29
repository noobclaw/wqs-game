"""Build from a temporary tree using Python + NumPy, Node (esbuild, acorn, sharp) and FFmpeg.

Set XHS_AUDIT to the directory containing both audit_artifact scripts.
Use PATH for Node, NODE_PATH for external JS modules and FFMPEG for a custom encoder.
"""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT/'web'
DIST = ROOT/'dist'
OUT = DIST/'xhs-minitool'
VERSION = '1.0.0'
ZIP = DIST/f'sanddrift-xhs-{VERSION}.zip'
DEPS = Path.home()/'.cache/codex-runtimes/codex-primary-runtime/dependencies'
LOCAL = ROOT.parents[2]/'xhs-shiba/apps/lantern/dist/minitool-zip-builder/scripts'
AUDIT = Path(os.getenv('XHS_AUDIT') or (LOCAL if all((LOCAL/('audit_artifact.'+ext)).is_file() for ext in ['mjs','py']) else DIST/'minitool-zip-builder/scripts')).expanduser().resolve()
BASE = 'e296ffc6b8d53239788023aeb54d38f2e81a92d4'


def has_numpy():
    import importlib.util
    return importlib.util.find_spec('numpy') is not None


def runtime():
    if not shutil.which('node'):
        os.environ['PATH'] += os.pathsep+str(DEPS/'node/bin')
    os.environ['NODE_PATH'] = os.pathsep.join(filter(None, [
        os.getenv('NODE_PATH'), str(ROOT/'node_modules'), str(ROOT.parents[1]/'node_modules'),
        str(DEPS/'node/node_modules'), str(Path.home()/'.opengame/source/node_modules')]))
    if not shutil.which('ffmpeg') and not os.getenv('FFMPEG'):
        ff = next((Path.home()/'Library/Python').glob('*/lib/python/site-packages/imageio_ffmpeg/binaries/ffmpeg-macos-*'),None)
        if ff:
            os.environ['FFMPEG']=str(ff)
    if not has_numpy() and (DEPS/'python/bin/python3').exists() and Path(sys.executable).resolve() != (DEPS/'python/bin/python3').resolve():
        python=str(DEPS/'python/bin/python3')
        os.execv(python,[python,*sys.argv])


def check_source():
    paths=['web','ios','android']
    run(['git','diff','--exit-code',BASE,'--',*paths])
    if run(['git','ls-files','--others','--exclude-standard','--',*paths]):
        raise RuntimeError('Untracked protected sources')


def prepare_audit():
    if all((AUDIT/name).is_file() for name in ('audit_artifact.mjs','audit_artifact.py')):
        return
    if os.getenv('XHS_AUDIT'):
        raise FileNotFoundError(AUDIT)
    archive=DIST/'builder.skill'
    if not archive.exists():
        run(['curl','-fsSL','https://fe-static.xhscdn.com/minitool/20261117152455/minitool-zip-builder-1.11.1.skill','-o',archive])
    if hashlib.sha256(archive.read_bytes()).hexdigest()!='b9e7ba8265963ed19301084e3f73d3a26ba21dcec0cea9e4dc127abc2b928ed7':
        raise ValueError('Unexpected official archive')
    with zipfile.ZipFile(archive) as z:
        for ext in ('mjs','py'):
            z.extract('minitool-zip-builder/scripts/audit_artifact.'+ext,DIST)


def replace(source, before, after):
    if source.count(before) != 1:
        raise ValueError('Recheck source around '+before)
    return source.replace(before, after)


def section(text, a, b):
    return text[text.index(a):text.index(b, text.index(a))]


def stage(folder):
    payload=folder/'payload'
    for f in (ROOT/'xhs').glob('*.js'):
        shutil.copy(f,folder)
    engine=folder/'engine'
    engine.mkdir()
    for name in ('gallery','paint','levels','sandEngine','storage'):
        js=(SRC/'engine'/f'{name}.js').read_text()
        if name=='gallery':
            js=replace(js,'SandDrift    /    ','禅意流沙    /    ')
        if name=='levels':
            js=replace(js,'[...profile].flatMap','[].concat(...[...profile].map')
            js=replace(js,'8,2*n]]:[])','8,2*n]]:[]))')
            js=replace(js,'row.at(-1)','row[row.length-1]')
            js=replace(js,'free:false','free:true')
        if name=='sandEngine':
            js=replace(js,'this.events.at(-1)','this.events[this.events.length-1]')
            js=replace(js,'pro=false,','')
            js=replace(js,'level,pro,mode','level,mode')
            js=replace(js,'this.pro?Infinity:3-this.spent','Infinity')
            js=replace(js,'if(!this.pro&&this.history.length>3)this.history.shift()','')
            js=replace(js,'if(!this.pro)this.spent++','')
        if name=='storage':
            js='const day=86400000\n'+js[js.index('export const utcDay'):]
        (engine/f'{name}.js').write_text(js)
    translations=(SRC/'engine/i18n.js').read_text().splitlines()
    keys=translations[1].split("'")[1].split()
    words=json.loads(translations[4].rstrip(',')).split('|')
    assert len(keys)==len(words)
    cn={k:v for k,v in zip(keys,words) if k not in
        'privacy restore pro more unlimited colors once buy offline retry none pending calm'.split()}
    cn.update(vortex='漩涡',leveler='平整',magnet='磁铁',tactics=cn['tactics'].replace('黑洞','漩涡'))
    (folder/'cn.js').write_text('export const t='+json.dumps(cn,ensure_ascii=False))
    src=(SRC/'app.js').read_text()
    ui=section(src,'const paths=', 'const undoText')
    collection=section(src,'function showThemes()', 'function store(')
    collection=replace(collection,"hasTheme(s,i)?'›':icon('lock')","'›'")
    collection=replace(collection,"i&&!s.isPro?icon('lock'):i+1","i+1")
    collection=replace(collection,'if(!s.isPro)return paywall()','')
    play=section(src,'function pieceHTML(', 'function finish()')
    for before,after in [
        ('g.pro?\'∞\':g.undoRemaining',"'∞'"),
        ('{level,seed,pro:s.isPro}','{level,seed}'),
        ('if(g)g.pro=s.isPro;',''),
        ('tap();haptic(\'light\');selected=',"sound.playCue('sand');haptic('light');selected="),
        ('requestAnimationFrame(frame)',''),
        ('if(moving)flow(g.active)',''),
        ('for(const key of tools)$(\'#\'+key).disabled=!g.canUse(key)',"""for(const key of tools){
  const el=$('#'+key),energy=g.energy
  if(energy<COST&&s[key])g.energy+=COST
  el.disabled=!g.canUse(key)
  g.energy=energy
  el.querySelector('b').textContent='×'+s[key]
 }"""),
        ("icon(k)+t[k]","icon(k)+t[k]+'<b></b>'"),
        ("$('#energy').value=g.energy","$('#game').dataset.phase=g.phase;$('#energy').value=g.energy"),
        ('ending=0','ending=0;lastPaint=0'),
        ('archive=dailySeed','final=null;archive=dailySeed')
    ]:
        play=replace(play,before,after)
    pointer=section(src,'function point(', 'let played=')+section(src,"document.addEventListener('pointerdown',e=>",'function activity()')
    entry=(folder/'app.js').read_text()
    for k,part in [('UI_PRIMITIVES',ui),('COLLECTION',collection),('PLAY',play),('POINTER',pointer)]:
        entry=replace(entry,'/* '+k+' */',part)
    (folder/'app.js').write_text(entry)
    (folder/'package.json').write_text('{"type":"module"}')
    shutil.copy(SRC/'tests/solutions.mjs',folder/'tests.mjs')
    tests=(folder/'tests.mjs').read_text().replace('../engine/', './engine/')
    (folder/'tests.mjs').write_text(tests)
    results=run(['node',folder/'tests.mjs'])
    if results!=run(['node',SRC/'tests/solutions.mjs']):
        raise ValueError('Puzzle replay mismatch')
    (DIST/'replays.txt').write_text(results+'\n')
    print(results.splitlines()[-1])
    run(['node','--input-type=module','-e',"""
import assert from 'node:assert/strict'
const scores=[]
globalThis.window={xhs:{launchOptions:{miniToolEnv:{buildVersion:9550000}},
 miniTool:{getRankList(){},getMyRank(){},submitScore:({score})=>{scores.push(score);return {score}}}}}
globalThis.document={documentElement:{style:{setProperty(){},getPropertyValue(){return '0px'}}}}
globalThis.innerWidth=390;globalThis.innerHeight=844;window.dispatchEvent=()=>{}
const host=await import(process.argv[1])
await host.readHost()
for(const n of [NaN,Infinity,-1100000,0,1000000,1100000])await host.submit(n)
assert.deepEqual(scores,[-1000000,0,1000000,1000000])
""",(folder/'host.js').as_uri()])
    run(['node','-e',"""
const sharp=require('sharp'),fs=require('fs'),path=require('path')
const [src,out]=process.argv.slice(1)
fs.mkdirSync(out)
;(async()=>{
  const files=fs.readdirSync(src).filter(n=>n.endsWith('.png'))
  if(files.length!==3)throw Error('Check art manifest')
  for(const name of files){
    const img=sharp(path.join(src,name)), before=await img.metadata()
    const info=await img.webp({quality:96,alphaQuality:100}).toFile(path.join(out,name.replace('.png','.webp')))
    if(info.width!==before.width||info.height!==before.height)throw Error(name)
  }
})()
""",SRC/'art',payload/'art'])
    css=(SRC/'style.css').read_text().replace('.png','.webp')
    css=replace(css,';filter:drop-shadow(-3px 6px 3px #0007)','')
    css=replace(css,'--h:calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom))','--h:100vh')
    css=css.replace('inset:8px','top:8px;left:8px;bottom:8px;right:8px').replace(
        'inset:0','top:0;bottom:0;left:0;right:0').replace('inset:32% 6% auto','top:32%;left:6%;right:6%')
    return css+'\n'+(ROOT/'xhs/style.css').read_text()


def run(args):
    return subprocess.check_output(args,cwd=ROOT,text=True).strip()


def audit(*args):
    log = run(args)
    print(log)
    if 'WARN:' in log or '0 warning(s)' not in log or 'PASS:' not in log:
        raise RuntimeError(log)
    return log


def build():
    runtime()
    check_source()
    DIST.mkdir(exist_ok=True)
    prepare_audit()
    auditHashes={f.name:hashlib.sha256(f.read_bytes()).hexdigest() for f in
                 (AUDIT/'audit_artifact.mjs', AUDIT/'audit_artifact.py')}
    sys.dont_write_bytecode=True
    from audio_tracks import render
    if run(['git','ls-files','--','dist/xhs-minitool',str(ZIP)]):
        raise RuntimeError('Tracked output')
    with tempfile.TemporaryDirectory(dir=DIST) as temp:
        staging=Path(temp)
        payload=staging/'payload'
        payload.mkdir()
        (payload/'style.css').write_text(stage(staging))
        shutil.copy(ROOT/'xhs/index.html',payload)
        run(['node','-e',"""
const build=require('esbuild')
build.buildSync({entryPoints:[process.argv[1]],bundle:true,outfile:process.argv[2],
  format:'iife',charset:'utf8',target:'es2017',legalComments:'none',minifyWhitespace:true})
""",staging/'app.js',payload/'game.js'])
        sound=render(payload/'audio')
        for f in payload.glob('*.js'):
            run(['node','-e',"""require('acorn').parse(require('fs').readFileSync(process.argv[1],'utf8'),
                {ecmaVersion:2017,sourceType:'script'})""",f])
        banned = r'https?://|fetch\s*\(|XMLHttpRequest|\bXHR\b|WebSocket|EventSource|RTCPeerConnection|WebAssembly|wasm|eval|new Function\b|localStorage|window\.(open|prompt)|navigator\.clipboard|taptap|StoreKit|purchase|isPro|paywall|wqs|bigpump|\$3\.99|AppleID|privacy|\biap\b|付费|商店|内购|购买|广告|backdrop-filter|filter\s*:\s*drop-shadow|AudioContext|isFollowed|FollowStatus|location\.(href|reload)|<a\b[^>]*download|\.download\b|onclick\s*=|\.at\(|\.flat(Map)?\(|Object\.hasOwn|replaceAll|<iframe|<object\b|javascript:|\bon\w+=["\x27]|<script(?! src=)|\b(import|export)\b|\bcq[wh]\b|type=.module'
        for f in payload.glob('*.*'):
            hit=re.search(banned,f.read_text(),re.I)
            if hit:
                raise ValueError((f,hit.group()))
        if OUT.exists():
            OUT.rename(staging/'previous')
        payload.rename(OUT)
    logs=[audit('node',AUDIT/'audit_artifact.mjs',OUT)]
    files={p.relative_to(OUT).as_posix():p.read_bytes() for p in sorted(OUT.rglob('*')) if p.is_file()}
    with zipfile.ZipFile(ZIP,'w') as z:
        for name,data in files.items():
            z.writestr(zipfile.ZipInfo(name),data,compress_type=zipfile.ZIP_DEFLATED)
    with zipfile.ZipFile(ZIP) as z:
        assert z.testzip() is None and z.namelist()==list(files) and 'index.html' in files
        assert all(z.read(n)==v for n,v in files.items())
    assert len(files)<=200 and ZIP.stat().st_size<=2097152
    logs.extend([audit('node',AUDIT/'audit_artifact.mjs',ZIP),audit(sys.executable,AUDIT/'audit_artifact.py',ZIP)])
    check_source()
    assert [n for n in files if n.endswith('.html')]==['index.html']
    assert all(Path(n).suffix in {'.js','.html','.css','.webp','.mp3'} for n in files)
    assert not any(re.search(rb'https?://|wqs|bigpump|StoreKit|isPro|AppleID',raw,re.I) for raw in files.values())
    store=DIST/'xhs-store'
    store.mkdir(exist_ok=True)
    shutil.copy(ROOT/'design/icon_a_sand_cube.png',store/'icon-1024.png')
    report=dict(version=VERSION,baseline=BASE,protectedDiffBytes=0,zip=ZIP.name,manifest=list(files),files=len(files),bytes=ZIP.stat().st_size,sha256=hashlib.sha256(ZIP.read_bytes()).hexdigest(),
                audio=sound,auditScripts=auditHashes,audits=logs,acorn='ES2017 script PASS',staticScan='PASS')
    (DIST/'xhs-build.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
    print(json.dumps(report,ensure_ascii=False),flush=True)
    if '--qa' in sys.argv:
        default=ROOT.parents[2]/'laura-doodleboo-h5/.tmp/xhs-venv/bin/python'
        python=os.getenv('XHS_PYTHON') or (default if default.is_file() else sys.executable)
        subprocess.run([python,ROOT/'tools/qa.py'],cwd=ROOT,check=True)


if __name__=='__main__':
    build()
