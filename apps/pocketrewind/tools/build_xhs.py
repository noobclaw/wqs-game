"""Run with Python 3.11+, NumPy, Pillow, Node (esbuild/acorn) and FFmpeg."""
import base64, hashlib, json, os, re, shutil, subprocess, sys, tempfile, zipfile
from pathlib import Path

sys.dont_write_bytecode=True
ROOT=Path(__file__).resolve().parents[1]
DIST=ROOT/'dist'
OUT=DIST/'xhs-minitool'
ZIP=DIST/'pocketrewind-xhs-1.0.0.zip'
BASE='a04630bad23550ba95f84bca2e14c5c147a21917'
DEPS=Path.home()/'.cache/codex-runtimes/codex-primary-runtime/dependencies'
SIBLING=ROOT.parents[2]
AUDIT=Path(os.environ.get('XHS_AUDIT') or SIBLING/'xhs-shiba/apps/lantern/dist/minitool-zip-builder/scripts').expanduser().resolve()
os.environ['PATH']+=os.pathsep+str(DEPS/'node/bin')
os.environ['NODE_PATH']=os.pathsep.join(filter(None,[os.getenv('NODE_PATH'),str(ROOT/'node_modules'),str(SIBLING/'laura-doodleboo-h5/node_modules'),str(DEPS/'node/node_modules')]))

def run(*args):
    return subprocess.check_output(args,cwd=ROOT,text=True).strip()

def check():
    paths=['web','ios','android']
    run('git','diff','--exit-code',BASE,'--',*paths)
    assert not run('git','ls-files','--others','--',*paths)
    for line in run('git','ls-tree','-r',BASE,'--',*paths).splitlines():
        meta,path=line.split('\t')
        data=(ROOT/path).read_bytes()
        assert hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()==meta.split()[-1],path

def preview_uri(stem):
    import io
    from PIL import Image
    orig=Image.open(ROOT/'web/assets'/(stem+'.png')).convert('RGBA')
    for width in range(min(orig.width,768),250,-7):
        im=orig.resize((width,round(orig.height*width/orig.width)),Image.Resampling.LANCZOS)
        buf=io.BytesIO()
        im.save(buf,'WEBP',quality=92)
        encoded=base64.b64encode(buf.getvalue()).decode()
        if len(buf.getvalue())<=102400 and 'wqs' not in encoded.lower():
            return 'data:image/webp;base64,'+encoded
    raise ValueError(stem)

def images(target):
    from PIL import Image, ImageChops
    target.mkdir(exist_ok=True)
    files=sorted((ROOT/'web/assets').glob('*.png'))
    assert len(files)==64
    for f in files:
        im=Image.open(f).convert('RGBA')
        im.thumbnail((1024,1024),Image.Resampling.LANCZOS)
        out=target/(f.stem+'.webp')
        # Avoid incidental legacy substrings in compressed bytes and inline preview data.
        for q in range(94,81,-1):
            im.save(out,'WEBP',quality=q,method=6,alpha_quality=100)
            data=out.read_bytes()
            if b'wqs' not in data.lower():break
        test=Image.open(out).convert('RGBA')
        assert test.size==im.size and not ImageChops.difference(test.getchannel('A'),im.getchannel('A')).getbbox()

def audit(payload,z):
    logs=[]
    for command,ext,item in [('node','mjs',payload),('node','mjs',z),(sys.executable,'py',z)]:
        log=run(command,AUDIT/('audit_artifact.'+ext),item)
        print(log)
        assert 'PASS:' in log and 'ERROR:' not in log
        for line in log.splitlines():
            if line.startswith('WARN:'):assert item==z and 'recommended target is 2 MiB' in line
        logs.append(log)
    return logs

