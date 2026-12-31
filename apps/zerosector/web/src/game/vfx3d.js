import * as T from '../../vendor/three.module.min.js'
import {melees} from '../core/progression.js'
import {guns} from '../core/combat.js'
import {exits as defaultExits} from '../core/extraction.js'
import {trace,shockRings} from './ballistics.js'
import {barrelY,M,to3} from './space3d.js'
import {surface,texture,finish} from './textures3d.js'

export function laserHit(g){
 const p=g.p,dx=Math.cos(p.a),dz=Math.sin(p.a)
 const result=trace(g,p,dx,dz,p,g.stats.range)
 return {...result,point:to3({x:p.x+dx*result.d,y:p.y+dz*result.d},barrelY)}
}
// Laser, flash intensity and tracer temperature.
const effects={
 m9:[0xfa4842,6,0xffbe46],mp5:[0x32ff8a,6,0xffbe46],m4:[0x36ff8a,9,0xffbe46],
 m870:[0xffad4d,12,0xff8134],sr:[0xff2044,11,0x87faff],
 deagle:[0xffdb80,14,0xffebae],p90:[0x38ffe5,6,0xffd569],vector:[0x86ff38,5,0xffb052],
 ak12:[0xff5443,9,0xffae42],scar:[0xff9131,11,0xffcf71],saiga:[0xff6931,12,0xff9035],
 m249:[0xebff63,10,0xffda32],awm:[0x75dfff,17,0x92edff],
 glock18:[0x8fff6b,5,0xffce60],revolver:[0xff6754,16,0xffdb97],mp7:[0x45fadb,2,0x96ffcf],
 hk416:[0xd4ff74,10,0xffca4f],val:[0x97ff95,3,0xbcfff1],aa12:[0xff8a32,15,0xff6f23],
 pkp:[0xffd135,13,0xffba48],vss:[0x66d7ff,3,0x98eaff],barrett:[0xff4029,25,0xe7fbff]
}
export function profile(id){
 const [laser,light,bolt]=effects[id],pellets=guns[id].pellets??1
 return {laser,light,bolt,pellets,rings:shockRings(id),hull:pellets>1?'red':'brass'}
}
export function bounce(p,dt){
 if(p.y===0&&p.vy===0)return
 p.x+=p.vx*dt;p.z+=p.vz*dt
 p.vy-=12.8*dt;p.y+=p.vy*dt
 if(p.y<=0){
  p.y=0;p.vy=Math.abs(p.vy)*.39;p.vx*=.61;p.vz*=.61
  if(p.vy<.31)p.vy=0
 }
}
const pi=Math.PI,tau=2*pi,cyan=0x5aeaff,amber=0xff9c35,ice=0xd7fcff,emerald=0x25ff92
const rand=()=>Math.random()-.5
const up=new T.Vector3(0,1,0),vec=new T.Vector3()
// A tapered ribbon in the horizontal plane, oriented along the swing bearing.
function crescent(degrees,width){
 const geo=new T.BufferGeometry(),vertices=[],indices=[]
 for(let i=0;i<=48;i++){
  const q=i/48,a=(q-.5)*degrees*pi/180
  for(const r of [1,1-width*Math.sin(pi*q)])vertices.push(r*Math.cos(a),0,r*Math.sin(a))
  const k=i*2
  if(i)indices.push(k-2,k-1,k,k,k-1,k+1)
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geo.setIndex(indices)
 return geo
}
const geo={
 ...Object.fromEntries(Object.values(melees).flatMap(({arc})=>[
  ['crescent'+arc,crescent(arc,.255)],['slashCore'+arc,crescent(arc,.065)]
 ])),
 panel:new T.BoxGeometry(),beacon:new T.OctahedronGeometry(1),orb:new T.OctahedronGeometry(1),
 ball:new T.SphereGeometry(1,12,8),dome:new T.SphereGeometry(1,36,16,0,tau,0,pi/2),
 cube:new T.BoxGeometry(),quad:new T.PlaneGeometry(),ring:new T.TorusGeometry(1,.021,5,48),
 hex:new T.TorusGeometry(1,.01,4,6),line:new T.CylinderGeometry(1,1,1,7),bolt:new T.CylinderGeometry(1,.036,1,8),
 column:new T.CylinderGeometry(1,1,1,48,1,true),
 shield:new T.CylinderGeometry(1.125,1.125,1.91,36,1,true,0,pi)
}
function fxMaps(){
 const c=surface(128),g=c.createRadialGradient(64,64,1,64,64,63)
 for(const [t,a] of [[0,1],[.14,.77],[.44,.25],[1,0]])g.addColorStop(t,'rgba(255,255,255,'+a+')')
 c.fillStyle=g;c.fillRect(0,0,128,128)
 const h=surface(256),r=256/12
 h.fillStyle='#199ee657';h.fillRect(0,0,256,256);h.strokeStyle='#67f9ff';h.lineWidth=1.59
 for(let i=0;i<=8;i++)for(let j=-1;j<=8;j++){
  h.beginPath()
  for(let k=0;k<=6;k++)h.lineTo(1.5*i*r+r*Math.cos(k*pi/3),32*(j+i%2/2)+18.475*Math.sin(k*pi/3))
  h.stroke()
 }
 const shield=texture(h);shield.repeat.set(2,1)
 const flare=surface(256)
 for(let i=0;i<14;i++){
  flare.save();flare.translate(42,128);flare.rotate(rand()*1.23)
  const gradient=flare.createLinearGradient(0,0,185,0)
  gradient.addColorStop(0,'white');gradient.addColorStop(.39,'#ffbe4a');gradient.addColorStop(1,'#ff3d0000')
  flare.fillStyle=gradient;flare.beginPath();flare.moveTo(-24,0);flare.lineTo(33,-19)
  flare.lineTo(120+Math.random()*94,0);flare.lineTo(23,21);flare.fill();flare.restore()
 }
 return {glow:texture(c),shield,flare:texture(flare)}
}
let maps
export class CombatFX{
 constructor(scene,exits=defaultExits){
  this.scene=scene;maps??=fxMaps()
  this.pool={};this.particles=[];this.seen=new WeakSet()
  this.lights=Array.from({length:5},()=>new T.PointLight(0xff8424,0,10))
  this.beacons=exits.map(z=>{
   const l=new T.PointLight(0x19ff95,5,6)
   l.position.copy(to3(z,1.23));return l
  })
  scene.add(...this.lights,...this.beacons)
  this.types={
   glow:new T.MeshBasicMaterial({map:maps.glow}),
   flare:new T.MeshBasicMaterial({map:maps.flare}),
   slash:new T.MeshBasicMaterial({side:T.DoubleSide,toneMapped:false}),
   energy:new T.MeshBasicMaterial(),through:new T.MeshBasicMaterial({depthTest:false}),
   shield:new T.MeshBasicMaterial({map:maps.shield}),
   smoke:new T.MeshLambertMaterial(),
   solid:finish('steel').clone(),dust:new T.MeshBasicMaterial({map:maps.glow})
  }
  for(const [k,m] of Object.entries(this.types)){
   if(k==='solid')continue
   m.transparent=true;m.depthWrite=false
   if(k!=='smoke'&&k!=='dust'&&k!=='slash'){
    m.blending=T.AdditiveBlending;m.toneMapped=false;m.side=T.DoubleSide
   }
  }
  this.batches=new Map()
  for(const [key,shape,max,mat] of [['spark','bolt',600,'energy'],['shard','cube',320,'energy'],['rubble','cube',320,'solid'],['shell','line',160,'solid']]){
   const batch=new T.InstancedMesh(geo[shape],this.types[mat],max)
   batch.frustumCulled=false;batch.count=0;batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
   this.batches.set(key,batch);scene.add(batch)
  }
  this.piece=new T.Object3D()
 }
 // Reuse draw objects, including the material variants, across attacks.
 mesh(shape,kind,pos,c,alpha,w,h=w,d=w){
  const key=shape+kind
  const pool=this.pool[key]??={used:0,list:[]}
  let m=pool.list[pool.used++]
  if(!m){
   m=new T.Mesh(geo[shape],this.types[kind].clone())
   if(kind==='smoke'){
    // Fade the silhouette by optical thickness, keeping per-pixel light and shadow.
    m.material.onBeforeCompile=shader=>{
     shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
      'diffuseColor.a *= smoothstep(0.08, 0.91, abs(normal.z));\n#include <opaque_fragment>')
    }
    m.receiveShadow=true
   }
   m.renderOrder=kind==='through'?9:kind==='glow'?5:2
   this.scene.add(m);pool.list.push(m)
  }
  m.visible=true;m.material.color.set(c)
  m.material.opacity=alpha*(kind==='flare'||kind==='glow'||shape==='ball'&&kind==='energy'?this.flashScale:1)
  m.position.copy(pos);m.scale.set(w,h,d);m.rotation.set(0,0,0)
  return m
 }
 beam(a,b,c,r,opacity=1,shape='line'){
  vec.subVectors(b,a)
  const length=vec.length()
  if(length<.00001)return
  const m=this.mesh(shape,'energy',a,c,opacity,r,length,r)
  m.position.lerp(b,.5);m.quaternion.setFromUnitVectors(up,vec.normalize())
 }
 glow(p,c,d,alpha=1,kind='glow'){
  const m=this.mesh('quad',kind,p,c,alpha,d)
  m.quaternion.copy(this.camera.quaternion)
 }
 ring(p,c,r,a,kind='energy',shape='ring'){
  const m=this.mesh(shape,kind,p,c,a,r)
  m.rotation.x=-pi/2;return m
 }
 light(p,power,range=10,color=0xff8424){
  const l=this.lights[this.lightCount++%this.lights.length]
  l.color.set(color);l.intensity=power*this.flashScale;l.distance=range;l.position.copy(p)
 }
 spray(p,count,color,type='spark',a=0,spread=tau,speed=5){
  for(let i=0;i<count;i++){
   const v=(.26+Math.random())*speed,dir=a+rand()*spread
   const life=type==='shell'?3:type==='rubble'?1.54:.43+Math.random()*.63
   this.particles.push({x:p.x,y:p.y,z:p.z,type,color,life,max:life,
    vx:v*Math.cos(dir),vz:v*Math.sin(dir),vy:.83+Math.random()*(type==='shell'?1.4:speed*.8),spin:rand()*32})
  }
 }
 debris(dt){
  for(const b of this.batches.values())b.count=0
  const o=this.piece
  const draw=(key,color)=>{
   const b=this.batches.get(key)
   if(b.count>=b.instanceMatrix.count)return
   o.updateMatrix();b.setMatrixAt(b.count,o.matrix);b.setColorAt(b.count++,new T.Color(color))
  }
  this.particles=this.particles.filter(p=>{
   if((p.life-=dt)<=0)return false
   for(let t=dt;t>0;t-=1/90)bounce(p,Math.min(t,1/90))
   o.position.set(p.x,p.y+.036,p.z)
   const age=p.max-p.life,k=Math.min(1,p.life*4)
   if(p.type==='spark'){
    o.quaternion.setFromUnitVectors(up,vec.set(p.vx,p.vy,p.vz).normalize())
    o.scale.set(.024*k,.038+k*.062*vec.set(p.vx,p.vy,p.vz).length(),.024*k)
   }else{
    o.rotation.set(p.spin*age,age*9,p.spin*age*.624)
    o.scale.set(.083*k,.154*k,.077*k)
    if(p.type==='shard')o.scale.set(.114*k,.182*k,.024*k)
    if(p.type==='shell'){
     const red=p.color===0xcb3018
     if(!p.vy)o.rotation.set(0,p.spin,pi/2)
     o.scale.set(red?.041:.024,red?.158:.113,red?.041:.024)
     draw('shell',p.color)
     o.translateY(-o.scale.y*.44);o.scale.y=.027
     draw('shell',0xffd97b);return true
    }
   }
   draw(p.type,p.color);return true
  })
  for(const b of this.batches.values()){
   b.visible=b.count>0;b.instanceMatrix.needsUpdate=true
   if(b.instanceColor)b.instanceColor.needsUpdate=true
  }
 }
 puff(p,r,a,color,seed){
  const m=this.mesh('ball','smoke',p,color,a,r,r*.92,r*1.07)
  m.rotation.set(seed,seed*2,seed*.6)
  this.glow(p,color,r*3.25,a*.73,'dust')
 }
 event(f){
  if(['spark','noise','number','ring','dust'].includes(f.type))return
  const age=f.max-f.t,k=age/f.max,fade=1-k,a=f.a||0,p=to3(f,barrelY)
  const dir=new T.Vector3(Math.cos(a),0,Math.sin(a))
  const first=!this.seen.has(f)
  if(first)this.seen.add(f)
  switch(f.type){
   case 'lightning':{
    let prev=p
    for(let i=1;i<=9;i++){
     const next=p.clone().add(new T.Vector3(f.dx*i/(9*M),0,f.dy*i/(9*M)))
     if(i<9){next.y+=Math.sin(i*12.9)*.32;next.z+=Math.sin(i*5)*.19}
     this.beam(prev,next,cyan,.095,fade*.45)
     this.beam(prev,next,ice,.035,fade)
     prev=next
    }
    this.glow(prev,cyan,2.4,fade)
    break
   }
   case 'jackpot':
   case 'burst':{
    const gold=f.type==='jackpot',color=gold?0xffdf55:0xff6018
    this.ring(to3(f,.28),color,(f.radius??180)*k/M,fade)
    this.glow(p,color,5*fade,fade)
    if(first)this.spray(p,gold?32:12,color,'spark',a,tau,7)
    break
   }
   case 'slash':{
    const r=f.range/M*(1-.17*fade**3),arc=f.arc*pi/180,sweep=a+arc*.15*(1-2*fade**3)
    const shape='crescent'+f.arc
    // Normal blending preserves the outer silhouette on sunlit concrete.
    const rim=this.mesh(shape,'slash',p,f.color,fade*.92,r)
    rim.rotation.y=-sweep;rim.renderOrder=1
    this.mesh(shape,'energy',p,f.color,fade*.48,r*.97).rotation.y=-sweep
    this.mesh(shape,'energy',p,f.color,fade*.24,r*.83).rotation.y=-sweep+.13
    this.mesh('slashCore'+f.arc,'energy',p,ice,Math.sqrt(fade),r*.94).rotation.y=-sweep
    if(first){
     for(let i=0;i<7;i++){
      const bearing=a+arc*(i/7-.5)
      vec.set(p.x+.8*r*Math.cos(bearing),p.y,p.z+.8*r*Math.sin(bearing))
      this.spray(vec,2,i%2?ice:f.color,'spark',bearing,.48,3.4)
     }
    }
    p.addScaledVector(dir,r*.89)
    this.glow(p,f.color,2.4,fade*.75)
    if(f.id==='plasma'||f.id==='katana')this.light(p,18*fade**3,5,f.color)
    break
   }
   case 'overload':
    this.ring(to3(f,.18),0xffce44,.5+8*k,fade,'through')
    this.glow(p,amber,7,fade)
    if(first)this.spray(p,36,amber)
    break
   case 'healBurst':
    p.y=.09
    this.ring(p,emerald,.76+1.48*(1-fade*fade),fade)
    p.y+=1.8*k
    this.ring(p,emerald,.75+.32*k,fade*.78)
    this.glow(p,emerald,3.5,fade*.64)
    break
   case 'shell':
    if(first)this.spray(p,1,profile(f.id).hull==='red'?0xcb3018:0xe8b447,'shell',a,.2,2.83)
    break
   case 'flash':{
    const w=profile(f.id),size=f.id==='barrett'?2.8:guns[f.id].silent?.46:w.pellets>1?1.94:f.id==='awm'?2.12:f.id==='deagle'?1.72:f.heavy?1.415:.956
    if(age<.055)this.light(p,w.light,10,f.masteryColor??undefined)
    const angle=f.spin
    for(let i=0;i<3;i++){
     const m=this.mesh('quad','flare',p,f.masteryColor??(f.id==='deagle'?0xf4fbff:0xffe0b6),fade,size,size*(w.pellets>1?1.19:.76),1)
     m.position.addScaledVector(dir,.316*size)
     m.rotation.y=-a;m.rotateX(angle+i*pi/3)
    }
    this.glow(p,f.masteryColor??0xffab4c,size*2.39,fade)
    this.mesh('ball','energy',p,0xfffbd3,fade,size*.179)
    if(w.pellets>1||f.id==='deagle')this.beam(p,p.clone().addScaledVector(dir,size),amber,.621,fade*.43,'bolt')
    break
   }
   case 'wisp':
    p.y+=age*1.52;p.addScaledVector(dir,age*.72)
    this.puff(p,.06+k*.34,fade*.28,0xa8aba5,k)
    break
   case 'mach':{
    const m=this.mesh('ring','energy',p,cyan,fade,(.109+k*.72)*(f.id==='barrett'?2.45:f.id==='awm'?1.5:1))
    m.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),dir)
    break
   }
   case 'impact':{
    const sr=guns[f.id]?.cls==='dmr'
    if(first){
     this.spray(p,f.hard?17:11,sr?cyan:f.hard?amber:0xff5123,'spark',a+(f.hard?pi:0),2.81,sr?7:5)
     if(f.hard)this.spray(p,6,0x877967,'rubble',a+pi,3,3.7)
    }
    this.glow(p,sr?cyan:amber,(sr?2.527:1.225)*fade,fade)
    if(f.hard)this.puff(p,.1+k*.556,fade*.57,0xb6a288,k)
    break
   }
   case 'deflect':
    if(first)this.spray(p,24,cyan,'spark',a,1.81,7)
    this.beam(p,p.clone().addScaledVector(dir,k*4),ice,.032,fade)
    this.glow(p,cyan,1.8,fade)
    break
   case 'shatter':
    if(first)this.spray(p,22,cyan,'shard')
    this.mesh('ball','energy',p,cyan,fade*.24,.12+1.284*k)
    for(let i=-1;i<=1;i++)this.ring(p,cyan,.25+1.43*k,fade).rotateY(i*.91)
    break
   case 'orbitalWarn':
   case 'mortarWarn':{
    const r=f.radius/M,laser=f.type==='orbitalWarn',red=0xff143a
    p.y=.12
    this.ring(p,red,r,.83,'through')
    this.ring(p,0xff8351,r*fade,.8,'through','hex')
    for(let i=0;i<4;i++){
     const a=i*pi/2+k*1.5
     const q=p.clone().add(new T.Vector3(Math.cos(a)*r,0,Math.sin(a)*r))
     this.mesh('cube','through',q,red,.91,.89,.046,.105).rotation.y=-a
    }
    if(f.kind==='frag'){
     const v=to3(f.origin,1.3).lerp(p,k)
     v.y+=Math.sin(pi*k)*3
     this.mesh('ball','energy',v,red,1,.16)
     this.glow(v,red,1.3)
    }else if(f.kind==='emp'){
     this.ring(p,0xb579ff,r*k,1,'through')
    }else if(laser){
     this.beam(p,to3(f,32),red,.042+k*.11,.94)
     this.beam(p,to3(f,32),0xff2552,.28+k*.28,.19)
     this.glow(p,red,3+2*k)
    }else this.beam(to3(f,fade*21),to3(f,fade*21+1.85),amber,.109,.95,'bolt')
    break
   }
   case 'fortress':
   case 'brace':
   case 'ambush':
   case 'flashbang':{
    const flash=f.type==='flashbang',ambush=f.type==='ambush'
    const r=(flash?220:f.type==='fortress'?260:64)/M*(1-fade**3)
    const color=flash?0xffeb98:ambush?0xb361ff:cyan
    p.y=.12
    this.ring(p,color,r,fade)
    this.ring(p,ambush?amber:ice,r*.86,fade*.7,'energy','hex')
    this.mesh('dome','energy',p,color,.24*fade,r,Math.min(2,r),r)
    p.y=1.14
    if(first)this.spray(p,flash?36:18,ambush?amber:color,'spark',0,tau,flash?10:5)
    if(flash){
     this.light(p,42*fade**3,15)
     this.glow(p,0xfffbdc,19,fade**3*1.8)
     for(let i=0;i<8;i++){
      const ray=this.mesh('quad','glow',p,0xffedbb,fade**2,17,.51)
      ray.quaternion.copy(this.camera.quaternion);ray.rotateZ(i*pi/8)
     }
    }else this.glow(p,color,3,fade)
    break
   }
   case 'orbitalHit':
   case 'mortar':{
    const orbital=f.type==='orbitalHit',r=f.radius/M*(1-fade**4)
    p.y=.12
    this.mesh('dome','energy',p,orbital?0xff4125:amber,.49*fade**2,r)
    this.ring(p,0xffca53,r,fade)
    if(orbital&&age<.25)this.beam(p,to3(f,32),0xff3454,.96,1-age*4)
    if(first)this.spray(p,orbital?34:15,0x644531,'rubble',0,tau,7)
   }
   // Airbursts share the smoke, light and incandescent debris of a barrel.
   case 'boom':
    p.y=.684
    if(first)this.spray(p,35,0xff7725,'spark',0,tau,8)
    if(age<.31)this.light(p,22*Math.min(1,(.31-age)*6),22)
    this.glow(p,0xff8f18,12,fade**5)
    for(let i=0;i<2;i++){
     const r=k*(i?11:14)
     if(f.type==='boom'&&r<5.39)this.ring(to3(f,.097+i*.177),i?amber:0xffdf95,r,1-r/5.39)
    }
    for(let i=0;i<11;i++){
     const v=p.clone().add(new T.Vector3(Math.cos(i*2.4),.6+i%3,Math.sin(i*2.4)).multiplyScalar(Math.sqrt(k)*2))
     this.puff(v,.28+Math.sqrt(k)*1.54,fade*.56,0x373431,i+k)
     if(k<.457)this.mesh('ball','energy',v,i%3?0xff5913:0xffde7b,Math.max(0,1-k*2.2),.393+Math.max(0,Math.sin(k*6+i*.11))*1.042)
    }
    break
   case 'shock':
    this.glow(p,0x816aff,3.2,fade)
    if(first)this.spray(p,12,cyan,'spark',0,tau,3)
    break
   case 'emp':{
    const r=k*(f.radius??480)/M
    p.y=.08
    this.mesh('dome','energy',p,0x885bff,.22*fade,r)
    this.ring(p,cyan,r,fade)
    this.ring(p,0xb478ff,.91*r,fade,'energy','hex')
    this.glow(p,cyan,4,fade*.6)
    break
   }
   case 'pulse':
    p.y=.118
    this.mesh('dome','energy',p,0x19ffca,fade*.097,k*580/M)
    this.ring(p,cyan,k*580/M,fade,'energy','hex')
    this.ring(p,0x29ffad,k*580/M,fade)
    break
   case 'grenade':{
    p.x+=k*f.dx/M;p.z+=k*f.dy/M
    p.y=.137+(k<.76?1.02*(1-k/.76)+1.72*Math.sin(k*pi/.76):.397*Math.sin(pi*(k-.76)/.24))
    const color=f.payload==='thermite'?0xff4c17:f.payload?0xffedab:f.frag?0xff5426:0xaaffb1
    const m=this.mesh('line','solid',p,f.payload?color:0x627058,1,.089,.29,.089)
    m.rotation.z=17*k
    this.glow(p,color,f.payload?.93:.46,.65)
    break
   }
   case 'echo':
    p.y=.22
    this.puff(p,.247+.321*k,.41*fade,0x87dbd9,k)
    this.ring(p,cyan,.228+k*.306,fade*.52)
    break
  }
 }
 fields(g){
  const t=g.clock
  for(const b of g.projectiles){
   const p=to3(b,barrelY)
   if(b.type==='bladewave'){
    p.x-=Math.cos(b.a)*.85;p.z-=Math.sin(b.a)*.85
    this.mesh('crescent120','slash',p,cyan,.93,1.43).rotation.y=-b.a
    this.mesh('slashCore120','energy',p,ice,1,1.4).rotation.y=-b.a
    this.glow(p,cyan,2,.52)
   }else{
    p.y+=Math.sin(Math.min(1,b.age*2)*pi)*.85
    const tail=p.clone().sub(new T.Vector3(Math.cos(b.a)*.5,0,Math.sin(b.a)*.5))
    this.beam(tail,p,ice,.11,1,'bolt')
    this.glow(tail,0xff652a,1.9)
    for(const [i,q] of b.trail.entries()){
     const r=to3(q,p.y)
     this.glow(r,amber,.65,.8-i*.075)
     if(i%3===0)this.puff(r,.12+i*.025,.5-i*.045,0x665651,i)
    }
   }
  }
  for(const b of [g.terminal,g.fieldShop,...g.groundWeapons]){
   if(!b||b.done)continue
   const gun=b.type==='firearm',color=gun?amber:b===g.terminal?cyan:emerald
   this.mesh('cube','solid',to3(b,.17),0x233343,1,1.45,.34,1.05)
   this.ring(to3(b,.37),color,.91,.9,'energy','hex').rotation.z=t
   if(!gun){
    this.mesh('cube','solid',to3(b,.68),0x182734,1,.84,.91,.55)
    this.mesh('panel','energy',to3(b,1.23),color,.94,1.1,.72,.11).rotation.x=-.55
    this.mesh('beacon','energy',to3(b,1.9+.08*Math.sin(t*4)),color,.95,.15).rotation.y=t
   }
   this.glow(to3(b,.72),color,2.7,.56)
   if(b.started)for(let i=0;i<30*b.progress/10;i++){
    const a=i*tau/30
    this.mesh('ball','energy',to3(b,.23).add(new T.Vector3(Math.sin(a)*1.42,0,-Math.cos(a)*1.42)),cyan,1,.085)
   }
  }
  if(g.hvt?.hp){
   const p=to3(g.hvt,2.31)
   this.ring(p,0xffde39,.53,1)
   this.beam(p,to3(g.hvt,5.4),amber,.069,.8)
   this.glow(p,0xffcd25,2.4)
   this.ring(to3(g.hvt,.12),amber,1,.95)
  }
  if(g.cashOut){
   const p=to3(g.cashOut,.12)
   this.ring(p,emerald,96/M,1)
   this.ring(p,emerald,3*(1-t%1),t%1)
   this.mesh('column','energy',p,emerald,.13,3,1.8,3)
  }
  for(const o of g.orbs){
   const phase=(o.t*1.45)%1,p=to3(o,.54+.13*Math.sin(t*7))
   this.mesh('orb','energy',p,0xffdf54,1,.19,.29,.19).rotation.y=t*4
   this.glow(p,amber,1.55,.86)
   this.ring(to3(o,.1),0xffcd43,.22+.4*phase,1-phase)
  }
  for(const u of g.enemies)if(u.hp&&u.type==='boss'){
   if(u.bossShield>0){
    const shield=this.mesh('shield','shield',to3(u,1.05),cyan,.78,1.34,1.12,1.34)
    shield.rotation.y=-u.a
    this.mesh('crescent180','energy',to3(u,.28),cyan,.88,1.52).rotation.y=-u.a
   }
   if(u.sniperLock>0){
    const a=u.sniperAngle,from=to3(u,barrelY)
    const end=from.clone().addScaledVector(new T.Vector3(Math.cos(a),0,Math.sin(a)),850/M)
    this.beam(from,end,0xff002e,.035,1)
    this.beam(from,end,0xff0033,.125,.35)
    this.glow(from,0xff002e,3-u.sniperLock)
   }
  }
  for(const z of g.fireZones){
   const p=to3(z,.09),r=z.radius/M,fade=Math.min(1,z.t*3)
   this.ring(p,z.hostile?0xff142c:0xff5720,r,z.hostile?fade:.56*fade)
   this.mesh('quad','glow',p,0xff4208,fade,2.6*r).rotation.x=-pi/2
   this.light(to3(z,.9),13*fade,8)
   for(let i=0;i<30;i++){
    const a=i*2.4,k=(t*1.64+i*.317)%1,d=r*Math.sqrt(i/30)
    const v=to3(z,.28+.55*k)
    v.x+=Math.cos(a)*d;v.z+=Math.sin(a)*d
    const h=.72+.42*Math.sin(t*9+i)
    this.mesh('bolt','energy',v,i%3?0xff480b:0xffaf26,fade*(1-k),.29,h,.29).rotation.z=pi+.27*Math.sin(a+t*5)
    v.y+=1.42*k
    this.mesh('ball','energy',v,0xffcc53,fade*(1-k),.029,.092,.029)
   }
  }
  for(const b of g.beacons){
   const p=to3(b,.092),r=b.radius/M,fade=Math.min(1,b.t*3)
   this.ring(p,emerald,r,.8*fade)
   this.mesh('column','energy',to3(b,.62),emerald,.065*fade,r,1.15,r)
   this.mesh('line','solid',p,0x198976,1,.34,.24,.34)
   this.beam(p,to3(b,1.57),emerald,.08,fade)
   this.glow(to3(b,1.1),emerald,2.8,.64*fade)
   for(let i=0;i<9;i++){
    const k=(t*.59+i/9)%1,a=i*2.4+t*.36,v=to3(b,i?.18+2*k:1.6)
    if(i){v.x+=r*.89*Math.cos(a);v.z+=r*.89*Math.sin(a)}
    for(const length of [.09,.38]){
     const cross=this.mesh('cube','energy',v,emerald,fade*(i?Math.sin(k*pi):1),length,.47-length,.05)
     cross.quaternion.copy(this.camera.quaternion)
    }
   }
  }
  if(g.cloak||g.overdrive||g.bulletTime||g.shield||g.brace||g.rush){
   const color=g.cloak||g.shield||g.brace?cyan:g.overdrive?emerald:amber
   const phase=t*(g.bulletTime?.52:1.57)%1
   this.ring(to3(g.p,.085),color,.73+phase*.27,.78*(1-phase))
   this.ring(to3(g.p,.12+phase*1.8),g.overdrive?amber:0x985bff,.56,.58*Math.sin(phase*pi),'energy','hex')
   this.glow(to3(g.p,1),color,2.6,.24)
  }
 }
 draw(g,camera,dt,emitter){
  this.camera=camera;this.flashScale=g.save.reduce?.25:1
  for(const pool of Object.values(this.pool))pool.used=0
  for(const l of this.lights)l.intensity=0
  this.lightCount=0
  if(g.arena)for(const light of this.beacons)light.intensity=0
  else this.beacons[1].intensity=g.ex.gate?6:0
  const t=g.clock,w=profile(g.gun)
  this.fields(g)
  if(g.heal){
   const phase=(t*1.8)%1,foot=to3(g.p,.075)
   this.ring(foot,emerald,.78+.06*Math.sin(phase*tau),.9)
   this.ring(foot,emerald,.78+.58*phase,.75*(1-phase))
   this.glow(foot,emerald,2.6,.42)
   const mote=foot.clone()
   for(let i=0;i<14;i++){
    const k=(i/14+t*1.22)%1,a=i*2.4+t,r=.72-.22*k
    mote.set(foot.x+r*Math.cos(a),.1+k*1.94,foot.z+r*Math.sin(a))
    this.glow(mote,emerald,.28,Math.sin(pi*k))
    this.mesh('ball','energy',mote,0x94ffcc,Math.sin(pi*k),.026,.062,.026)
   }
  }
  if(emitter&&!g.cloak&&!g.holstered&&!g.reload&&!g.dash&&!g.heal){
   const {d,point,hit}=laserHit(g)
   if(d<emitter.distanceTo(to3(g.p,barrelY))*M)emitter=to3(g.p,barrelY)
   this.beam(emitter,point,w.laser,.012,.66)
   this.beam(emitter,point,w.laser,.045,.095)
   if(hit){
    point.lerp(emitter,.002)
    this.mesh('ball','energy',point,w.laser,1,.058)
    this.glow(point,w.laser,.469)
   }
  }
  for(const b of g.bullets){
   const shot=profile(b.id),belt=b.id==='m249'
   const tip=to3(b,barrelY),length=Math.min((b.start-b.left)/M,shot.rings?9:shot.pellets>1?.948:belt?4.2:1.83)
   const tail=tip.clone().sub(vec.set(b.dx,0,b.dy).multiplyScalar(length))
   const color=b.masteryColor??(b.deadeye?0xffba44:b.ambush?0xac63ff:shot.bolt)
   if(g.bulletTime||b.deadeye){
    this.beam(tail,tip,0x9854ff,.19,.27)
    this.glow(tip,color,1.1)
   }
   this.beam(tail,tip,color,belt?.15:.095,belt?.49:.27,'bolt')
   this.beam(tail,tip,b.masteryColor??(shot.rings?ice:0xfff4c4),.037,1,'bolt')
   this.glow(tip,color,belt?1.08:.589)
  }
  for(const f of g.fx)this.event(f)
  for(const b of g.smoke)for(let i=0;i<22;i++){
   const r=b.radius/M,phase=i*2.4+t*.26
   const v=to3(b,.624+(i%5)*.312+Math.sin(i+t)*.182)
   v.x+=Math.cos(phase)*r*(i%3)*.328;v.z+=Math.sin(phase)*r*(i%3)*.328
   this.puff(v,r*(.379+.084*Math.cos(i+t)),Math.min(1,b.t)*.689,0x9ea6a3,phase)
  }
  if(!g.arena)for(let i=0;i<12;i++){
   const k=(i/12+t*.42)%1,p=to3(g.map.exits[0],.39+4.9*k)
   p.x+=2.38+k*(.93+.363*Math.sin(i+t));p.z+=Math.cos(i+t)*k*.586
   this.puff(p,.125+k*.814,.61*(1-k),0x34e686,k)
   p.x+=Math.cos(i)*.284
   this.glow(p,0x47ffa7,.198,1-k)
  }
  for(const u of g.enemies)if(u.hp&&u.stun>0){
   let last=to3(u,2.05)
   for(let i=0;i<6;i++){
    const a=t*17+i*2.7,next=to3(u,2.08+.15*Math.sin(a*4))
    next.x+=Math.cos(a)*.39;next.z+=Math.sin(a)*.39
    this.beam(last,next,i%2?cyan:0xb27aff,.018,.85)
    last=next
   }
  }
  if(g.corpse?.corpseGear){
   const p=to3(g.corpse,.73)
   this.beam(p,to3(g.corpse,3.3),cyan,.044,.78)
   this.ring(to3(g.corpse,1.1+t%1),0xffd365,.46,.85*(1-t%1))
   this.glow(p,cyan,1.7,.69)
  }
  if(g.airdrop?.g.list.length){
   const p=to3(g.airdrop,.94)
   this.beam(p,to3(g.airdrop,7),0xffcb51,.062,.82)
   this.glow(p,amber,3,.73)
   for(let i=0;i<12;i++){
    const k=(t*.36+i/12)%1,v=to3(g.airdrop,.84+k*5.9)
    v.x+=k*(1.2+.58*Math.sin(i+t));v.z+=k*.69*Math.cos(i+t)
    this.puff(v,.19+k*.78,.72*(1-k),0xffb627,k)
   }
  }
  if(g.stormState==='active'&&!g.save.reduce){
   const phase=t%4.6
   if(phase<.24){
    const p=to3(g.p,5)
    p.x+=Math.cos(Math.floor(t/4.6)*3)*7
    this.glow(p,0x787fff,12,.52*(1-phase/.24))
   }
  }
  if(g.save.op===1&&g.buff){
   const m=this.mesh('shield','shield',to3(g.p,1.015),0x7cdfff,.67+.16*Math.sin(t*8),1)
   m.rotation.y=-g.p.a
  }
  for(const u of [...g.enemies,...g.map.boxes]){
   if(!(u.reveal>t)||(u.team?u.hp<=0:!['safe','weapon','airdrop'].includes(u.type)||u.opened))continue
   for(let i=0;i<3;i++){
    const k=(t*1.35+i/3)%1
    this.ring(to3(u,.08+1.808*k),u.team?0xff3825:0xffc941,.714,1-k,'through')
   }
  }
  for(const m of g.marks){
   if(m.type==='shell'||Math.abs(m.x-g.p.x)>950||Math.abs(m.y-g.p.y)>620)continue
   const blast=m.type==='scorch'
   const p=to3(m,blast?.073:barrelY)
   if(!blast){p.x-=.019*Math.cos(m.a);p.z-=.019*Math.sin(m.a)}
   const decal=this.mesh('quad','dust',p,0x170e0b,1,blast?6.51:.421)
   if(blast)decal.rotation.x=-pi/2
   else decal.quaternion.copy(camera.quaternion)
  }
  this.debris(dt)
  for(const pool of Object.values(this.pool))for(let i=pool.used;i<pool.list.length;i++)pool.list[i].visible=false
 }
}
