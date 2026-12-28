import {W,H,STONE,width,origin,shapes} from './sandEngine.js'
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
// Repeating four-cell tiles keep the same marks visible on small grains.
export function mark(c,x,y){
 x&=15;y&=15
 switch(c){
  case 1:return (x+y)%9<2
  case 2:return (x-8)**2+(y-8)**2<=9
  case 3:return y%8<2
  case 4:return Math.abs(x-8)+Math.abs(y-8)===5||Math.abs(x-8)+Math.abs(y-8)===6
  case 5:return (Math.abs(x-8)<2&&Math.abs(y-8)<6)||(Math.abs(y-8)<2&&Math.abs(x-8)<6)
 }
}
function crystal(ctx,x,y,r,color,pulse){
 x*=4;y*=4;r*=4
 ctx.save();ctx.translate(x,y)
 ctx.beginPath();ctx.moveTo(0,-r);ctx.lineTo(r,0);ctx.lineTo(0,r);ctx.lineTo(-r,0);ctx.closePath()
 ctx.shadowBlur=pulse*19;ctx.shadowColor=color
 const facet=ctx.createLinearGradient(-r,-r,r,r)
 facet.addColorStop(0,'#fff');facet.addColorStop(.46,color+'d8');facet.addColorStop(1,color+'55')
 ctx.fillStyle=facet;ctx.fill();ctx.lineWidth=3;ctx.strokeStyle=color;ctx.stroke();ctx.shadowBlur=0
 ctx.strokeStyle='#fff9';ctx.lineWidth=1.4;ctx.scale(.86,.86);ctx.stroke()
 ctx.beginPath();ctx.moveTo(0,-r);ctx.lineTo(r*.38,0);ctx.lineTo(0,r);ctx.lineTo(-r*.38,0);ctx.closePath()
 ctx.moveTo(-r,0);ctx.lineTo(r,0);ctx.fillStyle='rgba(255,255,255,'+(.26+pulse*.22)+')';ctx.fill();ctx.stroke()
 ctx.restore()
}
export function painter(canvas,p,patterns=false,reduced=false){
 const ctx=canvas.getContext('2d'),image=ctx.createImageData(W*4,H*4)
 const pixels=new Uint32Array(image.data.buffer),lut=minerals(p)
 canvas.style.backgroundColor=p[2]
 canvas.style.backgroundBlendMode='multiply'
 if(p===palettes[0])canvas.style.backgroundBlendMode='normal'
 function grain(i,c,tone,grid,ms,offset=0){
  const X=4*(i%W),Y=4*Math.floor(i/W),at=X+4*W*Y+offset
  const mineral=c>STONE?c-STONE:c,k=mineral*1024+tone*4
  let light=0
  if(ms!==undefined&&c<STONE&&tone%7===0){
   const phase=(ms+X*9+Y*4+tone*113)%4900
   if(phase<560)light=Math.sin(Math.PI*phase/560)**2
  }
  for(let y=0;y<4;y++)for(let j=0;j<4;j++){
   let v=lut[k+((tone+y*7+j*3+y*j)&3)]
   if(c===STONE){
    if(y===0&&grid[i-W]!==STONE)v=0xffcadae4
    if(y>=2&&grid[i+W]!==STONE)v=0xff384333
   }
   if(c>STONE&&y!==3)v=(X+Y)%32<12?0xffedd492:0xffffe2aa
   if(light&&y<2&&j===1){
    const a=light*(y ? .39 : .93)
    const tint=(v,target)=>Math.round((v&255)*(1-a)+target*a)
    v=0xff000000|tint(v,255)|(tint(v>>8,248)<<8)|(tint(v>>16,194)<<16)
   }
   if(patterns&&mark(mineral,X+j,Y+y))v=0xff2b2014
   pixels[at+y*W*4+j]=v
  }
 }
 return (g,piece,x,ms=performance.now())=>{
  pixels.fill(0)
  const shimmer=!reduced&&g.phase==='idle'?ms:undefined
  for(let i=0;i<W*H;i++){
   const c=g.grid[i]
   if(c)grain(i,c,c===STONE?i*17%256:g.tone[i],g.grid,shimmer)
  }
  // Texture is anchored to the piece so grains travel with the pointer.
  const left=piece?origin(piece,x)*4:0
  if(piece)for(const [dx,dy] of shapes[piece[0]]){
   for(let j=0;j<8;j++)for(let k=0;k<8;k++){
    const u=8*dx+k,v=8*dy+j
    grain(v*W+u,+piece[1],(u*73+v*157+u*v*31)&255,null,undefined,left+8*4*W)
   }
  }
  ctx.putImageData(image,0,0)
  ctx.save()
  for(const [x,y,r,c] of g.level?.prisms??[]){
   const pulse=reduced?0:.52+.46*Math.sin(ms*.0024+x*.11)
   crystal(ctx,x,y,r,p[c+2],pulse)
  }
  for(const [x,y,w,h,c] of g.level?.ice??[]){
   if(g.grid[y*W+x]<=STONE)continue
   ctx.save();ctx.translate(4*x,4*y)
   ctx.strokeStyle='#3599c5';ctx.lineWidth=2;ctx.strokeRect(0,0,4*w,4*h)
   ctx.strokeStyle='#ffffffde';ctx.lineWidth=1.6;ctx.beginPath()
   for(let j=0;j<4*w;j+=31){
    ctx.moveTo(j,0);ctx.lineTo(j+13,4*h);ctx.lineTo(j+27,2);ctx.lineTo(j+31,0)
    ctx.moveTo(j+6,9);ctx.lineTo(j+21,7)
   }
   ctx.stroke();ctx.fillStyle=p[2+c];ctx.fillRect(0,4*h-4,4*w,3);ctx.restore()
  }
  ctx.fillStyle='#1520265a'
  for(let y=130;y<560;y+=69)for(const a of [3,377])ctx.fillRect(a,y,4,12)
  ctx.strokeStyle='rgba(201,104,75,.45)';ctx.setLineDash([7,7]);ctx.lineWidth=1.5
  ctx.beginPath();ctx.moveTo(0,64)
  if(piece){ctx.lineTo(left,64);ctx.moveTo(left+width(piece)*4,64)}
  ctx.lineTo(384,64);ctx.stroke()
  if(piece){
   ctx.save()
   const blocks=shapes[piece[0]],w=width(piece)*4,color=p[+piece[1]+2]
   const bottom=blocks.some(([,y])=>y)?72:40
   const glow=reduced ? .65 : .62+.32*Math.sin(ms*.004)
   ctx.fillStyle=color+'1c';ctx.fillRect(left,bottom,w,576-bottom)
   ctx.strokeStyle=color+'98';ctx.strokeRect(left,bottom,w,574-bottom)
   ctx.setLineDash([])
   ctx.shadowColor=color;ctx.shadowBlur=11;ctx.shadowOffsetY=5
   ctx.lineWidth=3;ctx.strokeStyle=color
   for(const [dx,dy] of blocks)ctx.strokeRect(left+32*dx+1.5,9.5+32*dy,29,29)
   ctx.shadowBlur=ctx.shadowOffsetY=0;ctx.lineWidth=1.5
   for(const [dx,dy] of blocks){
    const u=left+32*dx,v=8+32*dy
    ctx.strokeStyle='#fffa';ctx.beginPath();ctx.moveTo(u+1,v+29);ctx.lineTo(u+1,v+1);ctx.lineTo(u+30,v+1);ctx.stroke()
    ctx.strokeStyle='#21170761';ctx.beginPath();ctx.moveTo(u+31,v+2);ctx.lineTo(u+31,v+31);ctx.lineTo(u+1,v+31);ctx.stroke()
   }
   ctx.translate(left+w/2,bottom+10+glow*4)
   ctx.lineWidth=3;ctx.lineCap='round';ctx.lineJoin='round'
   ctx.globalAlpha=glow;ctx.strokeStyle=color;ctx.shadowColor='#fff7c4';ctx.shadowBlur=6
   ctx.beginPath();ctx.moveTo(-8,0);ctx.lineTo(0,6);ctx.lineTo(8,0);ctx.stroke()
   ctx.restore()
  }
  if(g.wave){
   const {frame,groups}=g.wave,edge=Math.max(0,frame-13)*8
   const glint=ctx.createLinearGradient(edge*4-12,0,edge*4+200,0)
   glint.addColorStop(0,'#ffac37');glint.addColorStop(.23,'#ffffed');glint.addColorStop(1,'#ffcd62b0')
   ctx.fillStyle=glint
   for(const group of groups)for(const i of group)
    if(i%W>=edge)ctx.fillRect(i%W*4,Math.floor(i/W)*4,4,4)
  }
  ctx.restore()
 }
}