def verify(payload,z):
    files=sorted(p.relative_to(payload).as_posix() for p in payload.rglob('*') if p.is_file())
    assert len(files)<=120 and [n for n in files if n.endswith('.html')]==['index.html']
    assert all(Path(n).suffix in ['.html','.css','.js','.webp','.mp3'] for n in files)
    bad=r'''wqs|bigpump|appleid|https?://|pocketrewind:|storekit|\$3\.99|paywall|full_unlock|isPro\b|购买|隐私政策|\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|RTCPeerConnection|\beval\b|new\s+Function\b|WebAssembly|type=["']module|<script(?! src=)|\son\w+=["']|<(?:iframe|object|a\b)|\.download\b|window\.(?:open|prompt)|navigator\.clipboard|backdrop-filter|filter:\s*drop-shadow|location\.reload|getFollowStatus|openFollow'''
    for n in files:
        f=payload/n
        if f.suffix in ('.js','.html','.css'):
            assert all(len(base64.b64decode(blob))<=102400 for blob in re.findall(r'base64,([A-Za-z0-9+/=]+)',f.read_text()))
            hit=re.search(bad,f.read_text(),re.I)
            assert not hit,(n,hit.group(),f.read_text()[hit.start()-40:hit.end()+50])
        assert not re.search(rb'wqs|bigpump|https?://',f.read_bytes(),re.I)
    run('node','-e',"""for(const file of process.argv.slice(1))require('acorn').parse(require('fs').readFileSync(file,'utf8'),{ecmaVersion:2017,sourceType:'script'})""",*payload.rglob('*.js'))
    with zipfile.ZipFile(z,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as archive:
        for name in files:
            archive.writestr(zipfile.ZipInfo(name), (payload/name).read_bytes(),compress_type=zipfile.ZIP_DEFLATED)
    with zipfile.ZipFile(z) as archive:
        assert not archive.testzip() and archive.namelist()==files
        assert all(archive.read(n)==(payload/n).read_bytes() for n in files)
    size=z.stat().st_size
    assert 3.5<=size/1048576<=6.5,size
    return dict(files=len(files),bytes=size,sha256=hashlib.sha256(z.read_bytes()).hexdigest(),audits=audit(payload,z),
                acorn='ES2017 script',static_hits=0,webp=64,alpha='identical',base=BASE)

def build():
    check()
    from adapt import stage
    from audio_xhs import synth,measure
    ff=os.getenv('FFMPEG') or shutil.which('ffmpeg') or next((Path.home()/'Library/Python').glob('*/lib/python/site-packages/imageio_ffmpeg/binaries/ffmpeg-macos-*'))
    DIST.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=DIST) as folder:
        tmp=Path(folder);payload=tmp/'payload';payload.mkdir()
        (payload/'shop.css').write_text(stage(ROOT,tmp))
        shutil.copy(ROOT/'xhs/index.html',payload)
        if '--quick' in sys.argv:
            for name in ['art','audio']:shutil.copytree(OUT/name,payload/name)
        else:
            images(payload/'art')
            (payload/'audio').mkdir()
            synth(payload/'audio',ff)
        # File URL origins isolate image canvases. Supply small WebPs for file preview.
        images_for_cards={f.stem[:-6]:preview_uri(f.stem[:-6]) for f in sorted((payload/'art').glob('*-front.webp'))}
        (tmp/'shim.js').write_text((ROOT/'xhs/compat.js').read_text()+'\nconst postcardArt='+json.dumps(images_for_cards)+';')
        run('node','-e',"""const [entry,outfile,shim]=process.argv.slice(1)
require('esbuild').buildSync({entryPoints:[entry],outfile,banner:{js:require('fs').readFileSync(shim,'utf8')},
  format:'iife',bundle:true,target:'es2017',charset:'utf8',legalComments:'none'})""",tmp/'app.js',payload/'app.js',tmp/'shim.js')
        lufs=measure(payload/'audio/bgm.mp3',ff)
        z=tmp/ZIP.name
        report=verify(payload,z)
        check()
        if OUT.exists():shutil.rmtree(OUT)
        payload.rename(OUT);z.replace(ZIP)
        report['lufs']=lufs
        print(report)
        (DIST/'build.json').write_text(json.dumps(report,indent=2))
    if '--quick' not in sys.argv:
        python=os.getenv('PW') or SIBLING/'laura-doodleboo-h5/.tmp/xhs-venv/bin/python'
        subprocess.run([python,'-B',ROOT/'tools/store.py'],cwd=ROOT,check=True)
if __name__=='__main__':
    if sys.version_info<(3,11) and (DEPS/'python/bin/python3').exists():
        os.execv(DEPS/'python/bin/python3',['python3',*sys.argv])
    build()
