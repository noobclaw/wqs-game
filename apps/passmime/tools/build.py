"""Run with Python + Pillow, FFmpeg (or imageio-ffmpeg), Node and Playwright."""
import os, sys, json, shutil, hashlib, re, subprocess, zipfile
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
os.chdir(root)
out = Path('dist/xhs-minitool')
store = Path('dist/xhs-store')
archive = Path('dist/passmime-xhs-1.0.0.zip')
ff = os.getenv('FFMPEG') or shutil.which('ffmpeg')
if not ff:
    import imageio_ffmpeg
    ff = imageio_ffmpeg.get_ffmpeg_exe()
if out.exists():
    shutil.rmtree(out)
for d in [out/'art',out/'audio',store]:
    d.mkdir(parents=True,exist_ok=True)
for f in Path('xhs').iterdir():
    if f.suffix in ('.css','.js','.html'):
        shutil.copyfile(f, out/f.name)
names = dict(re.findall(r'"(\w+)" = "([^"]+)";',Path('ios/App/zh-Hans.lproj/Localizable.strings').read_text()))
descriptions = {
 'animals':'学一声动物叫','food':'用动作点菜','sports':'客厅运动会','awkward':'演到脚趾抓地',
 'movies':'重演银幕名场面','music':'来场空气演奏','travel':'带你环游世界','feelings':'表情包大赛',
 'space':'登上太空飞船','history':'穿越古今','professions':'猜猜我做哪行','inventions':'猜猜怎么用',
 'nature':'从雨滴到山川','festivals':'一起过大节','kitchen':'大厨请就位','school':'重返教室',
 'fantasy':'施个小魔法','impressions':'动物也会跳舞'}
data=[]
for deck in json.loads(Path('shared/decks/decks.json').read_text())['decks']:
    key = deck['id']
    cards = [[w['zh-Hans'],*w['taboo']['zh-Hans']] for w in deck['words']]
    assert len(cards)==120 and all(len(c)==3 and all(s.strip() and '�' not in s for s in c) for c in cards)
    data.append(dict(id=key,name=names[key],desc=descriptions[key],cards=cards))
assert set(descriptions)=={d['id'] for d in data} and len(data)==18
db=out/'decks.js'
db.write_text('var decks='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n')
assert db.stat().st_size<=260000
sizes=[]
for key in [*descriptions,'masks','star']:
    im=Image.open('design/badges/'+key+'.png').convert('RGBA')
    im.thumbnail((256,256), Image.Resampling.LANCZOS)
    path=out/'art'/(key+'.webp')
    im.save(path,quality=86,method=6)
    sizes.append(path.stat().st_size)
print('data bytes',db.stat().st_size,'18 badges',sum(sizes[:18]),'all art',sum(sizes))
assert sum(sizes[:18])<=250000
for name in ['bgm_party','tick','bell','win','fanfare','skip','streak']:
    bg=name=='bgm_party'
    subprocess.run([ff,'-loglevel','error','-y','-i','shared/sounds/'+name+'.wav',
                    '-map_metadata','-1',*(['-af','loudnorm=I=-16:TP=-2:LRA=7'] if bg else []),
                    '-ac','1','-ar','44100','-codec:a','libmp3lame','-b:a','128k' if bg else '80k',
                    str(out/'audio'/(name+'.mp3'))],check=True)
log=subprocess.run([ff,'-i',str(out/'audio/bgm_party.mp3'),'-af','ebur128','-f','null','-'],stderr=subprocess.PIPE,text=True,check=True).stderr
summary=log.rsplit('Summary:',1)[1]
Path('dist/loudness.log').write_text(summary)
print(summary)
assert -17<=float(re.search(r'I:\s*(-?[.\d]+) LUFS',summary)[1])<=-15
shutil.copyfile('design/icon_a_masks.png',store/'icon-1024.png')
subprocess.run([os.getenv('PY',sys.executable),'tools/cover.py'],check=True)
with zipfile.ZipFile(archive,'w') as z:
    for f in sorted(out.rglob('*')):
        if f.is_file():
            z.writestr(zipfile.ZipInfo(f.relative_to(out).as_posix()),f.read_bytes(),zipfile.ZIP_DEFLATED,compresslevel=9)
print(archive,archive.stat().st_size,hashlib.sha256(archive.read_bytes()).hexdigest())
