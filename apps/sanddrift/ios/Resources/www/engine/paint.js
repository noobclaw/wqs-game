import {W,H,STONE,width,origin} from './sandEngine.js'
export const palettes=[
 ['Coastal Travertine','#152026','#efe9dd','#d96b43','#4c9a78','#3a75a8','#dfa636','#965b84'],
 ['Kyoto Matcha','#1a221d','#f2efe6','#6b9462','#d67449','#456280','#d9ae42','#8f5666'],
 ['Aegean Glass','#102732','#e4f2ef','#188e9d','#d97563','#4170b2','#cfaa52','#8268a5'],
 ['Sakura Dusk','#2e202e','#f8e6de','#c96481','#81a589','#8655a0','#db974a','#466f95'],
 ['Obsidian Gold','#121316','#363639','#e9b949','#72c7b5','#e8784f','#7f9ee5','#d2a6d9']
]
function minerals(p){
 const map=new Uint32Array(7*256*4)
 for(let c=1;c<=STONE;c++){
  const hex=parseInt((c===STONE?'#707573':p[2+c]).slice(1),16)
  for(let i=0;i<1024;i++){
   const l=.92+.16*(i>>2)/255+[.08,0,-.08,0][i&3]
   const channel=k=>Math.min(255,((hex>>k)&255)*l)|0
   map[c*1024+i]=0xff000000|(channel(16))|(channel(8)<<8)|(channel(0)<<16)
  }
 }
 return map
}
export function painter(canvas,p){
 const ctx=canvas.getContext('2d'),image=ctx.createImageData(W*4,H*4)
 const pixels=new Uint32Array(image.data.buffer),lut=minerals(p)
 canvas.style.backgroundColor=p[2]
 canvas.style.backgroundBlendMode='multiply'
 if(p===palettes[0])canvas.style.backgroundBlendMode='normal'
 return (g,piece,x)=>{
  pixels.fill(0)
  for(let i=0;i<W*H;i++){
   const c=g.grid[i]
   if(!c)continue
   const at=4*(i%W)+16*W*Math.floor(i/W),k=c*1024+g.tone[i]*4
   for(let y=0;y<4;y++)for(let j=0;j<4;j++)
    pixels[at+y*W*4+j]=lut[k+((g.tone[i]+y*7+j*3+y*j)&3)]
  }
  ctx.putImageData(image,0,0)
  ctx.save()
  ctx.fillStyle='#1520265a'
  for(let y=130;y<560;y+=69)for(const a of [3,377])ctx.fillRect(a,y,4,12)
  ctx.strokeStyle='rgba(201,104,75,.45)';ctx.setLineDash([7,7]);ctx.lineWidth=1.5
  ctx.beginPath();ctx.moveTo(0,64);ctx.lineTo(384,64);ctx.stroke()
  if(piece){
   const a=origin(piece,x)*4,w=width(piece)*4
   ctx.fillStyle=p[+piece[1]+2]+'2b';ctx.fillRect(a,0,w,576)
   ctx.strokeStyle=p[+piece[1]+2];ctx.strokeRect(a,1,w,572)
  }
  if(g.wave){
   const {frame,groups}=g.wave,edge=Math.max(0,frame-13)*8
   ctx.fillStyle=frame<14?(frame%6<3?'#fff7cb':'#ffd483'):'#ffdc77'
   for(const group of groups)for(let j=0;j<group.length;j++){
    const i=group[j],x=i%W,y=Math.floor(i/W)*4
    if(x>=edge)ctx.fillRect(x*4,y,4,4)
   }
   ctx.globalCompositeOperation='lighter'
   ctx.shadowBlur=9;ctx.shadowColor='#ffb143';ctx.fillStyle='#fff3b7'
   for(const group of groups)for(let j=0;j<160;j++){
    const i=group[(j*43+frame)%group.length],x=i%W
    if(frame<=13||Math.abs(x-edge)<15)ctx.fillRect(x*4+Math.sin(j)*8,Math.floor(i/W)*4-(frame*j%39),2+j%3,3)
   }
  }
  ctx.restore()
 }
}
