import * as T from '../../vendor/three.module.min.js'
import {trails} from './terrain.js'
import {random} from './paint.js'

const size=512
export function surface(n=size,h=n){
 const canvas=document.createElement('canvas')
 canvas.width=n;canvas.height=h
 return canvas.getContext('2d',{willReadFrequently:true})
}
export function texture(c,color=true){
 const t=new T.CanvasTexture(c.canvas)
 t.wrapS=t.wrapT=T.RepeatWrapping
 t.anisotropy=8
 if(color)t.colorSpace=T.SRGBColorSpace
 return t
}
const maps=new Map()
function weather(kind){
 if(maps.has(kind))return maps.get(kind)
 const c=surface(),rough=surface(),height=surface(),r=random(513+kind.length)
 const rect=(color,x=0,y=0,w=size,h=size)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
 const spot=(color,x,y,d)=>{
  const g=c.createRadialGradient(x,y,0,x,y,d)
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00')
  rect(g,x-d,y-d,d*2,d*2)
 }
 const earth=kind==='earth',road=kind==='road',steel=kind==='steel',wall=kind==='wall'
 rect(({snow:'#d6e9f6',earth:'#97915e',sand:'#cba06d',asphalt:'#62686b',concrete:'#89909a',road:'#454c50',wood:'#bf955f',slab:'#aba99d',wall:'#bebbad',leaves:'#bdc78a'})[kind]||'#e2e0d6')
 // Wrap large mottling across tile seams. Micro relief is sampled separately from paint.
 for(const n of [4,12,32,128]){
  const layer=surface(n),data=layer.createImageData(n,n)
  for(let i=0;i<data.data.length;i+=4){
   const k=r()*255
   data.data.set([k,k,k,255],i)
  }
  layer.putImageData(data,0,0)
  c.globalCompositeOperation='overlay';c.globalAlpha=earth?.32:steel?.035:.1
  const d=size/n
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)c.drawImage(layer.canvas,i*size+d/2,j*size+d/2,size,size)
 }
 c.globalCompositeOperation='source-over';c.globalAlpha=1
 if(earth||kind==='leaves'){
  for(let i=0;i<75;i++)spot(i%3?'#49582888':'#c1987099',r()*512,r()*512,15+r()*68)
  for(let i=0;i<9800;i++){
   const x=r()*512,y=r()*512
   rect(i%2?'#fbec9877':'#25361b83',x,y,1+r(),1+r()*5)
   if(i%19===0){rect('#32291f88',x,y,5,3);rect('#dac9a6',x,y,4,1.6)}
  }
 }
 if(kind==='sand'){
  for(let i=0;i<350;i++){
   const x=r()*512,y=r()*512
   spot(i%2?'#8a4f2228':'#ffda8724',x,y,5+r()*41)
   c.strokeStyle='#69341147';c.lineWidth=.9;c.beginPath();c.moveTo(x,y)
   for(let j=1;j<=4;j++)c.lineTo(x+j*7,y+r()*10)
   c.stroke()
  }
 }
 if(kind==='asphalt')for(let i=0;i<1900;i++)rect(i%3?'#22293355':'#c3d1cf35',r()*512,r()*512,1+r()*4,1+r()*3)
 if(wall||kind==='slab'||kind==='concrete'){
  for(let i=0;i<32;i++)spot('#4b383326',r()*512,r()*512,8+r()*70)
  for(let y=0;y<512;y+=wall?84:256){
   rect('#57524e',0,y,512,3);rect('#e5dbbe',0,y+3,512,2)
   for(const x of [26,482])rect('#534d46',x,y+24,5,5)
  }
  for(let x=0;x<512;x+=wall?512:256)rect('#625f56',x,0,3)
  if(wall){
   const g=c.createLinearGradient(0,245,0,512)
   g.addColorStop(0,'#29302c00');g.addColorStop(1,'#29302cca');rect(g)
   for(let i=0;i<120;i++)rect('#28332e24',r()*512,512,2+r()*7,-r()*138)
   for(let i=0;i<7;i++)rect('#383d39',310,42+i*6,124,4)
  }
 }
 if(road){
  for(const y of [18,484])rect('#e0ae47',0,y,512,8)
  for(const y of [105,177,330,402])for(let i=0;i<18;i++)rect('#17182016',0,y+r()*23,512,r()*5)
  rect('#d9d7c2',0,251,274,10)
  for(let i=0;i<1300;i++)rect('#44484888',r()*512,[18,484,251][i%3]+r()*9,r()*6,r()*3)
 }
 if(kind==='rib'||kind==='wood'){
  const wood=kind==='wood'
  for(let x=0;x<512;x+=wood?64:32){
   rect('#332e2999',x,0,wood?5:9);rect('#fffff9aa',x+10,0,3)
   for(let i=0;i<90;i++)rect(wood?'#582d151e':'#412d1a66',x+r()*(wood?64:10),r()*512,1+r()*2,r()*(wood?110:14))
  }
  if(!wood){
   rect('#202320bc',30,66,290,48)
   c.font='bold 31px monospace';c.fillStyle='#fff8db';c.fillText('ZS  04-7281',50,101)
  }
 }
 if(kind==='fabric')for(let i=0;i<512;i+=4){
  rect('#473d2f55',i,0,2);rect('#54483444',0,i,512,2)
  rect('#ffffec99',i+2,0,1)
 }
 if(steel)for(let i=0;i<3800;i++)rect(i%2?'#fffffff0':'#4b505628',r()*512,r()*512,r()*123,.6)
 if(kind==='hazard'){
  rect('#e7b538')
  c.transform(1,0,-.5,1,0,0)
  for(let x=0;x<820;x+=128)rect('#25282a',x,0,64)
 }
 const data=c.getImageData(0,0,size,size),b=height.createImageData(size,size),a=rough.createImageData(size,size)
 for(let i=0;i<data.data.length;i+=4){
  if(kind==='snow'){
   // Periodic wind ripples with a steep lee face and fine blue ice crystals.
   const x=(i/4%size)*Math.PI*2/size,y=Math.floor(i/4/size)*Math.PI*2/size
   const wave=y*7+x*2+1.8*Math.sin(x+y)+.47*Math.sin(4*x-2*y)
   const ridge=Math.pow(.5+.5*Math.cos(wave),4),grain=(r()-.5)*23
   const drift=20*ridge+grain+.23*(data.data[i+1]-230)
   data.data.set([205+drift,224+drift,239+drift*.7,255],i)
   for(let j=i;j<i+3;j++){b.data[j]=84+117*ridge+grain*2;a.data[j]=213+31*ridge-grain*2}
   a.data[i+3]=b.data[i+3]=255
   continue
  }
  const grain=(r()-.5)*(steel?16:road?95:50)
  const v=data.data[i+1],h=steel?128+grain:v+grain*.64
  const gloss=kind==='concrete'?158+grain*2:235-grain*.66-(255-v)*.14
  for(let j=i;j<i+3;j++){data.data[j]+=grain;b.data[j]=h;a.data[j]=gloss}
  b.data[i+3]=a.data[i+3]=255
 }
 c.putImageData(data,0,0);height.putImageData(b,0,0);rough.putImageData(a,0,0)
 const set={map:texture(c),roughnessMap:texture(rough,false),bumpMap:texture(height,false)}
 maps.set(kind,set)
 return set
}
const materials=new Map(),shared=new WeakSet()
export const sharedFinish=material=>shared.has(material)
export function finish(kind,repeatX=1,repeatY=1){
 const key=kind+':'+repeatX+':'+repeatY
 if(materials.has(key))return materials.get(key)
 const maps={...weather(kind)}
 if(repeatX!==1||repeatY!==1)for(const k of Object.keys(maps)){
  maps[k]=maps[k].clone();maps[k].repeat.set(repeatX,repeatY)
 }
 const metallic=kind==='steel'||kind==='rib'
 const m=new T.MeshStandardMaterial({...maps,metalness:metallic?.58:.035,roughness:metallic?.58:.99,bumpScale:kind==='snow'?.085:kind==='rib'?.12:metallic?.006:.043})
 shared.add(m);materials.set(key,m)
 return m
}

