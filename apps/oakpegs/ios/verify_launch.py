import sys
from PIL import Image, ImageStat

im = Image.open(sys.argv[1]).convert("RGB")
assert im.height > im.width and im.width >= 640
small = im.resize((120,240))
assert min(ImageStat.Stat(small).stddev) > 20, "Blank launch"
def gold(x,y):
    r,g,b = small.getpixel((x,y))
    return r > 135 and r > g > b and r-b > 45
def ink(y1,y2):
    return sum(gold(x,y) for x in range(10,110) for y in range(y1,y2))
assert ink(65,160)>410, "Missing board"
assert ink(160,215)>320, "Missing play control"
assert not any(gold(x,y) for x in range(32,88) for y in range(9)) and ink(235,240)==0, "Safe area"
print("Launch",im.size)
