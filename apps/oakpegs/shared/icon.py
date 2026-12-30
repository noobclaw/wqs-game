"""Deterministic oak, ivory and turned brass. Render with Pillow 10+."""
from PIL import Image,ImageDraw,ImageFilter,ImageColor
from pathlib import Path
from math import sin,exp
from random import Random
import json
root=Path(__file__).resolve().parents[1]
r=Random(28)
SS=2
def px(*values):
    return tuple(round(v*SS) for v in values)
def points_px(points):
    return [px(x,y) for x,y in points]
def grid(i,j):
    return 135+i*192+j*38,203+j*184-i*46
def mix(a,b,t):
    return tuple(round(x*(1-t)+y*t) for x,y in zip(a,b))
def ramp(colors):
    stops=[ImageColor.getrgb('#'+c) for c in colors.split()]
    return [mix(a,b,i/100) for a,b in zip(stops,stops[1:]) for i in range(100)]+[stops[-1]]
def sample(p,t):
    return p[int(min(1,max(t,0))*(len(p)-1))]
def oval(d,x,y,w,h,color):
    d.ellipse(px(x-w,y-h,x+w,y+h),color)
def shadow(dst,box,blur,alpha=150):
    im=Image.new('RGBA',dst.size)
    ImageDraw.Draw(im).ellipse(px(*box),(37,12,3,alpha))
    dst.alpha_composite(im.filter(ImageFilter.GaussianBlur(blur*SS)))
im=Image.new('RGBA',px(1024,1024),'#d7954d')
d=ImageDraw.Draw(im,'RGBA')
p=ramp('9c531f d6883b f9c171 e69a47 c07632 85401b')
for i in range(-80,1350):
    coords=[]
    for x in range(-2,1040,6):
        y=i-.23*x+6*sin(i*.041+x*.015)+10*sin(x*.007+i*.025)+20*exp(-((x-330)/155)**2)*sin(i*.035)+r.random()
        coords.append((x,y))
    d.line([px(x,y) for x,y in coords],sample(p,i/1330+.046*sin(i*.23)+.019*sin(i*.11)+r.gauss(0,.047)),4*SS)
im=im.filter(ImageFilter.GaussianBlur(.9*SS))
d=ImageDraw.Draw(im)
for i in range(36000):
    x,y=r.randrange(1024),r.randrange(1024)
    w=r.randrange(1,24)
    d.line(px(x,y,x+w,y-w*.22),mix(im.getpixel(px(x,y))[:3],r.choice([(68,18,2),(255,236,188)]),r.random()*.16),r.choice([1,1,2])*SS)
wood=im
im=Image.new("RGBA",wood.size)
def hole(x,y):
    d=ImageDraw.Draw(im)
    for a,b,t,color in [(70,43,3,'#ffda86'),(68,41,-2,'#9c501d'),(62,38,0,'#4b210c'),(59,34,2,'#261007'),(51,27,-3,'#130a06')]:
        oval(d,x,y+t,a,b,color)
    d.arc(px(x-59,y-35,x+59,y+36),22,149,'#6a3212',5*SS)
for j in range(-1,6):
    for i in range(-1,7):
        hole(*grid(i,j))
card=Image.new('RGBA',px(620,830),'#fff3d5')
d=ImageDraw.Draw(card)
for i in range(18000):
    x,y=r.randrange(620),r.randrange(830)
    d.line(px(x,y,x+3,y+1),'#f4e6cb')
