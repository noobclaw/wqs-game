import {W,H,maps} from '../core/map.js'
import {sprite,random,path,ring,shade,label} from './paint.js'

const damDoors=maps.dam.sites.filter(s=>s.roof).map(s=>s.doors)
export const doors=[0,2].flatMap(i=>damDoors.flatMap(ds=>ds.slice(i,i+2))).map(([x,y])=>[x,y])
// Shared between the tactical atlas, HUD and the 3D ground wear texture.
export function trails(c,map){
 if(!map.trails?.length)return
 const snow=map.biome==='arctic',sand=map.biome==='desert'
 c.save();c.lineCap='round';c.lineJoin='round'
 for(const [width,...points] of map.trails){
  path(c,points,'#251b1244',width+12)
  path(c,points,snow?'#698ca7cc':sand?'#efb873aa':'#bb965daa',width)
  path(c,points,snow?'#a0bfde99':'#edce9577',width*.55)
  c.setLineDash([6,9]);path(c,points,'#352e252d',width*.44);c.setLineDash([])
 }
 c.restore()
}
export function crossings(c,map){
 const ice=map.biome==='arctic'
 const fill=(color,...rect)=>{c.fillStyle=color;c.fillRect(...rect)}
 for(const [x,y,len,vertical] of map.rails??[]){
  c.save();c.translate(x,y)
  if(vertical)c.rotate(Math.PI/2)
  fill('#73695d',0,-54,len,108)
  for(let i=0;i<len;i+=21){
   fill('#493527',i,-43,9,86)
   fill('#a07652',i,-43,3,86)
   for(const s of [-1,1])fill('#afa797',i,s*(45+i%8),6,4)
  }
  for(const s of [-25,25]){
   fill('#26262b',0,s-6,len,13)
   fill('#d2d7cb',0,s-4,len,6)
  }
  c.restore()
 }
 for(const [x,y,w,h] of map.water??[]){
  const sheen=c.createLinearGradient(x,y,x+w,y+h)
  sheen.addColorStop(0,ice?'#1a5166':'#072635')
  sheen.addColorStop(.5,ice?'#4b9aad':'#126069')
  sheen.addColorStop(1,ice?'#164255':'#092638')
  fill(sheen,x,y,w,h)
  for(let i=0;i<w*h/1300;i++)fill(i%4?'#89ebff38':'#cffcff66',x+14+(i*179)%(w-68),y+14+(i*137)%(h-28),12+i%37,2)
  c.save();c.lineWidth=12;c.strokeStyle=ice?'#c6e8f2':'#97a3a0';c.strokeRect(x,y,w,h)
  c.lineWidth=7;c.strokeStyle='#252c2d';c.strokeRect(x,y,w,h)
  c.setLineDash([18,14]);c.strokeStyle='#ffb524';c.strokeRect(x,y,w,h);c.restore()
 }
 for(const [x,y,w,h] of map.bridges??[]){
  c.save();c.translate(x+w/2,y+h/2)
  if(w<h)c.rotate(Math.PI/2)
  const a=Math.max(w,h),b=Math.min(w,h)
  fill('#91a3ab',-a/2-6,-b/2,a+12,b)
  for(let j=-a/2;j<=a/2;j+=24)fill('#425866',j,-b/2,4,b)
  for(const side of [-b/2,b/2-9]){
   fill('#172534',-a/2,side,a,9)
   for(let j=-a/2;j<a/2;j+=28)fill('#ffcc42',j,side,14,9)
  }
  c.restore()
 }
}
export function roofSymbols(c,map){
 for(const {x,y,w,landmark} of map.buildings){
  if(!landmark)continue
  const u=x+w-54,v=y+54
  ring(c,u,v,39,'#192638dc')
  if(landmark==='radome'||landmark==='dish'){
   ring(c,u,v,29,'#c6edf3',6)
   ring(c,u,v,10,'#8be4e9')
   path(c,[[u,v],[u+24,v-24]],'#e2f9ff',6)
  }else{
   const color=landmark==='glass'?'#88efff':'#ffce69'
   for(const k of [-1,1])path(c,[[u-22,v+k*22],[u+22,v-k*22]],color,7)
   c.strokeStyle=color;c.lineWidth=6;c.strokeRect(u-22,v-22,44,44)
  }
 }
}
const cache=new Map()
export function floor(map){
 if(cache.has(map.id))return cache.get(map.id)
 const {sites,roads,exits,doors,theme,id:sector,biome}=map
 const snow=biome==='arctic'
 const surface=document.createElement('canvas')
 surface.width=W;surface.height=H
 const c=surface.getContext('2d'),rng=random(641)
 function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function slope(x,y,w,h,colors){
  const g=c.createLinearGradient(x,y,x+w,y+h)
  colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col))
  return g
 }
 function shadow(n){
  c.shadowColor=n?'#10223995':'transparent'
  c.shadowBlur=n*.69;c.shadowOffsetX=n*.82;c.shadowOffsetY=n
 }
 // Continuous multiscale pigment and stone aggregate, generated once per session.
 function texture(x,y,w,h,base,grain){
  rect(x,y,w,h,base)
  const layer=document.createElement('canvas')
  for(const size of [94,32,9,2,1]){
   layer.width=Math.ceil(w/size);layer.height=Math.ceil(h/size)
   const l=layer.getContext('2d'),d=l.createImageData(layer.width,layer.height)
   for(let i=0;i<d.data.length;i+=4){
    const v=rng()*255
    d.data[i]=v;d.data[i+1]=v;d.data[i+2]=v*.87;d.data[i+3]=255
   }
   l.putImageData(d,0,0);c.globalAlpha=grain*(size===1?1.35:1)
   c.globalCompositeOperation='overlay';c.drawImage(layer,x,y,w,h)
  }
  c.globalCompositeOperation='source-over';c.globalAlpha=1
 }
 texture(0,0,W,H,theme.terrain,snow?.095:.22)
 for(let i=0;i<1700;i++){
  shade(c,rng()*W,rng()*H,20+rng()*126,snow?(i%3?'#6198bc29':'#ffffff80'):biome==='temperate'?(i%3?'#53662e58':'#d7ae7063'):(i%3?'#09182630':'#fff7d529'))
 }
 for(let i=0;i<48000;i++){
  const x=rng()*W,y=rng()*H
  if(snow)rect(x,y,2,1,i%3?'#ffffff80':'#628ba957')
  else if(i%5||biome!=='temperate')rect(x,y,rng()*3,1+rng()*2,i%3?'#43382152':'#ffefab76')
  else for(let j=-1;j<=1;j++)path(c,[[x,y],[x+j*4,y-2-rng()*6]],j?'#cdc26980':'#2c3e23aa',1.4)
 }
 trails(c,map)
 const pavement=new Path2D()
 for(const [x,y,w,h] of roads)pavement.rect(x,y,w,h)
 c.save();c.clip(pavement);texture(0,0,W,H,'#4d5559',.14);c.restore()
 for(const [x,y,w,h] of roads){
  c.save();c.translate(x,y)
  const vertical=h>w,length=Math.max(w,h),breadth=Math.min(w,h)
  if(vertical){c.translate(w,0);c.rotate(Math.PI/2)}
  for(const side of [0,breadth-8]){
   rect(0,side,length,8,slope(0,side,0,8,['#eedcaa','#a89776','#484b47']))
   for(let j=0;j<length;j+=42)rect(j,side,1,8,'#453e2e')
   rect(0,side?side-8:side+13,length,3,'#f7c242')
  }
  for(let i=0;i<length;i+=82)rect(i,breadth/2,39,3,'#fff4d6')
  for(let j=0;j<10;j++){
   const k=breadth/2+(j<5?-1:1)*(16+rng()*17)
   c.beginPath();c.moveTo(0,k);c.bezierCurveTo(540,k-20,1160,k+24,length,k)
   c.strokeStyle='#151f2c22';c.lineWidth=3;c.stroke()
  }
  for(let j=115;j<length;j+=440){
   ring(c,j,34,16,'#202933',0);ring(c,j,34,13,'#778080',2)
   for(let k=-2;k<=2;k++)rect(j-9,33+k*4,18,2,'#5f6463')
  }
  c.restore()
 }
 for(const {id,x,y,w,h,stencil} of sites){
  c.save()
  c.beginPath();c.rect(x,y,w,h);c.clip()
  texture(x,y,w,h,biome==='night'?'#506378':snow?'#879dac':biome==='port'?'#808d96':id===map.bossSite?'#8b9089':'#b8ae96',.114)
  for(let j=y;j<y+h;j+=115)for(let i=x;i<x+w;i+=157){
   rect(i,j,157,115,rng()<.5?'#fff5ca09':'#433e380b')
   for(const [d,col] of [[0,'#44413898'],[1.6,'#fbefcb96']]){
    rect(i+d,j,1,115,col);rect(i,j+d,157,1,col)
   }
   for(let n=0;n<4;n++)ring(c,i+6+n%2*145,j+6+Math.floor(n/2)*103,1.1,'#38383277',0)
  }
  c.strokeStyle='#f9c355';c.lineWidth=4;c.strokeRect(x+17,y+17,w-34,h-34)
  c.globalAlpha=.68
  for(let k=0;k<4;k++)rect(x+42+k*101,y+39,4,92,'#ffffec')
  label(c,stencil,x+w/2,y+h-84,39,'#fff9e3','center','monospace',900)
  c.restore()
 }
 crossings(c,map)
 for(const [x,y,rotation] of doors){
  c.save();c.translate(x,y)
  c.rotate(rotation)
  rect(-64,-9,128,18,'#303337')
  for(let i=-56;i<58;i+=16)path(c,[[i-4,9],[i+4,-9]],'#ffc338',8)
  c.restore()
 }
 for(const z of exits){
  ring(c,z.x,z.y,124,'#777a70',0);ring(c,z.x,z.y,112,'#ede5c8',5)
  label(c,z.id==='A'?'H':z.id,z.x,z.y,104,'#edefdd')
  if(z.id==='C')for(let i=-3;i<=3;i++)sprite(c,'pipe',z.x,z.y+i*17,144,13)
 }
 for(let i=0;i<19000;i++)rect(rng()*W,rng()*H,1+rng()*4,1+rng()*2,'#47392329')
 c.globalAlpha=.49
 if(sector==='dam')for(const [x,y] of [[864,1580],[1730,760],[2090,1080],[1430,260],[1320,1470],[412,1682]])sprite(c,'oilSpill_large',x,y,88,82)
 for(let i=0;i<320;i++)sprite(c,['stones','rubble','paper','treeGreen_twigs'][i%(sector==='dam'?4:3)],rng()*W,rng()*H,8+rng()*24,16,rng()*7)
 for(const b of map.blocks)if(b.s.startsWith('tank')){
  sprite(c,'oilSpill_large',b.x+32,b.y+42,86)
  for(let n=0;n<4;n++)sprite(c,'tracksDouble',b.x,b.y-180+48*n,92,50)
 }
 if(sector==='dam')for(const x of [254,512])for(let n=0;n<8;n++)sprite(c,'tracksDouble',x,1368+54*n,83,55)
 c.globalAlpha=1
 // Cast the parapet shadows before drawing the connected wall caps.
 const walls=map.structures.filter(b=>b.s==='wall')
 shadow(17)
 for(const {x,y,w,h} of walls)rect(x-w/2,y-h/2,w,h,'#384353')
 shadow(0)
 for(const b of walls){
  const {x,y,w,h}=b,a=x-w/2,k=y-h/2
  rect(a,k+1,w,h+5,slope(a,k+h-9,0,14,['#222e3b','#58616a','#323f4b']))
  rect(a,k-10,w,h,slope(a,k-10,w*.26,h,['#eee5cd','#bdbbad','#9fa29c']))
  rect(a,k-10,w,2,'#fff3cf');rect(a,k-10,2,h,'#f9ecd3')
  rect(a+w-2,k-10,2,h,'#646c69');rect(a,k+h-12,w,2,'#687076')
  for(const i of [5,w-6])ring(c,a+i,k-4,1.2,'#404c51',0)
  if(w===64&&rng()<.24){
   shadow(4);rect(x-19,y-21,38,22,'#525e63');shadow(0)
   rect(x-18,y-21,36,19,'#e2dcc4')
   for(let j=0;j<7;j++)rect(x-15+j*3,y-19,2,14,'#5b6566')
   ring(c,x+10,y-12,6,'#435059',0);ring(c,x+10,y-12,3,'#939e99',2)
  }
 }
 function crown(x,y,size){
  shadow(size*.22);ring(c,x,y,size*.36,'#254122',0);shadow(0)
  for(let j=0;j<19;j++){
   const a=j*2.4,d=Math.sqrt(1-j/19)*size*.36
   const X=x+d*Math.cos(a),Y=y+d*Math.sin(a),r=size*(.095+rng()*.1)
   ring(c,X,Y,r,slope(X-r,Y-r,2*r,2*r,['#afbb51','#557532','#183d2b']),0)
   for(let k=0;k<22;k++){
    const angle=rng()*6.28,l=Math.sqrt(rng())*r
    const u=Math.cos(angle)*l,v=Math.sin(angle)*l
    c.beginPath();c.ellipse(X+u,Y+v,r*.25,r*.11,angle,0,6.29)
    c.fillStyle=u+v<0?'#c7d36093':'#13352675';c.fill()
   }
  }
 }
 for(const [s,x,y,w] of map.decor)if(s==='chair')sprite(c,s,x,y,w);else crown(x,y,w*.8)
 for(const {s,x,y,w,h} of map.structures){
  if(s==='wall')continue
  if(s.startsWith('tree')){crown(x,y,144);continue}
  if(s==='pineSnow'){
   shadow(9);ring(c,x,y,46,'#264959',0);shadow(0)
   for(let i=0;i<12;i++){
    const a=i*2.4,d=32-i*2.6
    ring(c,x+d*Math.cos(a),y+d*Math.sin(a),17,i%3?'#daefff':'#64919e',0)
   }
   ring(c,x,y,12,'white',0);continue
  }
  if(s==='rockRidge'||s==='trenchSandbag'){
   const a=Math.max(w,h),b=Math.min(w,h)
   c.save();c.translate(x,y)
   if(h>w)c.rotate(Math.PI/2)
   const stone=snow?['#325874','#5c92b6','#a7d0eb','#efffff']:['#612a1d','#833d24','#bb6536','#f0a365']
   shadow(10);rect(-a/2,-b/2,a,b,stone[0]);shadow(0)
   if(s==='rockRidge'){
    for(let i=0;i<3;i++){
     const side=b*(.49-i*.12),rim=[]
     for(const k of [-1,1])for(let j=0;j<=8;j++)rim.push([k*(j-4)*a*.125,k*side*(.65+rng()*.35)-i*8])
     path(c,rim,stone[i+1],1,true)
    }
   }else for(let j=-a/2;j<a/2-16;j+=32){
    rect(j+1,-b/2,30,b-4,'#81919b');rect(j+1,-b/2,30,b*.55,'#e5f6ff')
   }
   c.restore();continue
  }
  if(s==='throne'){
   rect(x-w/2,y-h/2,w,h,'#e9ae43');rect(x-w/2+7,y-h/2+4,w-14,h-4,'#672730')
   ring(c,x,y,7,'#ffca63');continue
  }
  if(s==='siloCap'){
   ring(c,x,y,w*.5,'#425264',0);ring(c,x,y,w*.41,'#a6b4bf',0)
   ring(c,x,y,w*.45,'#ff9933',7);rect(x-3,y-w*.4,6,w*.8,'#263443');continue
  }
  const tank=s.startsWith('tank')
  shadow(tank?13:6)
  if(s.startsWith('sandbag'))sprite(c,'cover_sandbags',x,y,61,68)
  else if(s==='box'||s==='crateWood')sprite(c,'cover_timber',x,y,63)
  else if(s==='barricadeMetal')sprite(c,'cover_hedgehog',x,y,68)
  else if(s==='barricadeWood')sprite(c,'cover_barrier',x,y,66,65,w<h?Math.PI/2:0)
  else if(s.startsWith('barrel'))sprite(c,'cover_drum',x,y,49)
  else if(s==='tank_arctic'){sprite(c,'tank_dark',x,y,w,h);rect(x-w*.42,y-h*.48,w*.84,h*.96,'#d9efffb0')}
  else if(tank||s==='desk'||s==='couch')sprite(c,s,x,y,w,h)
  else{
   const color=s.includes('Red')?'#b64f35':s.includes('Blue')?'#326891':s.includes('Ochre')?'#c18d32':
    ({iceBarrier:'#edfaff',rockDesert:'#b47444',cryoPod:'#55f2ff',serverRack:'#192b37',solarPanel:'#254273',labConsole:'#254758',fuelTank:'#d3c9a7'})[s]||'#879398'
   c.save();c.translate(x,y)
   if(h>w)c.rotate(Math.PI/2)
   const a=Math.max(w,h),b=Math.min(w,h)
   rect(-a/2,-b/2,a,b,color)
   shadow(0)
   rect(-a/2,-b/2,a,4,'#ffffff80')
   rect(-a/2,b/2-4,a,4,'#0008')
   if(s==='iceBarrier')for(let i=8;i<a-4;i+=16)rect(i-a/2,-b/2,7,b,'#ef7626')
   else if(s!=='blastWall')for(let i=8;i<a-4;i+=12)rect(i-a/2,6-b/2,3,b-12,biome==='night'?'#6efaff99':'#242e3a55')
   c.restore()
  }
  shadow(0)
  if(tank){
   sprite(c,'cover_turret',x,y,115,126,Math.PI)
   if(sector==='canyon')shade(c,x,y,83,'#221215ee')
   else shade(c,x-28,y-27,32,'#fff2c277')
  }
 }
 if(cache.size>=2)cache.delete(cache.keys().next().value)
 cache.set(map.id,surface);return surface
}
