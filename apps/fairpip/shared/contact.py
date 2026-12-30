"""Read back the current QA captures as labeled inspection sheets."""
import json
from pathlib import Path
from PIL import Image,ImageDraw
root=Path(__file__).resolve().parent/'test-results'
report=json.loads((root/'report.json').read_text())
names=report['shots']+['result','committed-result']+[f'motion-{i}' for i in range(4)]+[f'motion-run-{i:03}' for i in range(len(report['frames']))]
for i in range(0,len(names),30):
    sheet=Image.new('RGB',(6*196,5*292),'#17110b')
    for j,name in enumerate(names[i:i+30]):
        im=Image.open(root/(name+'.png')).convert('RGB')
        assert im.getextrema()[0][1]-im.getextrema()[0][0]>75,name
        im.thumbnail((192,263))
        x,y=j%6*196,j//6*292
        sheet.paste(im,(x+(196-im.width)//2,y))
        ImageDraw.Draw(sheet).text((x+6,y+264),name,'#efc78c')
    sheet.save(root/f'sheet-{i//30}.jpg',quality=85)
