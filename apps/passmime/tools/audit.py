"""Static gates. Point S to official scripts, NODE_PATH to the Acorn install."""
import hashlib,json,os,re,subprocess,zipfile,struct
from pathlib import Path

os.chdir(Path(__file__).resolve().parents[1])
dist=Path('dist')
package=dist/'passmime-xhs-1.0.0.zip'
web=dist/'xhs-minitool'
scripts=Path(os.environ.get('S','../../../xhs-shiba/apps/lantern/dist/minitool-zip-builder/scripts'))
def check(command):
    r=subprocess.run(command,check=True,text=True,capture_output=True)
    print(r.stdout.strip())
    return r.stdout.strip()

def run():
    with zipfile.ZipFile(package) as z:
        assert not z.testzip()
        paths=z.namelist()
        assert len(paths)<=200 and paths.count('index.html')==1
        assert sorted(paths)==sorted(str(p.relative_to(web)) for p in web.rglob('*') if p.is_file())
        assert package.stat().st_size<=2*1024*1024
        for path in paths:
            assert Path(path).suffix in ['.html','.css','.js','.webp','.mp3']
            assert (web/path).read_bytes()==z.read(path)
            assert not re.search(rb'wqs|bigpump|storekit|\$2\.99|https?://|appleid-2',z.read(path),re.I),path
        assert not any(p.endswith('index.html') and p!='index.html' for p in paths)
        uncompressed=sum(e.file_size for e in z.infolist())
    audits=[]
    for exe,prog,target in [('node','audit_artifact.mjs',web),('node','audit_artifact.mjs',package),('python3','audit_artifact.py',package)]:
        msg=check([exe,scripts/prog,target])
        assert 'PASS:' in msg and '0 warning' in msg
        audits.append([prog,str(target),msg])
    check(['unzip','-tq',package])
    source='\n'.join((web/f).read_text() for f in paths if Path(f).suffix in ['.html','.js','.css'])
    forbidden=r'fetch\s*\(|XMLHttpRequest|WebSocket|EventSource|RTCPeerConnection|eval\b|new\s+Function|WebAssembly|type\s*=\s*["\x27]?module|<script(?!\s+src=)|\bon\w+\s*=\s*["\x27]|<a\b[^>]*download|window\.(?:open|prompt)|navigator\.clipboard|backdrop-filter|filter:\s*drop-shadow|javascript:|<(?:iframe|object)\b|data:[^,]+;base64|localStorage|WASD|\bShift(?!\()|空格|Q/E|广告|内购'
    hits=re.findall(forbidden,source,re.I)
    assert not hits,hits
    for path in re.findall('(?:src|href)="([^"]+)"',(web/'index.html').read_text()):
        assert path.startswith('./') and (web/path).is_file()
    js=sorted(web.glob('*.js'))
    acorn=check(['node','-e','''const parser=require("acorn");for(const file of process.argv.slice(1)){
      parser.parse(require("fs").readFileSync(file,"utf8"),{ecmaVersion:2017,sourceType:"script"});}
      console.log(parser.version,process.argv.slice(1).length,"scripts ES2017")''',*js])
    sizes={}
    for name,size in [('icon-1024',(1024,1024)),('cover-3x4',(1080,1440))]:
        f=dist/'xhs-store'/(name+'.png')
        assert struct.unpack('>II',f.read_bytes()[16:24])==size
        assert f.stat().st_size<(5 if name.startswith('icon') else 10)*1024**2
        sizes[name]=[size,f.stat().st_size]
    db=(web/'decks.js').stat().st_size
    badges=sum(f.stat().st_size for f in (web/'art').glob('*.webp') if f.stem not in ('star','masks'))
    assert db<=260000 and badges<=250000
    lufs=float(re.search(r'I:\s*(-?[.\d]+) LUFS',(dist/'loudness.log').read_text())[1])
    assert -17<=lufs<=-15
    report=dict(sha256=hashlib.sha256(package.read_bytes()).hexdigest(),files=len(paths),bytes=package.stat().st_size,
        expanded=uncompressed,deckBytes=db,badgeBytes=badges,lufs=lufs,assets=sizes,audits=audits,acorn=acorn,hits=hits,manifest=paths)
    (dist/'audit.json').write_text(json.dumps(report,indent=2,ensure_ascii=False))
    return report
if __name__=='__main__':print(run())
