import {augments} from '../core/augments.js'
import {melees,rankInfo} from '../core/progression.js'
import {images as im} from './assets.js'
import {clear,radius,minimapPing,visionScale} from './vision.js'
import {W,H} from '../core/map.js'
import {angle,dist} from '../core/combat.js'
import {names,translate,time,cash} from '../core/i18n.js'
import {value} from '../core/inventory.js'
import {floor} from './terrain.js'
import {sprite,shade,path,ring,label,lime,mint,red} from './paint.js'
import {effects,smoke,skin,casing,landing,lock} from './effects.js'
export function plate(c,x,y,w,h,color,border){
 c.save()
 const g=c.createLinearGradient(x,y,x+w*.32,y+h)
 g.addColorStop(0,'#30414de8');g.addColorStop(.53,'#12212be9');g.addColorStop(1,'#0a131adc')
 c.fillStyle=color||g
 const k=Math.min(9,h*.22)
 c.beginPath();c.moveTo(x+k,y);c.lineTo(x+w,y);c.lineTo(x+w,y+h-k);c.lineTo(x+w-k,y+h);c.lineTo(x,y+h);c.lineTo(x,y+k);c.closePath();c.fill()
 c.strokeStyle=border||'#b1d1d63f';c.lineWidth=border?2:1;c.stroke()
 c.fillStyle='#f1f9ff52';c.fillRect(x+k,y,w-k,1)
 c.restore()
}
// The 2D floor and the Three.js decal share the same world-space painted markings.
export function rangeMarkings(c){
 c.save()
 for(const [y,text] of [[777,'01'],[960,'03'],[1126,'02']]){
  label(c,text,877,y,46,'#f5ede396','center','monospace',900)
  path(c,[[916,y-10],[926,y],[916,y+10]],'#ffca64c4',5)
 }
 for(const [x,d] of [[980,6],[1140,11],[1300,16],[1480,22]]){
  for(const y of [684,1247]){
   label(c,d+' M',x,y,21,'#e4f5ffb8','center','monospace')
   path(c,[[x-34,y-17],[x-34,y+16]],'#ffbf50c9',4)
  }
 }
 for(const y of [650,920,1000,1270])path(c,[[797,y],[1546,y]],'#ffce6b96',2)
 c.translate(562,960);c.rotate(-Math.PI/2)
 label(c,'ZERO  //  RANGE',0,0,35,'#b0cdd9a0','center','monospace',900)
 for(const side of [-1,1])for(let i=0;i<8;i++){
  const x=(166+i*14)*side
  path(c,[[x-4,-14],[x+4,14]],'#f5c050ac',7)
 }
 c.restore()
}
export class Renderer{
 constructor(canvas){
  this.canvas=canvas;this.c=canvas.getContext('2d')
 }
 resize(){
  this.w=innerWidth;this.h=innerHeight;this.d=Math.min(devicePixelRatio,2)
  this.canvas.width=this.w*this.d;this.canvas.height=this.h*this.d
  this.scale=Math.min(1.23,Math.max(.84,this.h/805))
 }
 anchor(p){
  const {w,h,scale}=this
  const bound=(pos,size,view,margin)=>Math.min(pos*scale+margin,Math.max(view/2,view-(size-pos)*scale-margin))
  return [bound(p.x,W,w,76),bound(p.y,H,h,125)]
 }
 camera(g,m,dt){
  this.scale=Math.min(1.23,Math.max(.84,this.h/805))*g.cameraZoom
  if(g.isRange)this.scale=Math.min(this.w/1660,this.h/725)*g.cameraZoom
  const [ax,ay]=g.isRange?[this.w/2-145*this.scale,this.h/2]:this.anchor(g.p)
  const t=1-Math.exp(-Math.min(dt,.15)*9),shake=g.save.reduce?0:g.shake
  const lead=(v,old=0)=>old+(Math.max(-95,Math.min(95,v*.18))-old)*t
  const dx=g.touchAim?g.touchAim.x*240:m.x-ax,dy=g.touchAim?g.touchAim.y*240:m.y-ay
  this.lx=lead(dx,this.lx);this.ly=lead(dy,this.ly)
  this.screen=[ax-this.lx+(Math.random()-.5)*shake,ay-this.ly+(Math.random()-.5)*shake]
  this.aim(g,m)
 }
 aim(g,m){
  if(g.touchAim)return
  const [x,y]=this.screen||this.anchor(g.p)
  g.p.a=Math.atan2(m.y-y,m.x-x)
  g.aimDistance=Math.hypot(m.x-x,m.y-y)/this.scale
 }
 draw(g,mouse){
  const {c,w,h,d,scale}=this,p=g.p,t=g.clock,tr=translate(g.save.lang)
  const {lever,exits}=g.map,ground=this.ground=floor(g.map)
  const [X,Y]=this.screen||this.anchor(p)
  const visible=({x,y},pad=100)=>x>=p.x-X/scale-pad&&x<=p.x+(w-X)/scale+pad&&y>=p.y-Y/scale-pad&&y<=p.y+(h-Y)/scale+pad
  c.setTransform(d,0,0,d,0,0)
  c.fillStyle='#0c1618';c.fillRect(0,0,w,h)
  c.save();c.translate(X,Y);c.scale(scale,scale);c.translate(-p.x,-p.y)
  // Extend a dim maintenance strip beyond the perimeter fences.
  c.globalAlpha=.32
  for(const y of [-192,H])c.drawImage(ground,0,64,W,192,0,y,W,192)
  for(const x of [-192,W])c.drawImage(ground,64,0,192,H,x,-192,192,H+384)
  c.globalAlpha=1
  c.drawImage(ground,0,0)
  if(g.isRange)rangeMarkings(c)
  for(const [x,y,w,h] of g.map.water??[]){
   c.fillStyle='#96ebff62'
   for(let i=0;i<w*h/3900;i++){
    const u=x+18+i*109%(w-68)+9*Math.cos(t+i),v=y+15+i*151%(h-38)+4*Math.sin(t+i)
    if(!g.map.bridges.some(([a,b,w,h])=>u+32>a&&u<a+w&&v>b&&v<b+h))c.fillRect(u,v,18+12*Math.sin(t*2+i),2)
   }
  }
  for(const m of g.marks){
   if(!visible(m,125))continue
   if(m.type==='scorch'){shade(c,m.x,m.y,116,'#1b110dfd');sprite(c,'oilSpill_large',m.x,m.y,166)}
   else if(m.type==='shell')casing(c,m,t)
   else {ring(c,m.x,m.y,3,'#ffe3b880');ring(c,m.x,m.y,2.4,'#11191bce',0)}
  }
  const lamp='#'+g.map.theme.lamp.toString(16).padStart(6,'0')
  for(const [x,y,rotation] of g.map.doors){
   const k=Math.sin(t*5+x)
   shade(c,x,y,101+k*3,g.map.id==='dam'?'#ff9d254d':lamp+'4d')
   for(let i of [-1,1]){
    const a=x+(Math.abs(rotation)===Math.PI/2?0:i*67),b=y+(x===a?i*67:0)
    shade(c,a,b,22,g.map.id==='dam'?'#ffad15ee':lamp+'ee');ring(c,a,b,3,'#fff6ad',0)
   }
  }
  for(const b of g.map.barrels)if(!b.dead&&visible(b)){
   shade(c,b.x+5,b.y+7,34,'#0c1724d0');sprite(c,'prop_barrel_red',b.x,b.y,60)
   shade(c,b.x-9,b.y-10,9,'#ffac6d96')
  }
  for(const b of g.map.boxes){
   if(!visible(b))continue
   const body=['guard','elite','boss','rival','corpse'].includes(b.type)
   const color=b.type==='corpse'?'#64eaff':b.type==='airdrop'||b.type==='safe'||b.type==='boss'?'#ffcd5d':b.type==='medical'?red:mint
   const art=body?'lootbag':({safe:'safe',medical:'crate_med',weapon:'crate_weapon'})[b.type]||'crate_supply'
   c.save();c.shadowColor='#102235ae';c.shadowBlur=8;c.shadowOffsetX=4;c.shadowOffsetY=6
   if(!b.g.list.length)c.globalAlpha=.5
   sprite(c,'prop_'+art,b.x,b.y,75);c.restore()
   if(b.g.list.length||b.corpseGear){
    c.save();c.translate(b.x,b.y-35+3*Math.sin(t*4));c.shadowBlur=6;c.shadowColor='#10100f'
    path(c,[[-7,-4],[0,0],[7,-4]],color,3)
    c.restore()
   }
  }
  if(!g.arena)for(const z of exits){
   if(!visible(z,200))continue
   const open=z.id!=='B'||g.ex.gate,col=open?mint:red
   ring(c,z.x,z.y,96,col+'29',0);ring(c,z.x,z.y,96,col,3)
   if(open)landing(c,z,t)
   else sprite(c,'fenceYellow',z.x,z.y,182,26)
   label(c,z.id+'  '+tr(z.zh,z.en),z.x,z.y-122,18,col)
  }
  for(const b of [g.terminal,g.fieldShop,...g.groundWeapons]){
   if(!b||b.done||!visible(b))continue
   const gun=b.type==='firearm',color=gun?'#ffcb53':b===g.terminal?'#70edff':mint
   shade(c,b.x,b.y,68,color+'a8')
   ring(c,b.x,b.y,32,color,2)
   if(gun)sprite(c,'gun_'+b.id,b.x,b.y+Math.sin(t*4)*4,78,33)
   else{
    plate(c,b.x-18,b.y-18,36,36)
    label(c,b===g.terminal?'🔒':'🛒',b.x,b.y,22)
    if(b.started){
     ring(c,b.x,b.y,41,color,6,-Math.PI/2,-Math.PI/2+Math.PI*b.progress/5)
     label(c,(10-b.progress).toFixed(1)+' s',b.x,b.y-54,15,color)
    }
   }
  }
  if(g.cashOut){
   const {x,y}=g.cashOut
   shade(c,x,y,134,'#43ffbb88')
   ring(c,x,y,96,mint,4)
   ring(c,x,y,96*(1-t%1),mint,2)
   label(c,tr('撤离锁利','Cash out')+' ×'+g.waveMult.toFixed(2),x,y-108,18,mint)
  }
  if(!g.isRange&&!g.arena){
   plate(c,lever.x-19,lever.y-24,38,48)
   label(c,'ϟ',lever.x,lever.y,35,g.ex.gate?mint:'#ffd464')
   label(c,tr(...names.lever)+'  B',lever.x,lever.y-40,15,'#ffde83')
  }
  const fog=c.createRadialGradient(p.x,p.y,120,p.x,p.y,730*visionScale(g))
  fog.addColorStop(0,'#09233800');fog.addColorStop(1,'#08203461')
  c.fillStyle=fog;c.fillRect(0,0,W,H)
  for(const b of g.smoke)smoke(c,b,t,b.radius/112)
  for(const b of g.map.boxes)if(['safe','weapon','airdrop'].includes(b.type)&&!b.opened&&b.reveal>t){
   for(let i=0;i<4;i++){
    const l=(t+i/4)%1
    c.save();c.translate(b.x,b.y-72*l);c.scale(1,.42);c.globalAlpha=1-l
    ring(c,0,0,42,'#ffcc44',4);c.restore()
   }
  }
  if(g.guide===1&&g.map.boxes[0].g.list.length&&!g.overlay){
   const b=g.map.boxes[0];ring(c,b.x,b.y,40+Math.sin(t*5)*4,lime,2)
  }
  for(const o of g.orbs){
   const phase=(o.t*1.45)%1
   shade(c,o.x,o.y,28,'#ffb520bf')
   ring(c,o.x,o.y,10+phase*9,'#ffcb53',2)
   ring(c,o.x,o.y,7,'#ffe76a',0)
   ring(c,o.x-2,o.y-2,3,'#fff',0)
  }
  for(const z of [...g.fireZones,...g.beacons]){
   const color=z.hostile?'#ff2442':z.radius===115?'#ff752c':'#36ffac'
   ring(c,z.x,z.y,z.radius,color+'44',0);ring(c,z.x,z.y,z.radius,color,3)
  }
  for(const b of g.projectiles){
   if(b.type==='bladewave'){
    const x=b.x-Math.cos(b.a)*28,y=b.y-Math.sin(b.a)*28
    for(const [r,col,width] of [[44,'#48daff',9],[48,'#efffff',3]])ring(c,x,y,r,col,width,b.a-1.1,b.a+1.1)
   }else{
    for(const [i,q] of b.trail.entries())shade(c,q.x,q.y,12+i,i<5?'#ff782cbe':'#594a48aa')
    ring(c,b.x,b.y,6,'#fff0ca',0)
   }
  }
  for(const f of g.fx){
   const fade=f.t/f.max
   if(f.type==='lightning'){
    const points=Array.from({length:10},(_,i)=>[f.x+f.dx*i/9,f.y+f.dy*i/9+(i&&i<9?Math.sin(i*5)*10:0)])
    path(c,points,'#13ccff',7);path(c,points,'#f0ffff',2)
   }
   if(f.type==='burst'||f.type==='jackpot')ring(c,f.x,f.y,(f.radius??180)*(1-fade),f.type==='burst'?'#ff7738':'#ffd760',6)
   if(f.type==='orbitalWarn'||f.type==='mortarWarn'){
    ring(c,f.x,f.y,f.radius,'#ff3449',4)
    ring(c,f.x,f.y,f.radius*fade,'#ff9d63',2)
    if(f.kind==='frag')ring(c,f.x+(f.origin.x-f.x)*fade,f.y+(f.origin.y-f.y)*fade,7,'#ff1426',0)
    if(f.kind==='emp')ring(c,f.x,f.y,f.radius*(1-fade),'#bd67ff',4)
   }
   if(f.type==='overload')ring(c,f.x,f.y,260*(1-fade),'#ffd456',6)
   if(f.type==='slash'){
    c.save();c.shadowColor=f.color;c.shadowBlur=g.save.reduce?0:12;c.globalAlpha=fade
    const span=f.arc*Math.PI/360,a=f.a+span*.3*(1-2*fade**3),r=f.range*(1-.17*fade**3)
    for(const core of [false,true]){
     for(let j=0;j<32;j++){
      const start=a-span+j*span/16,taper=Math.sin((j+.5)*Math.PI/32)
      ring(c,f.x,f.y,r*(1-.115*taper),core?'#eaffff':f.color,1+r*(core?.063:.25)*taper,start,start+span/16+.01)
     }
     c.shadowBlur=0
    }
    c.restore()
   }
   if(['orbitalHit','mortar','flashbang','fortress'].includes(f.type)){
    const color=f.type==='fortress'?'#72deff':f.type==='flashbang'?'#fff6ae':'#ff9431'
    ring(c,f.x,f.y,(f.radius??(f.type==='fortress'?260:220))*(1-f.t/f.max),color,6)
   }
  }
  for(const u of [...g.enemies,p]){
   const me=u===p,boss=u.type==='boss',scan=!me&&u.reveal>t
   if(!u.hp||!u.sniperLock&&!visible(u))continue
   const x=u.x,y=u.y,col=me?lime:u.hvt?'#ffcf44':boss?'#ff9d50':red
   if(u.hvt){shade(c,x,y,76,'#ffb629ab');ring(c,x,y,40+3*Math.sin(t*6),col,4)}
   if(scan)lock(c,u,p,t)
   if(u.sniperLock>0){
    c.save();c.translate(x,y);c.rotate(u.sniperAngle)
    c.shadowColor='#ff0033';c.shadowBlur=11;path(c,[[0,0],[850,0]],'#ff193c',3);c.restore()
   }
   if(!me&&!u.isDummy&&(dist(u,p)>radius(g,angle(p,u))*g.sightScale||!clear(g,p,u)))continue
   c.save();c.translate(x,y);c.rotate(u.a)
   if(u.bossShield>0){
    ring(c,0,0,49,'#50dbff74',13,-1.57,1.57)
    ring(c,0,0,52,'#70faff',3,-1.57,1.57)
   }
   if(me&&g.buff&&g.save.op===1){
    c.shadowColor='#2ce5ff';c.shadowBlur=13
    ring(c,0,0,38,'#00adff6c',14,-1.53,1.53)
    for(let j=-5;j<=5;j++)ring(c,0,0,40,'#93faff',4+.9*Math.sin(t*8+j),j*.28-.117,j*.28+.117)
    c.shadowBlur=0
   }
   if(me&&g.cloak)c.globalAlpha=.4
   if(me)ring(c,0,0,30,lime,2,1.82,4.46)
   const stride=Math.sin(me?g.stride:u.stride||0)
   for(let j of [-1,1])sprite(c,'boot',-11+j*stride*15,j*12,47,47,j*.16)
   c.translate(-(u.kick||0)+Math.abs(stride)*1.2,0)
   if(me&&g.reload)c.rotate(-.49*Math.sin(Math.PI*g.reload/g.reloadTime))
   c.shadowBlur=6;c.shadowColor='#081223d9';c.shadowOffsetY=6;c.shadowOffsetX=4
   if(u.flash>0&&!g.save.reduce)c.filter='brightness(5)'
   const art=im[me?(g.save.op>=2?'op_'+g.operator.id:skin(g)):u.sprite],size=art.width*.4
   c.drawImage(art,boss?-38.4:-26,-size/2,size,size)
   c.restore()
   if(!me){
    const width=boss?104:45
    plate(c,x-width/2,y-43,width,5,'#1c1919')
    c.fillStyle=col;c.fillRect(x-width/2,y-43,width*u.hp/u.max,4)
    if(u.armor){c.fillStyle=u.phase2?'#ffcc51':'#82cbec';c.fillRect(x-width/2,y-47,width*Math.min(1,u.armor/(u.maxArmor||(boss?120:65))),2)}
    if(u.isDummy){
     c.save();c.translate(x,y-43);c.scale(1/scale,1/scale);this.tier(u,0,0);c.restore()
    }else if(u.type!=='guard'||g.guide===2){
     plate(c,x-55,y-68,110,20)
     label(c,u.hvt?tr('👑 黄金运输官','👑 GOLDEN HVT'):tr(...(boss?g.map.bossName:names[u.type])),x,y-58,13,col)
    }
   }
  }
  for(const f of g.fx)if(f.type==='emp'){
   const r=(f.radius??480)*(1-f.t/f.max)
   ring(c,f.x,f.y,r,'#80faff',3);ring(c,f.x,f.y,r*.94,'#a882ff',5)
  }
  effects(c,g)
  for(let i=0;i<420;i++){
   const x=(i*173+t*9)%W,y=(i*377+Math.sin(t+i)*21)%H
   if(visible({x,y},2))ring(c,x,y,.6+i%3*.4,'#fff1a783',0)
  }
  c.restore()
  const countdown=g.ex.id&&g.zone.hold-g.ex.progress<=3
  if(countdown||g.hurt||p.hp<32){
   const edge=c.createRadialGradient(w/2,h/2,h*.27,w/2,h/2,Math.hypot(w,h)*.52)
   edge.addColorStop(0,'transparent');edge.addColorStop(1,countdown?'#08ef9abe':'#a30e25af')
   c.fillStyle=edge;c.globalAlpha=g.save.reduce?.32:.69+.3*Math.sin(t*9);c.fillRect(0,0,w,h);c.globalAlpha=1
  }
  if(g.ex.id)ring(c,X,Y,52,mint,5,-Math.PI/2,-Math.PI/2+Math.PI*2*g.ex.progress/g.zone.hold)
  if(g.touchAim)mouse={x:X+g.touchAim.x*280*scale,y:Y+g.touchAim.y*280*scale}
  this.hud(g,mouse,tr)
 }
 tier(u,x,y){
  const small=this.w<950,col=u.level===6?'#ff9772':u.level===4?'#ffce60':u.level?'#84e9ff':'#edfaff'
  const w=small?35:44
  plate(this.c,x-w/2,y-29,w,19,'#0a161fec')
  label(this.c,u.tierLabel,x,y-19,small?11:13,col)
 }
 rangeHud(g,tr,txt){
  const {w,c,h}=this,stats=g.rangeStats,small=w<=900||h<=500
  const scale=small?.74:w<1120?.9:1
  const y=w<730?54:small?8:14
  c.save();c.translate(small?8:14,y);c.scale(scale,scale)
  plate(c,0,0,198,59)
  txt(tr('RANGE / 实战靶场','RANGE / Firing range'),13,18,15,lime)
  txt(tr('无限弹药 · 零损耗试射','Infinite ammo · No loss'),13,41,13,'#cde2e6')
  c.restore()
  c.save();c.translate(w-(small?8:14)-208*scale,y);c.scale(scale,scale)
  plate(c,0,0,208,174,'#0a1822ef')
  c.fillStyle=mint;c.fillRect(0,7,3,20)
  txt(tr('实时弹道遥测','BALLISTICS TELEMETRY'),12,17,13,mint)
  if(g.save.lang!=='en')txt('TELEMETRY',198,17,9,'#97baba','right')
  const metrics=[
   [tr('实时 DPS','Live DPS'),stats.dps,mint],[tr('峰值 DPS','Peak DPS'),stats.peakDps,lime],
   [tr('末次伤害','Last hit'),stats.lastHit],[tr('击破 TTK','Break TTK'),stats.lastTtk?stats.lastTtk.toFixed(2)+'s':'—','#ffcd62'],
   [tr('暴击率','Critical rate'),stats.critRate+'%'],[tr('累计伤害','Total damage'),stats.totalDmg.toLocaleString('en-US')]
  ]
  metrics.forEach(([title,v,col],i)=>{
   const y=44+i*23
   c.fillStyle='#98cfd51c';c.fillRect(10,y-12,188,1)
   txt(title,13,y,13,'#c1d7de');txt(v,195,y,i?15:19,col,'right')
  })
  c.restore()
 }
 hud(g,m,tr){
  const {lever,exits,duration}=g.map
  const {w,h,c}=this,p=g.p,s=g.save,safe=value(g.safe),pack=value(g.pack)
  const txt=(v,x,y,n=14,col='#fff',align='left')=>label(c,v,x,y,n,col,align,/^[0-9₡/ :,.]+$/.test(v)?'monospace':'Arial')
  const bar=(x,y,n,k,col)=>{c.fillStyle='#324448';c.fillRect(x,y,205,n);c.fillStyle=col;c.fillRect(x,y,205*k,n);c.fillStyle='#111d26';for(let i=1;i<10;i++)c.fillRect(x+i*20.5,y,2,n)}
  if(g.bulletTime){
   const tint=c.createRadialGradient(w/2,h/2,h*.36,w/2,h/2,Math.hypot(w,h)*.52)
   tint.addColorStop(0,'transparent');tint.addColorStop(.71,'#ffaf3229');tint.addColorStop(1,'#9046eb94')
   c.fillStyle=tint;c.fillRect(0,0,w,h)
  }
  if(g.shock&&!s.reduce){
   c.fillStyle='rgba(116,121,255,'+g.shock+')';c.fillRect(0,0,w,h)
  }
  const compact=w<=900||h<=500
  if(g.isRange)this.rangeHud(g,tr,txt)
  else{
   if(compact){c.save();c.scale(.66,.66)}
   plate(c,18,18,224,61)
   txt(g.map.code+'   /   '+tr(g.map.zh,g.map.en),32,36,14,lime)
   txt(g.wave?time(Math.floor(g.clock)):time(Math.ceil(duration-g.clock)),32,61,21,g.clock>=duration-60?red:'#fff')
   txt('M   '+tr('地图','Map'),142,61,13)
   plate(c,18,84,224,26)
   const rank=rankInfo(s.xp+g.xpEarned),mult=g.streakCount>1?' ×'+g.streakMult:''
   txt('Lv.'+rank.level+' · '+tr('战力 ','')+'CP '+g.power.toLocaleString('en-US'),26,97,11,mint)
   const bounty='+'+cash(g.bountyEarned)+mult
   txt(bounty,235,97,bounty.length>14?10:11,'#ffda72','right')
   c.fillStyle='#ffda72';c.fillRect(25,107,208*rank.progress,2)
   const strip=Object.entries(g.augments).map(([id,lv])=>augments[id].icon+lv).join(' ')
   if(strip){
    plate(c,18,150,224,25)
    txt(strip,24,162,12,'#fff')
   }
   if(g.berserk)txt(tr('狂战','BERSERK')+' '+g.berserk.toFixed(1),176,130,12,'#ff9381')
   // 16 world pixels per map pixel. Objectives stay visible at both edges.
   if(compact){c.restore();c.save();c.translate(w*.34,0);c.scale(.66,.66)}
   c.save();c.translate(w-182,18)
   plate(c,0,0,164,124)
   c.globalAlpha=.36;c.drawImage(this.mini||this.ground,2,2,160,120);c.globalAlpha=1
   c.translate(2,2)
   c.fillStyle='#e1f5ffab'
   for(const b of g.map.blocks)if(b.s==='wall')c.fillRect((b.x-b.w/2)/16,(b.y-b.h/2)/16,b.w/16,b.h/16)
   for(const b of g.map.boxes)if(!b.opened&&dist(p,b)<660)ring(c,b.x/16,b.y/16,1.8,'#f7ce70',0)
   for(const u of g.enemies)if(u.hp&&(g.arena||minimapPing(g,u)))ring(c,u.x/16,u.y/16,3,'#ff3621',0)
   if(g.terminal&&!g.terminal.done)label(c,'🔒',g.terminal.x/16,g.terminal.y/16,10,'#8fefff')
   if(g.fieldShop)label(c,'B',g.fieldShop.x/16,g.fieldShop.y/16,11,mint)
   if(g.hvt?.hp)label(c,'◆',g.hvt.x/16,g.hvt.y/16,15,'#ffcf44')
   for(const b of g.groundWeapons)label(c,'⊕',b.x/16,b.y/16,11,'#ffcf44')
   if(g.cashOut)ring(c,g.cashOut.x/16,g.cashOut.y/16,6,mint,2)
   if(!g.arena)for(const z of exits)label(c,z.id,z.x/16,z.y/16,12,z.id==='B'&&!g.ex.gate?'#fcb254':mint)
   if(!g.arena)label(c,'ϟ',lever.x/16,lever.y/16,14,'#ffb45b')
   for(const b of [g.airdrop,g.corpse])if(b&&(b.corpseGear||b===g.airdrop&&b.g.list.length)){
    const col=b===g.corpse?'#85faff':'#ffdc60',x=b.x/16,y=b.y/16
    ring(c,x,y,4,col,2)
    label(c,tr(...names[b.type]),Math.max(30,Math.min(130,x)),y<18?y+11:y-10,10,col)
   }
   c.translate(p.x/16,p.y/16);c.rotate(p.a)
   path(c,[[0,0],[17,-9],[17,9]],'#e0ff9596',1,true);ring(c,0,0,3.5,lime,0)
   c.restore()
   plate(c,w-182,146,164,56)
   txt('TAB  '+tr('背包','Pack'),w-171,162,12);txt(cash(pack),w-28,162,14,'#fff','right')
   txt(tr('安全箱','Safe'),w-171,185,12,'#ffda7e');txt(cash(safe),w-28,185,14,'#ffda7e','right')
   if(compact){c.restore();c.save();c.translate(w*.17,0);c.scale(.66,.66)}
   // Compass with live bearings to the nearest objectives.
   plate(c,w/2-164,18,328,42,'#0c181ac7')
   const targets=g.arena?[]:[...exits,lever]
   if(g.arena){
    const mult=' ×'+g.waveMult.toFixed(2)
    const status=g.wave?'WAVE '+g.wave+' ·'+mult:'ROUND '+g.rushRound+' / 3'
    txt(status,w/2-150,39,16,lime)
    const objective=g.cashOut?tr('撤离锁利','Cash out')+mult:g.breather?g.breather.toFixed(1)+'s':tr('剩余 ','Hostiles ')+g.enemies.filter(u=>u.hp).length
    txt(objective,w/2+150,39,13,mint,'right')
   }
   for(const [i,z] of targets.entries()){
    const x=w/2-122+i*81,y=39,a=angle(p,z)
    c.save();c.translate(x-27,y);c.rotate(a)
    const col=z===lever||z.id==='B'&&!g.ex.gate?'#ffcd77':mint
    path(c,[[7,0],[-5,-5],[-2,0],[-5,5]],col,1,true);c.restore()
    txt((z.id||'ϟ')+' '+(z.id==='B'&&!g.ex.gate?'×':Math.round(dist(p,z)/32)+'m'),x-15,y,13,col)
   }
   if(g.ex.gate)txt('B  '+time(Math.ceil(g.ex.gate)),w/2,80,17,lime,'center')
   if(compact)c.restore()
  }
  const bannerState=!g.isRange&&g.killBanner
  if(bannerState&&!g.draft){
   const {color,t,zh,en,subZh,subEn}=bannerState
   c.save();c.globalAlpha=Math.min(1,t*3)
   plate(c,w/2-151,92,302,54,'#131b24ed')
   c.fillStyle=color;c.fillRect(w/2-151,92,4,54)
   c.shadowBlur=s.reduce?0:9;c.shadowColor=color
   txt(tr(en+' · '+zh,en),w/2,110,18,color,'center')
   c.shadowBlur=0;txt(tr(subZh,subEn),w/2,132,12,'#fff','center')
   c.restore()
  }
  // Keep the side panels clear of the skill dock on smaller viewports.
  const op=g.operator,stacked=w<690
  const sideScale=compact?Math.min(.52,w/525):stacked?Math.min(1,w/520):Math.min(1,(w-480)/520)
  const panel=right=>{
   c.save()
   c.translate(right?w:0,h)
   c.scale(sideScale,sideScale)
   c.translate(right?-w:0,-h)
  }
  panel(false)
  if(g.bleed){
   plate(c,18,h-151,242,28,'#861e37ef')
   txt(tr('流血 ','Bleeding ')+Math.ceil(g.bleed)+'s · '+tr('按 3 止血','Press 3 to stop'),30,h-137,14,'#ffe4eb')
  }
  if(g.holstered){
   plate(c,18,h-183,242,26)
   txt(tr('C  收枪疾跑 +18%','C  Holstered +18%'),30,h-170,13,lime)
  }
  plate(c,18,h-117,242,99)
  txt(op.code+'   '+op.en,34,h-98,14,lime)
  txt('× '+g.kills,244,h-98,15,'#fff','right')
  const active=g.cloak||g.overdrive||g.bulletTime
  if(g.shield||active||g.brace||g.rush){
   const status=g.shield?tr('反应盾','Shield'):active?tr(...op.v.short):g.brace?tr('支撑','Brace'):tr('连杀','Rush')
   txt(status+' '+Math.ceil(g.shield||active||g.brace||g.rush)+'s',199,h-98,11,'#ffda7c','right')
  }
  txt('HP  '+Math.ceil(p.hp)+(g.overheal?' +'+g.overheal:'')+'    /    AP  '+Math.floor(p.armor),34,h-75,15)
  bar(34,h-60,8,p.hp/g.buffs.maxHp,p.hp<32?red:mint)
  bar(34,h-48,6,p.armor/(g.maxArmor||140),'#70bffc');bar(34,h-37,4,g.stamina/g.buffs.maxStamina,'#e5eaab')
  c.restore()
  panel(true)
  const blade=melees[s.melee],supply=n=>g.isRange?'∞':n
  plate(c,w-251,h-157,233,34,null,g.meleeSwing>0||g.holstered?blade.color:null)
  sprite(c,'melee_'+s.melee,w-226,h-140,32,32)
  c.fillStyle='#091319';c.fillRect(w-206,h-149,19,19)
  c.strokeStyle=blade.color;c.strokeRect(w-205.5,h-148.5,18,18)
  c.font='700 13px Arial';c.textAlign='left';c.textBaseline='alphabetic'
  c.fillStyle=blade.color;c.fillText('X ',w-201,h-136)
  txt(tr(...blade.name),w-182,h-140,s.lang==='en'?11:13,blade.color)
  txt(g.meleeCool?g.meleeCool.toFixed(2)+'s':tr('就绪','READY'),w-29,h-140,12,g.meleeCool?'#ffba52':lime,'right')
  if(g.meleeCool){
   c.save();c.shadowColor=c.fillStyle=blade.color;c.shadowBlur=s.reduce?0:6
   c.fillRect(w-206,h-127,176*(1-g.meleeCool/blade.cd),2)
   c.restore()
  }
  plate(c,w-251,h-117,233,99)
  const gun=g.stats
  txt((g.gun===s.sidearm?'2   ':'1   ')+gun.name,w-237,h-100,14,lime)
  txt(gun.caliber,w-30,h-100,12,'#c5d7dc','right')
  sprite(c,'gun_'+g.gun,w-174,h-64,139,53)
  txt(g.mag.ammo,w-34,h-68,31,g.mag.ammo?'#fff':red,'right')
  txt('/ '+supply(g.mag.reserve),w-32,h-42,14,'#b7cacb','right')
  txt('R   '+tr('换弹','Reload')+'    '+(gun.auto?'AUTO':g.gun==='m870'?'PUMP':'SEMI'),w-235,h-33,11,'#b7cacb')
  c.restore()
  const dockBottom=h-(stacked?117*sideScale:0)
  const dockScale=compact?Math.min(.68,w/(stacked?480:1020)):Math.min(1,w/480)
  c.save()
  c.translate(w/2,dockBottom);c.scale(dockScale,dockScale);c.translate(-w/2,-h)
  const meds=g.medCount()
  const skills=[
   ['Q',g.cool?Math.ceil(g.cool)+'s':tr(...op.q.short)],
   ['V',g.ultCool?Math.ceil(g.ultCool)+'s':tr(...op.v.short)],
   ['E',tr('烟雾','Smoke')+' '+supply(s.smoke)],['3',tr('治疗','Heal')+' '+supply(meds)],
   ['SHIFT',tr('冲刺','Sprint')],['SPACE',g.roll?g.roll.toFixed(1):tr('闪避','Dash')]
  ]
  const stock='G '+tr('破片','Frag')+' '+supply(g.stockCount('frag'))+'    4 '+tr('针剂','Stim')+' '+(g.stimTime?Math.ceil(g.stimTime)+'s':supply(g.stockCount('stim')))+'    5 '+tr('插板','Plate')+' '+supply(g.stockCount('plate'))+'    F '+tr('红卡','Card')+' '+s.keycard
  plate(c,w/2-231,h-105,462,28)
  txt(stock,w/2,h-91,12,mint,'center')
  skills.forEach(([k,v],i)=>{
   const x=w/2-231+78*i,ready=k==='3'&&p.hp<75&&meds>0,ult=k==='V'
   const accent=ult?'#ffdb7c':i===0?lime:mint
   plate(c,x,h-73,72,55,ult&&!g.ultCool?'#573e88f5':ready?'#095841ed':undefined)
   if(ready||ult&&!g.ultCool){c.fillStyle=accent;c.fillRect(x+9,h-73,54,2)}
   txt(k,x+36,h-59,14,accent,'center');txt(v,x+36,h-36,12,'#fff','center')
   if(ult&&active){
    c.fillStyle=accent;c.fillRect(x+5,h-23,60*active/(g.overdrive?10:6),3)
   }
  })
  c.restore()
  let y=dockBottom-105*dockScale-52
  const banner=(text,progress,color)=>{
   c.font='700 16px Arial, "PingFang SC",sans-serif'
   const width=Math.min(w-24,Math.max(356,c.measureText(text).width+32))
   const x=(w-width)/2
   if(!stacked&&x<260*sideScale+6)y=Math.min(y,h-117*sideScale-50)
   plate(c,x,y,width,40,color)
   c.fillStyle=mint;c.textAlign='center';c.textBaseline='middle'
   c.fillText(text,w/2,y+19,width-22)
   if(progress!=null){
    c.fillStyle='#226859';c.fillRect(x,y+38,width,4)
    c.fillStyle=mint;c.fillRect(x,y+38,width*progress,4)
   }
   y-=49
  }
  if(g.heal){
   const {zh,en,duration}=g.treatment
   banner(tr('治疗中','Healing')+' · '+tr(zh,en)+' '+g.heal.toFixed(1)+'s',1-g.heal/duration,'#06382ff5')
  }
  if(g.stormState==='warn'){
   const n=Math.ceil(127-g.clock)
   banner(tr('⚠ 电磁风暴 '+n+'s 后抵达 · 立即进入建筑室内躲避','⚠ EMP storm in '+n+'s · Take shelter indoors'),null,'#663d17f5')
  }else if(g.stormState==='active'){
   const status=g.beacons.some(b=>dist(b,p)<=b.radius)?tr('✓ 治疗力场 · 免疫风暴','✓ Beacon · Storm immunity'):g.stimTime?tr('✓ 肾上腺素护体 · 免疫风暴','✓ Stim active · Storm immunity'):
    g.sheltered?tr('✓ 室内掩蔽 · 风暴安全','✓ Indoors · Sheltered'):
    tr('⚡ 暴露在电磁风暴中 · 快进室内或打肾上腺素!','⚡ Exposed · Get indoors or use a stim!')
   banner(status+'  '+Math.ceil(151-g.clock)+'s',null,g.sheltered||g.stimTime?'#075639ef':'#51224bea')
  }
  const z=g.zone
  if(g.ex.id)banner(tr('撤离中','EXTRACTING')+'  '+z.id+'   '+((z.hold-g.ex.progress)/(!g.arena&&s.op===4?1.2:1)).toFixed(1)+' s',g.ex.progress/z.hold)
  if(g.noticeTime)banner(tr(...g.message))
  else if(!g.ex.id&&z?.id==='B')banner(tr('请先在地图闪电标记处拉闸','Power B at the ϟ marker'))
  if(g.overlay)return
  for(const d of g.damageDirs){
   c.save();c.translate(w/2,h/2);c.rotate(d.a)
   c.globalAlpha=d.t/d.max*(s.reduce?1:.8+.2*Math.sin(g.clock*24))
   c.shadowBlur=8;c.shadowColor='#ff001a'
   ring(c,0,0,66,'#ff153c',5,-.33,.33)
   path(c,[[70,-9],[81,0],[70,9],[74,0]],'#ff5363',1,true);c.restore()
  }
  const r=6+12*g.recoil*(1-g.ads*.66)+(g.moving?2:0)-g.ads*3
  c.save();c.translate(m.x,m.y)
  if(g.confirm||g.hit)c.rotate(Math.PI/4)
  for(let i=0;i<4;i++){
   c.rotate(Math.PI/2)
   path(c,[[r,0],[r+8,0]],'#15222f',4)
   path(c,[[r,0],[r+8,0]],g.confirm?red:g.hit?'#ffe461':'#fff',2)
  }
  ring(c,0,0,2,'#243039',3);ring(c,0,0,2,lime,0);c.restore()
  if(g.reload||g.heal)ring(c,m.x,m.y,31,g.heal?mint:lime,4,-Math.PI/2,Math.PI*(1.5-2*(g.reload?g.reload/g.reloadTime:g.heal/g.treatment.duration)))
 }
}
