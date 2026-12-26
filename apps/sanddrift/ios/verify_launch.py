import sys
from PIL import Image, ImageStat

im = Image.open(sys.argv[1]).convert('RGB')
w,h = im.size
im = im.crop((w//20,h//8,w*19//20,h*7//8)).resize((120,200))
lum = im.convert('L')
hist = lum.histogram()
if (lum.entropy() < 3.0 or ImageStat.Stat(lum).stddev[0]<24 or
        sum(hist[:90])<2500 or sum(hist[160:])<500 or
        sum(1 for r,g,b in im.getdata() if r>120 and r>g*1.45 and g>b)>15000 or
        sum(1 for r,g,b in im.getdata() if r>120 and r>g*1.45 and g>b)<300):
    raise SystemExit('No visible SandDrift home screen')
print('Non-solid launch, entropy', lum.entropy())