// Independent overlay. Effects consume immutable event coordinates and do
// not sample the simulation RNG or require a live grid after a clear.
export function effects(canvas,reduced){
 const c=canvas.getContext('2d')
 let particles=[],rings=[],hold=0,shake=0,sky=0,dirty=false,vortex=null
 function emit(e){
  if(reduced)return
  const ice=e.type==='ice',swirl=e.type==='vortex',spark=e.type==='spark'
  if(e.type==='bridge'){
   if(e.combo>=2)hold=44
   for(const cells of e.groups){
    const row=cells.reduce((sum,i)=>sum+Math.floor(i/W),0)/cells.length
    rings.push({y:row*4+2,age:0,tier:Math.min(4,e.combo)})
   }
  }
  if(swirl)vortex={x:e.x*4,y:e.y*4,time:0}
  if(e.combo>=3){
   sky=1.6
   canvas.closest('#game').classList.add('aurora')
  }
  if(!spark)shake=e.type==='leveler'?9:5
  for(const cells of e.groups??[e.cells]){
   const stride=Math.max(1,Math.floor(cells.length/(spark?9:130)))
   for(let i=0;i<cells.length;i+=stride){
    const cell=cells[i],x=cell%W*4,y=Math.floor(cell/W)*4
    const cx=swirl?e.x*4:x,cy=swirl?e.y*4:y
    const a=swirl?Math.atan2(y-cy,x-cx):0
    particles.push({x,y,a,ice,swirl,spark,cx,cy,
     r:swirl?Math.hypot(y-cy,x-cx)+25:0,life:0,total:(spark ? .22 : .52)+Math.random()*.46,
     size:1+Math.random()*(ice?7:3),vx:Math.random()*96-48,vy:50+Math.random()*102})
   }
  }
  if(particles.length>600)particles=particles.slice(-600)
 }
 // Only the presentation clock pauses. The engine still receives whole,
 // ordered fixed steps and the remainder of the frame that ends the hold.
 function step(ms){
  const freeze=Math.min(hold,ms)
  hold-=freeze
  return ms-freeze
 }
 function render(dt){
  if(!dirty&&!particles.length&&!sky&&!vortex&&!rings.length)return
  if(hold)dt=0
  c.clearRect(0,0,384,576)
  shake=Math.max(0,shake-dt*21)
  canvas.parentNode.style.transform=shake?'translateX('+Math.sin(shake*4)*shake*.55+'px)':''
  if(sky>0){
   sky=Math.max(0,sky-dt)
   if(!sky)canvas.closest('#game').classList.remove('aurora')
   c.globalAlpha=Math.min(1,sky*2)
   for(let j=0;j<3;j++){
    const g=c.createLinearGradient(0,0,0,560)
    g.addColorStop(0,['#43ffd9aa','#6e7ff99a','#ffc37680'][j])
    g.addColorStop(1,'#23faf500')
    c.fillStyle=g;c.beginPath();c.moveTo(0,0)
    for(let x=0;x<=390;x+=5)c.lineTo(x,280+j*65+Math.sin(x*.021+sky*4+j)*98)
    c.lineTo(390,0);c.fill()
   }
   for(let i=0;i<180;i++){
    c.fillStyle=['#fff7c0','#fff','#9fffe9'][i%3]
    c.fillRect(i*89%384,576-((i*123+sky*(175+i%5*55))%576),1.8,i%9+2)
   }
  }
  rings=rings.filter(ring=>{
   ring.age+=dt
   const u=ring.age/.48
   if(u>=1)return false
   const radius=12+232*(1-(1-u)**2)
   c.save()
   c.globalAlpha=(1-u)**.8
   c.beginPath();c.ellipse(192,ring.y,radius,radius*(.16+.028*ring.tier),0,0,2*Math.PI)
   c.shadowColor='#ffae29';c.shadowBlur=14
   c.strokeStyle='#ffb735ac';c.lineWidth=(5+2*ring.tier)*(1-u);c.stroke()
   c.strokeStyle='#fff8c8';c.lineWidth=1.6+ring.tier*.45;c.stroke()
   c.restore()
   return true
  })
  if(vortex){
   vortex.time+=dt
   const u=Math.min(1,vortex.time/1.05)
   c.save();c.translate(vortex.x,vortex.y);c.rotate(u*7)
   c.globalAlpha=1-u*u
   const halo=c.createRadialGradient(0,0,7,0,0,58)
   halo.addColorStop(0,'#161133');halo.addColorStop(.31,'#6746af');halo.addColorStop(.65,'#ac96efbc');halo.addColorStop(1,'#c8c3fa00')
   c.fillStyle=halo;c.fillRect(-58,-58,116,116)
   for(let j=0;j<3;j++){
    c.rotate(2*Math.PI/3);c.beginPath();c.moveTo(0,-12)
    c.bezierCurveTo(45,-8,26,42,-22,39)
    c.bezierCurveTo(17,32,29,-1,0,-12)
    c.fillStyle='#e9e3ffdc';c.fill()
   }
   c.restore()
   if(u===1)vortex=null
  }
  for(const b of particles){
   b.life+=dt
   const u=b.life/b.total,a=b.a+u*6,r=b.r*(1-u)
   const x=b.swirl?b.cx+Math.cos(a)*r:b.x+b.vx*b.life
   const y=b.swirl?b.cy+Math.sin(a)*r:b.y-b.vy*b.life+(b.ice?145:16)*b.life*b.life
   c.globalAlpha=Math.max(0,1-u*u)
   c.fillStyle=b.ice?'#44bfff':b.swirl?'#724ab4':b.spark?'#fff':['#f8a62c','#ffdf68','#fff8d2'][Math.round(b.size)%3]
   const z=b.size
   if(b.ice){
    c.beginPath();c.moveTo(x-z,y+z);c.lineTo(x+z,y);c.lineTo(x,y-1.8*z);c.fill()
    c.strokeStyle='#edffff';c.stroke()
   }else{
    c.fillRect(x-z,y-1,2*z,2);c.fillRect(x-1,y-z*1.5,2,3*z)
   }
  }
  c.globalAlpha=1
  particles=particles.filter(b=>b.life<b.total)
  dirty=particles.length||sky||shake||vortex||rings.length
 }
 return {emit,render,step}
}