// One transparent atlas, in gameplay coordinates, for location-specific wear
// that must not repeat with the tiled PBR channels.
export function fieldWear(map){
 const c=surface(2560,1920),r=random(9241)
 function blot(x,y,w,h,color){
  c.save();c.translate(x,y);c.scale(w,h)
  const g=c.createRadialGradient(0,0,.14,0,0,1)
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00')
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
 }
 function line(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
 const snow=map.biome==='arctic'
 const night=map.theme.field==='concrete',sand=map.theme.field==='sand'
 trails(c,map)
 for(const [,x,y,w,d] of map.sites){
  for(const s of [22,w-26])line(x+s,y+22,4,d-44,night?'#5ff7ffbf':'#f7d168aa')
  for(let i=0;i<4;i++)for(const s of [26,w-126]){
   line(x+s,y+22+i*(d-44)/3,100,4,'#f0eac39d')
   if(i===3)continue
   for(let n=0;n<5;n++){
    c.save();c.translate(x+s+19*n,y+36+i*(d-44)/3);c.transform(1,0,-.48,1,0,0)
    line(0,0,9,23,'#e8a32688');c.restore()
   }
  }
  for(let i=0;i<28;i++){
   const u=x+r()*w,v=y+r()*d
   blot(u,v,r()*70+24,r()*70+24,i%2?'#26262346':'#50482550')
  }
 }
 for(const [x,y,w,h] of map.roads){
  const vertical=h>w,len=Math.max(w,h)
  c.save();c.translate(x+(vertical?w/2:0),y+(vertical?0:h/2));c.rotate(vertical?0:-Math.PI/2)
  if(snow)for(const s of [-1,1]){
   line(s*32-6,0,12,len,'#aacde2a3')
   for(let i=0;i<len;i+=12)line(s*32-5,i,10,6,'#415b788c')
  }
  if(sand)for(const s of [-1,1])line(s*32,0,18,len,'#ce924574')
  for(let i=0;i<len;i+=6)for(const s of [-1,1]){
   line(s*34,i,13,4,'#23201b52')
   line(s*34+3,i,7,6,'#24251d26')
  }
  c.restore()
 }
 for(let i=0;i<450;i++){
  const x=r()*2560,y=r()*1920
  if(snow){
   c.save();c.translate(x,y);c.rotate(-.21+r()*.09)
   const len=24+r()*105
   blot(0,6,len,11,'#548bb33d');blot(0,0,len,9,'#ffffffb8');c.restore()
   continue
  }
  blot(x,y,23+r()*96,23+r()*67,night?'#41748932':sand?'#d5914136':i%4?'#312e243c':'#b990522e')
  if(!sand&&i%2)continue
  c.strokeStyle='#231d1785';c.lineWidth=.75
  c.beginPath();c.moveTo(x,y)
  for(let j=1;j<9;j++)c.lineTo(x+j*(i%3?6:-6),y+j*4+r()*11)
  c.stroke()
 }
 for(const b of [...map.structures,...map.boxes]){
  const w=b.w||48,h=b.h||28
  blot(b.x,b.y,w*.93,h*1.01,'#13181ee0')
  if(b.s?.startsWith('tree')){
   blot(b.x,b.y,88,91,'#2a271c99')
   for(let i=0;i<45;i++)blot(b.x+(r()-.5)*102,b.y+(r()-.5)*110,12,13,'#191c2255')
  }
  for(let i=0;i<22;i++){
   const x=b.x+(r()-.5)*w*1.91,y=b.y+(r()-.5)*h*2.01
   line(x,y,1+r()*4,1+r()*2,i%2?'#201f1d6e':'#e4d29771')
  }
 }
 for(let i=0;i<8500;i++)line(r()*2560,r()*1920,r()*3,r()*2,snow?'#ffffff94':r()>.4?'#332e2977':'#dfd6bd88')
 return texture(c)
}
