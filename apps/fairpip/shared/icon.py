"""Original FairPip marquetry, rendered at twice the master resolution."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageColor
from math import sin,cos,pi
import json,random
HERE=Path(__file__).resolve().parent
APP=HERE.parent
RES=APP/'android/app/src/main/res'
IOS=APP/'ios/FairPip/Assets.xcassets/AppIcon.appiconset'
IOS.mkdir(parents=True,exist_ok=True)
S=2048
rng=random.Random(29)
def color(v):return ImageColor.getrgb(v)
def shade(a,b,f):
    return tuple(int(i+(j-i)*min(1,max(0,f))) for i,j in zip(a,b))
def rect(x,y,r):return (x-r,y-r,x+r,y+r)
def grain():
    im=Image.new('RGB',(S,S),'#6d361f')
    d=ImageDraw.Draw(im)
    for x in range(-60,S+80):
        t=.5+.26*sin(x/149)+.09*sin(x/6)+.09*sin(x/39)+rng.uniform(-.15,.15)
        d.line([(x+28*sin(y/340+x/64)+6*sin(y/70),y) for y in range(0,S+30,20)],shade(color('#391909'),color('#ac6439'),t),4)
    for i in range(-1,6):
        x=i*450-110
        for bottom in (0,1):
            y=bottom*S;v=1-2*bottom
            light=(i+bottom)%2
            tri=[(x-221,y),(x+221,y),(x,y+v*1510)]
            if bottom:x+=225;tri=[(x-218,y),(x+218,y),(x,y+v*1150)]
            else:tri[2]=(x,y+920)
            d.polygon(tri,'#edd5a3' if light else '#165664',outline='#2b160f',width=12)
            d.line([(x-181,y),(x,y+v*(920 if bottom else 732)),(x+181,y)],'#b5864f' if light else '#e1bf7e',8)
    grain=Image.new('L',im.size)
    dg=ImageDraw.Draw(grain)
    for i in range(5000):
        x=rng.randrange(S);y=rng.randrange(S)
        dg.line([(x+7*sin((y+j)/75+x/140),y+j) for j in range(0,320,10)],rng.randrange(4,39),rng.randrange(1,5))
    return Image.composite(Image.new('RGB',im.size,'#472107'),im,grain)
def stone(im,x,y,r,white):
    shade_layer=Image.new('RGBA',im.size)
    ImageDraw.Draw(shade_layer).ellipse(rect(x+15,y+50,r+20),'#140707dc')
    im.alpha_composite(shade_layer.filter(ImageFilter.GaussianBlur(30)))
    d=ImageDraw.Draw(im)
    cols=['#965632','#efbb77','#fff5d6','#b57241','#f0c99b','#fff3da','#fffefa'] if white else ['#050a0f','#33424b','#929e9f','#0e1012','#0b1119','#263340','#61737b']
    for j in range(45,-1,-1):d.ellipse(rect(x,y+j,r),shade(color(cols[1]),color(cols[0]),j/45))
    for a in range(r,0,-1):
        t=(r-a)/r
        c=shade(color(cols[2]),color(cols[3]),t*7) if t<.15 else shade(color(cols[4]),color(cols[6]),(t-.15)*1.1)
        d.ellipse(rect(x-int(64*t),y-int(105*t),a),c)
    d.ellipse(rect(x,y,int(.79*r)),outline=cols[3],width=6)
    d.arc(rect(x,y,int(.91*r)),190,315,'#fff7dd',14)
    d.arc(rect(x,y,int(.80*r)),36,136,cols[2],5)
    glint=Image.new('RGBA',im.size,(255,255,255,0));g=ImageDraw.Draw(glint)
    g.ellipse((x-170,y-193,x+20,y-140),'#ffffffaa')
    im.alpha_composite(glint.filter(ImageFilter.GaussianBlur(18)))
def die(im,x,y,angle,pips):
    obj=Image.new('RGBA',(540,540))
    d=ImageDraw.Draw(obj)
    for k in range(34,-1,-1):
        d.rounded_rectangle((93,82+k,447,436+k),74,shade(color('#edbb7c'),color('#864927'),k/34))
    for k in range(32):
        d.rounded_rectangle((93+k,82+k,447-k,436-k),74-k,shade(color('#edc38b'),color('#fff3d1'),k/32))
    d.arc((100,89,440,429),180,282,'#fffdf1',10)
    for dx,dy in pips:
        u,v=270+dx*92,259+dy*92
        d.ellipse(rect(u,v+4,34),'white');d.ellipse(rect(u,v,34),'#171b20');d.arc(rect(u,v,28),8,128,'#445560',5)
    obj=obj.rotate(angle,resample=Image.Resampling.BICUBIC)
    shadow=Image.new('RGBA',obj.size,'#1a0903')
    shadow.putalpha(obj.getchannel('A'))
    im.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(17)),(x-265,y-242))
    im.alpha_composite(obj,(x-270,y-270))
def shrink(im,n):return im.resize((n,n),Image.Resampling.LANCZOS)
bg=grain().convert('RGBA')
fg=Image.new('RGBA',bg.size)
stone(fg,813,888,340,True);stone(fg,1264,917,326,False)
die(fg,809,1240,14,[(-1,-1),(1,-1),(0,0),(-1,1),(1,1)])
die(fg,1226,1243,-10,[(-1,1),(0,0),(1,-1)])
master=Image.alpha_composite(bg,fg).convert('RGB')
icon=shrink(master,1024)
icon.save(HERE/'icon.png')
check=icon.copy()
mask=Image.new('L',icon.size)
ImageDraw.Draw(mask).ellipse(rect(512,512,341),255)
check=Image.composite(icon,Image.new('RGB',icon.size,'#181e24'),mask)
ImageDraw.Draw(check).ellipse(rect(512,512,338),outline='#fc6',width=2)
check.save(HERE/'adaptive-check.png')
entries=[]
for pt in [20,29,40,60,76,83.5,1024]:
    for scale in ([1] if pt==1024 else [2] if pt==83.5 else [1,2] if pt==76 else [2,3] if pt==60 else [1,2,3]):
        px=int(pt*scale);name=f'icon-{px}.png'
        shrink(icon,px).save(IOS/name)
        for idiom in (['ios-marketing'] if pt==1024 else ['ipad'] if pt in [76,83.5] or scale==1 else ['iphone'] if scale==3 or pt==60 else ['iphone','ipad']):
            if pt==60 and scale==1:continue
            entries.append(dict(size=f'{pt}x{pt}',idiom=idiom,filename=name,scale=f'{scale}x'))
info={'info':dict(version=1,author='xcode')}
(IOS/'Contents.json').write_text(json.dumps(dict(images=entries,**info),indent=2))
(IOS.parent/'Contents.json').write_text(json.dumps(info))
for name,density in zip(['mdpi','hdpi','xhdpi','xxhdpi','xxxhdpi'],[1,1.5,2,3,4]):
    path=RES/('mipmap-'+name);path.mkdir(parents=True,exist_ok=True)
    for layer,image,size in [('ic_launcher',icon,48),('ic_bg',bg.convert('RGB'),108),('ic_fg',fg,108)]:
        shrink(image,int(size*density)).save(path/(layer+'.png'))
xml=RES/'mipmap-anydpi-v26/ic_launcher.xml';xml.parent.mkdir(parents=True,exist_ok=True)
xml.write_text('<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@mipmap/ic_bg"/><foreground android:drawable="@mipmap/ic_fg"/></adaptive-icon>\n')