d.rounded_rectangle(px(18,18,602,812),32*SS,outline='#c19a56',width=5*SS)
red='#b21e21'
# Engraved A and heart pip drawn as paths to avoid font dependencies.
d.polygon(points_px([(54,221),(54,205),(73,201),(127,55),(150,55),(205,201),(222,205),(222,221),(146,221),(146,205),(165,201),(153,165),(104,165),(91,201),(111,205),(111,221)]),red)
d.polygon(points_px([(111,146),(143,146),(127,98)]),'#fff3d5')
for x in [112,169]:oval(d,x,286,38,38,red)
d.polygon(points_px([(78,303),(201,303),(140,379)]),red)
mask=Image.new('L',card.size)
ImageDraw.Draw(mask).rounded_rectangle(px(0,0,619,829),48*SS,fill=255)
card.putalpha(mask)
card=card.resize(px(465,623),Image.Resampling.LANCZOS)
card=card.rotate(-16,expand=True,resample=Image.Resampling.BICUBIC)
shade=Image.new('RGBA',im.size)
cx,cy=px(514,464)
shade.paste('#321505',(cx+12,cy+20),card.getchannel('A'))
im.alpha_composite(shade.filter(ImageFilter.GaussianBlur(16*SS)))
im.alpha_composite(card,(cx,cy))
def peg(x,y,scale):
    # The hole has already been drawn once by the grid loop.
    shadow(im,(x-48,y-37,x+418,y+31),18)
    shadow(im,(x-83,y-35,x+112,y+40),10)
    p=ramp('381602 97501a eda732 fff7be ffee9b f7b441 ca711a 82420c 69300d b46512 fdd85a 713309')
    obj=Image.new('RGBA',px(300,660))
    g=ImageDraw.Draw(obj)
    profile=[(0,36),(205,54),(220,71),(242,71),(246,58),(263,58),(282,85),(298,85),(315,71),(355,60),(405,67),(425,90),(440,90),(450,84),(468,112),(510,112)]
    profile=points_px(profile)
    for (a,w),(b,v) in zip(profile,profile[1:]):
        for h in range(a,b):
            radius=round(w+(h-a)/(b-a)*(v-w))
            intensity=min(1,.53+h/(210*SS))*(.7 if v>w else 1)
            for u in range(-radius,radius+1):
                color=sample(p,(u/radius+1)/2+.015*sin(h*.028/SS))
                py=580*SS-h+round(22*SS*(1-(u/radius)**2)**.5)
                # Overlap scanlines across bevels so shrinking never exposes the wood.
                g.line((150*SS+u,py,150*SS+u,py+SS),tuple(int(q*intensity) for q in color))
    for h,w in [(218,72),(244,67),(283,85),(301,83),(422,90),(439,91),(470,112),(512,112)]:
        g.arc(px(150-w,580-h-24,150+w,580-h+24),0,180,'#502203',5*SS)
        g.arc(px(150-w,576-h-24,150+w,576-h+24),3,155,'#ffe980',3*SS)
    for i,col in [(0,'#75400f'),(3,'#ffee96'),(9,'#b56a15'),(14,'#ffcb54'),(22,'#9a5314'),(26,'#ffe589')]:
        oval(g,150,68,112-i,42-i*.42,col)
    g.arc(px(53,36,247,99),190,285,'#fffaca',6*SS)
    g.polygon(points_px([(150,48),(174,68),(150,88),(126,68)]),'#ba7119')
    obj=obj.resize(px(scale*300,scale*660),Image.Resampling.LANCZOS)
    im.alpha_composite(obj,px(x-150*scale,y-580*scale))
peg(*grid(2,2),.69)
peg(*grid(0,3),1.06)
foreground=im
im=Image.alpha_composite(wood,foreground).convert('RGB').resize((1024,1024),Image.Resampling.LANCZOS)
im.save(root/'shared/icon.png')
assets=root/'ios/OakPegs/Assets.xcassets'
folder=assets/'AppIcon.appiconset'
folder.mkdir(parents=True,exist_ok=True)
info={'info':{'author':'xcode','version':1}}
(assets/'Contents.json').write_text(json.dumps(info))
im.save(folder/'icon.png')
(folder/'Contents.json').write_text(json.dumps(dict(**info,images=[dict(filename='icon.png',idiom='universal',platform='ios',size='1024x1024')])))
for density,size in zip(['mdpi','hdpi','xhdpi','xxhdpi','xxxhdpi'],[48,72,96,144,192]):
    dest=root/'android/app/src/main/res'/('mipmap-'+density)
    dest.mkdir(parents=True,exist_ok=True)
    im.resize((size,size),Image.Resampling.LANCZOS).save(dest/'ic_launcher.png')

# 108 dp canvas, 72 dp visible circle, 66 dp safe circle. Keep the holes
# and pins together when the launcher animates the parallax layers.
res=root/'android/app/src/main/res'
adaptive=res/'mipmap-anydpi-v26'
adaptive.mkdir(parents=True,exist_ok=True)
(adaptive/'ic_launcher.xml').write_text('''<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/oak_background" />
    <foreground android:drawable="@drawable/oak_foreground" />
</adaptive-icon>
''')
layers=res/'drawable-xxxhdpi'
layers.mkdir(parents=True,exist_ok=True)
wood.convert('RGB').resize((432,432),Image.Resampling.LANCZOS).save(layers/'oak_background.png')
layer=Image.new('RGBA',(432,432))
layer.alpha_composite(foreground.resize((304,304),Image.Resampling.LANCZOS),(64,64))
layer.save(layers/'oak_foreground.png')
