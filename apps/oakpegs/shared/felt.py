import random
from pathlib import Path
from PIL import Image
r=random.Random(28)
im=Image.new("L",(256,256))
im.putdata([max(0,min(255,int(r.gauss(128,44)+(-1)**(i%256+i//256)*14))) for i in range(65536)])
im.save(Path(__file__).resolve().parents[1]/"web/felt.png")
