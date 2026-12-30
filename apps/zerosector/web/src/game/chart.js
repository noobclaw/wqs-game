import {names,translate} from '../core/i18n.js'
import {lime,mint,red,path,ring,label,random,shade} from './paint.js'
export {lime,mint,red,path,ring,label,random}
import {floor,roofSymbols} from './terrain.js'
import {images} from './assets.js'
const mix=(a,b,t)=>a+(b-a)*t*t*(3-2*t)
function terrain(c,w,h){
 const rng=random(481)
 const field=Float32Array.from({length:65536},()=>rng())
 function noise(x,y,s){
  x=x/s;y=y/s
  const i=Math.floor(x),j=Math.floor(y),k=(i+j*256)&65535
  return mix(mix(field[k],field[(k+1)&65535],x-i),mix(field[(k+256)&65535],field[(k+257)&65535],x-i),y-j)
 }
 const img=c.createImageData(w,h),prev=new Float32Array(w)
 for(let y=0;y<h;y++){
  let left=0
  for(let x=0;x<w;x++){
   let z=0
   for(let s=240;s>=3;s/=2)z+=noise(x,y,s)*s**.82
   const slope=(z-prev[x])+(z-left)
   const contour=Math.floor(z/5)!==Math.floor(left/5)||Math.floor(z/5)!==Math.floor(prev[x]/5)
   const k=(y*w+x)*4,v=slope*14+(contour?37:0)+rng()*17+z*.45
   img.data[k]=v*.78;img.data[k+1]=v*.92+12;img.data[k+2]=v*.63+13;img.data[k+3]=255
   prev[x]=left=z
  }
 }
 c.putImageData(img,0,0)
}
// All sectors use the same immutable survey relief under their own atlas.
let relief
function atlas(map){
 const canvas=document.createElement('canvas')
 canvas.width=1680;canvas.height=1200
 const c=canvas.getContext('2d')
 if(!relief){
  relief=document.createElement('canvas')
  relief.width=1680;relief.height=1200
  terrain(relief.getContext('2d'),1680,1200)
 }
 c.drawImage(relief,0,0)
 c.translate(840,600);c.scale(.4,.4);c.translate(-1280,-960)
 const {biome,sites,roads}=map
 c.fillStyle={temperate:'#0000',port:'#16334799',desert:'#c8722c9c',night:'#03142bc9',arctic:'#287eb5ae'}[biome]
 c.fillRect(-840,-600,4240,3120)
 if(biome==='temperate'){
  const river=[[-850,1580],[-250,940],[-170,490],[10,120],[410,-130],[1810,-235],[2300,-630]]
  for(const [w,color] of [[254,'#5a797c'],[243,'#182f35'],[205,'#0c2027']])path(c,river,color,w)
 }else if(biome==='port'){
  c.fillStyle='#0a2d43';c.fillRect(-840,-600,4240,600);c.fillRect(2560,0,840,2600)
  for(let i=0;i<180;i++){
   const x=i%2?i*23-800:2590+i*53%760,y=i%2?-i*31%580:i*41%2400
   path(c,[[x,y],[x+92,y]],'#97eaff41',4)
  }
 }else if(biome==='desert'){
  for(let j=0;j<24;j++)path(c,Array.from({length:70},(_,i)=>[i*64-840,120*j-530+80*Math.sin(i*.38+j*.3)]),'#f1b65a59',13)
 }else if(biome==='arctic'){
  for(let j=0;j<46;j++)path(c,Array.from({length:70},(_,i)=>[i*64-840,68*j-530+46*Math.sin(i*.3+j*.22)]),'#c6efff66',3)
 }else{
  for(let x=-800;x<3400;x+=80)path(c,[[x,-600],[x,2560]],'#50e4ff34',3)
 }
 for(const [x,y,w,h] of roads){
  const line=w>h?[[x-540,y+h/2],[x+w+540,y+h/2]]:[[x+w/2,y-500],[x+w/2,y+h+500]]
  path(c,line,'#101c1f99',Math.min(w,h))
  c.setLineDash([26,22]);path(c,line,'#b0c5c655',3);c.setLineDash([])
 }
 c.save();c.globalAlpha=.89;c.drawImage(floor(map),0,0);c.restore()
 for(const [id,x,y,w,h] of sites){
  c.fillStyle=id===map.bossSite?'#be331e55':'#2d545738'
  c.fillRect(x,y,w,h)
 }
 roofSymbols(c,map)
 for(const [x,y,w,h] of map.bridges??[]){
  c.strokeStyle='#ffdc78';c.lineWidth=6;c.strokeRect(x,y,w,h)
 }
 for(let x=-800;x<3400;x+=160){
  path(c,[[x,-640],[x,2560]],'#a3c2bf26',2)
  for(let y=-640;y<=2500;y+=160){
   if(x===-800)path(c,[[-800,y],[3400,y]],'#a3c2bf26',2)
   if(!(x%320||y%320)){path(c,[[x-10,y],[x+10,y]],'#c2dbd498',3);path(c,[[x,y-10],[x,y+10]],'#c2dbd498',3)}
  }
 }
 c.strokeStyle='#adcacda8';c.lineWidth=3;c.setLineDash([15,16]);c.strokeRect(0,0,2560,1920)
 return canvas
}
const cache=new Map()
export function chart(canvas,map,lang,g=null){
 const c=canvas.getContext('2d'),d=Math.min(2,devicePixelRatio),w=canvas.clientWidth,h=canvas.clientHeight
 if(!w||!h)return
 if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
  canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
 }
 c.setTransform(d,0,0,d,0,0)
 const tr=translate(lang),compact=h<350
 const top=16,bottom=g?40:31
 const scale=Math.max(.04,Math.min((w-86)/2700,(h-top-bottom)/1920))
 const x=a=>w/2+(a-1280)*scale,y=b=>(h+top-bottom)/2+(b-960)*scale
 if(!images.prop_safe)return
 if(!cache.has(map.id)){
  if(cache.size>=2)cache.delete(cache.keys().next().value)
  cache.set(map.id,atlas(map))
 }
 const base=cache.get(map.id),{exits,lever,spawn}=map
 c.fillStyle='#101c1f';c.fillRect(0,0,w,h)
 c.save();c.globalAlpha=.5;c.drawImage(relief,0,0,w,h)
 c.fillStyle=map.theme.terrain;c.fillRect(0,0,w,h);c.restore()
 c.drawImage(base,x(-820),y(-540),4200*scale,3000*scale)
 const t=performance.now()/1000
 const beam=c.createConicGradient(t*.51,x(1280),y(960))
 beam.addColorStop(0,'#88ffbc00');beam.addColorStop(.87,'#88ffbc00');beam.addColorStop(.998,'#88ffbc50');beam.addColorStop(1,'#e3ffdca3')
 c.save();c.globalCompositeOperation='lighter';ring(c,x(1280),y(960),scale*1370,beam,0)
 for(const zone of exits)shade(c,x(zone.x),y(zone.y),47+Math.sin(t*3)*11,'#48ffbc9e')
 c.restore()
 const vignette=c.createRadialGradient(w*.51,h*.54,h*.16,w*.5,h*.5,Math.max(w,h)*.65)
 vignette.addColorStop(0,'#06121615');vignette.addColorStop(.62,'#0612163b');vignette.addColorStop(1,'#071013ee')
 c.fillStyle=vignette;c.fillRect(0,0,w,h)
 function route(points,color){
  c.setLineDash([5,5]);path(c,points.map(([a,b])=>[x(a),y(b)]),color,1.65);c.setLineDash([])
 }
 if(!g)route(map.routePreview,'#d6f994d9')
 // Keep placards clear of other pins even on a short lobby survey.
 const occupied=[],fontSize=compact?11:13
 const pins=[...exits,spawn,...map.sites.slice(1).map(s=>({x:s.x+s.w/2,y:s.y+s.h/2})),lever]
 function pin(a,b,color,title,symbol,dy=26){
  const X=x(a),Y=y(b)
  c.save();c.translate(X,Y);c.shadowBlur=18;c.shadowColor=color
  ring(c,0,0,24,color+'53');ring(c,0,0,31+Math.sin(t*3)*5,color+'65')
  c.rotate(Math.PI/4);c.fillStyle='#0e2021';c.fillRect(-12,-12,24,24)
  c.strokeStyle=color;c.lineWidth=2;c.strokeRect(-12,-12,24,24)
  c.rotate(-Math.PI/4);c.shadowBlur=0
  label(c,symbol,0,1,15,color)
  c.font='bold '+fontSize+'px Arial,"PingFang SC",sans-serif'
  const width=c.measureText(title).width+14
  const options=[[0,dy],[0,-dy],[width/2+19,0],[-width/2-19,0],[0,dy*1.8],[0,-dy*1.8]]
  const score=([dx,dy])=>{
   const u=X+dx,v=Y+dy
   if(u-width/2<0||u+width/2>w||v<11||v>h-11)return 100
   return occupied.filter(p=>Math.abs(u-p.u)<(p.width+width)/2+2&&Math.abs(v-p.v)<23).length+
    pins.filter(p=>Math.abs(u-x(p.x))<width/2+14&&Math.abs(v-y(p.y))<25).length
  }
  const [dx,offset]=options.sort((a,b)=>score(a)-score(b))[0]
  occupied.push({u:X+dx,v:Y+offset,width})
  c.fillStyle='#071113e8';c.fillRect(dx-width/2,offset-10,width,20)
  label(c,title,dx,offset+1,fontSize,color)
  c.restore()
 }
 for(const zone of exits){
  const locked=zone.id==='B'&&!g?.ex.gate
  pin(zone.x,zone.y,locked?'#ffcd75':mint,tr(zone.zh,zone.en)+(locked?' ×':''),zone.id)
 }
 for(const site of map.sites){
  if(site===map.sites[0])continue
  const danger=site.id===map.bossSite
  pin(site.x+site.w/2,site.y+site.h/2,danger?red:'#edf6f2',tr(site.zh,site.en),danger?'!':site.roof?'Ⅱ':'▰',site.roof?-26:26)
 }
 const lz=map.sites[0]
 if(!g){
  pin(spawn.x,spawn.y,lime,tr(lz.zh,lz.en),'▲')
  label(c,'ϟ',x(lever.x),y(lever.y),20,'#ffce70')
 }else{
  pin(lever.x,lever.y,'#ffce70',tr(...names.lever),'ϟ')
  for(const u of g.enemies)if(u.hp&&u.reveal>g.clock)ring(c,x(u.x),y(u.y),5,red,0)
  for(const b of map.boxes)if(!b.opened)ring(c,x(b.x),y(b.y),3,b.reveal>g.clock?'gold':'#fff9',0)
  if(g.airdrop?.g.list.length)pin(g.airdrop.x,g.airdrop.y,'#ffcb51',tr(...names.airdrop),'★')
  if(g.corpse?.corpseGear)pin(g.corpse.x,g.corpse.y,'#68f2ff',tr(...names.corpse),'☠')
  c.save();c.translate(x(g.p.x),y(g.p.y));c.rotate(g.p.a)
  ring(c,0,0,13,lime);path(c,[[10,0],[-8,-7],[-5,0],[-8,7]],lime,1,true);c.restore()
 }
 c.save();c.translate(w-48,51)
 label(c,'N',0,-20,12,'#fff')
 path(c,[[0,-9],[-7,12],[0,7],[7,12]],'#e1edeb',1,true)
 c.restore()
}
