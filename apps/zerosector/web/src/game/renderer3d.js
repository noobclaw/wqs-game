import * as T from '../../vendor/three.module.min.js'
import {RoomEnvironment} from '../../vendor/RoomEnvironment.js'
import {trails,crossings,roofSymbols} from './terrain.js'
import {Renderer,plate} from './renderer.js'
import {battlefield,droppedBag} from './models3d.js'
import {finish,sharedFinish} from './textures3d.js'
import {CombatFX} from './vfx3d.js'
import {M,barrelY,aimPlane,makeCamera,to3} from './space3d.js'
import {clear,radius,visionScale} from './vision.js'
import {angle,dist} from '../core/combat.js'
import {names,translate} from '../core/i18n.js'
import {label,ring,path,mint,red,lime} from './paint.js'

const offset=new T.Vector3(0,19.5,16.5)
function minimap(map){
 const canvas=document.createElement('canvas')
 canvas.width=320;canvas.height=240
 const c=canvas.getContext('2d')
 c.scale(.125,.125);c.fillStyle=map.theme.terrain;c.fillRect(0,0,2560,1920)
 trails(c,map)
 c.fillStyle='#31434a'
 for(const rect of map.roads)c.fillRect(...rect)
 c.fillStyle='#acb5ac'
 for(const [,x,y,w,h] of map.sites)c.fillRect(x,y,w,h)
 crossings(c,map)
 for(const b of map.blocks){
  if(b.s==='siloCap'){
   ring(c,b.x,b.y,b.w*.5,'#233344');ring(c,b.x,b.y,b.w*.43,'#ffb648',14);continue
  }
  c.fillStyle=b.s==='rockRidge'?(map.biome==='arctic'?'#427896':'#863d27'):b.s==='trenchSandbag'?'#344860':b.s==='pineSnow'?'#357388':b.s.startsWith('tree')?'#274e30':'#202b32'
  c.fillRect(b.x-b.w/2,b.y-b.h/2,b.w,b.h)
 }
 roofSymbols(c,map)
 return canvas
}
function dispose(scene){
 if(!scene)return
 const materials=new Set(),geometries=new Set()
 scene.traverse(o=>{
  if(o.name==='surfaceWear')o.material.map.dispose()
  if(o.isInstancedMesh)o.dispose()
  if(o.material&&!sharedFinish(o.material))materials.add(o.material)
  if(o.geometry)geometries.add(o.geometry)
  if(o.shadow)o.shadow.dispose()
 })
 for(const m of materials){m.dispose();if(m.alphaTest)m.map?.dispose()}
 for(const geo of geometries)geo.dispose()
}
export function createView(field,hud,status){
 const opts={antialias:true,powerPreference:'high-performance'}
 const context=field.getContext('webgl2',opts)
 const message=text=>{status.textContent=text;status.hidden=!text}
 if(!context){
  if(typeof window==='undefined'||/Headless|jsdom|Node\.js/i.test(navigator.userAgent))return new Renderer(field)
  message('WebGL 2 不可用 · 请开启硬件加速后重新载入 / Enable WebGL 2 and reload')
  return null
 }
 const view=new TacticalView(hud,new T.WebGLRenderer({canvas:field,context,...opts}))
 field.addEventListener('webglcontextlost',e=>{
  e.preventDefault();view.lost=true
  message('图形设备重连中 · 战局暂停 / Restoring graphics')
 })
 field.addEventListener('webglcontextrestored',()=>{
  view.configure();view.resize();view.lost=false;message('')
 })
 return view
}
export class TacticalView extends Renderer{
 constructor(hud,renderer){
  super(hud)
  this.renderer=renderer;this.eye=makeCamera(1);this.focus=new T.Vector3()
  this.configure()
 }
 configure(){
  const r=this.renderer
  r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=this.raid?.map.theme.toneMappingExposure??1.1
  r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap
  this.ibl?.dispose()
  const room=new RoomEnvironment(),pmrem=new T.PMREMGenerator(r)
  this.ibl=pmrem.fromScene(room)
  room.dispose();pmrem.dispose()
  if(this.scene)this.scene.environment=this.ibl.texture
 }
 resize(){
  super.resize()
  this.renderer.setPixelRatio(this.d);this.renderer.setSize(this.w,this.h,false)
  this.eye.aspect=this.w/this.h;this.eye.updateProjectionMatrix()
 }
 begin(g){
  dispose(this.scene)
  const scene=this.scene=new T.Scene()
  const theme=g.map.theme
  scene.background=new T.Color(theme.sky)
  scene.environment=this.ibl.texture;scene.environmentIntensity=theme.environmentIntensity
  this.renderer.toneMappingExposure=theme.toneMappingExposure
  scene.fog=new T.FogExp2(theme.fog,theme.fogDensity/visionScale(g))
  const sun=this.sun=new T.DirectionalLight(theme.sun,theme.sunIntensity)
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
  Object.assign(sun.shadow.camera,{left:-26,right:26,bottom:-26,top:26,near:.5,far:105})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias=-.0004;sun.shadow.normalBias=.03
  scene.add(sun,sun.target,new T.HemisphereLight(theme.hemiSky,theme.hemiGround,theme.hemiIntensity))
  g.spatialEffects=true
  this.models=battlefield(scene,g);this.fx=new CombatFX(scene,g.map.exits)
  // Thin just the canopy pixels between the lens and the operator. Keep tree
  // shadows, distant foliage and the actual trunk collision footprint intact.
  const hero=this.heroView=new T.Vector3()
  const leaves=finish('leaves'),snow=g.map.biome==='arctic'?finish('snow'):null
  const thinCover=shader=>{
   shader.uniforms.heroView={value:hero}
   shader.fragmentShader='uniform vec3 heroView;\n'+shader.fragmentShader.replace(
    '#include <clipping_planes_fragment>',`
    #include <clipping_planes_fragment>
    if (vViewPosition.z < heroView.z - 0.25) {
     vec2 delta = vViewPosition.xy * (heroView.z / vViewPosition.z) - heroView.xy;
     float density = smoothstep(0.62, 1.55, length(delta));
     float dither = fract(dot(floor(gl_FragCoord.xy), vec2(0.754877666, 0.569840296)));
     if (dither > 0.065 + 0.935 * density) discard;
    }`)
  }
  // Only scene-owned materials may carry this camera's uniform.
  const foreground=new Map()
  scene.traverse(o=>{
   if(!o.isInstancedMesh)return
   if(o.material!==leaves&&o.material!==snow&&(g.map.id==='dam'||o.parent.name!=='static'||!o.material.isMeshStandardMaterial))return
   // Dither foreground cover around the operator, including double stacks.
   if(!foreground.has(o.material)){
    const mat=o.material.clone()
    mat.onBeforeCompile=thinCover
    foreground.set(o.material,mat)
   }
   o.material=foreground.get(o.material)
  })
  this.bags=[];this.nextBox=g.map.boxes.length;this.raid=g
  this.mini=minimap(g.map)
  this.clock=g.clock;this.focus.copy(to3(g.p))
  this.eye.position.copy(this.focus).add(offset);this.eye.lookAt(this.focus);this.eye.updateMatrixWorld()
 }
 project(p,height=0){
  const v=to3(p,height).project(this.eye)
  return [(1+v.x)*this.w*.5,(1-v.y)*this.h*.5]
 }
 anchor(p){return this.project(p,barrelY)}
 aim(g,m){
  if(!this.scene||g.overlay)return
  g.aimPoint=aimPlane(this.eye,m,this.w,this.h)
  g.p.a=angle(g.p,g.aimPoint);g.aimDistance=dist(g.p,g.aimPoint)
 }
 camera(g,m,dt){
  if(this.raid!==g)this.begin(g)
  const zoom=g.cameraZoom
  if(this.eye.zoom!==zoom){this.eye.zoom=zoom;this.eye.updateProjectionMatrix()}
  const p=g.p,lead=to3(aimPlane(this.eye,m,this.w,this.h)).sub(to3(p))
  lead.multiplyScalar(.226).clampLength(0,2.8)
  this.focus.lerp(to3(p).add(lead),1-Math.exp(-Math.min(dt,.18)*10))
  const target=this.focus.clone(),shake=g.save.reduce?0:g.shake*(1-.49*g.ads)/M
  const kick=g.kickAngle??p.a
  target.x-=shake*(.64*Math.cos(kick)+Math.sin(g.clock*156)*.56)
  target.z-=shake*(.67*Math.sin(kick)+Math.cos(g.clock*138)*.49)
  this.eye.position.copy(target).add(offset)
  this.eye.lookAt(target);this.eye.updateMatrixWorld()
  this.sun.target.position.copy(this.focus)
  this.sun.position.set(...(g.map.theme.direction??[-24,28,17])).add(this.focus)
  this.screen=this.anchor(p);this.aim(g,m)
 }
 draw(g,mouse,deathTime=0){
  const dt=Math.max(0,g.clock+deathTime-this.clock)
  this.clock=g.clock+deathTime
  this.heroView.copy(to3(g.p,1)).applyMatrix4(this.eye.matrixWorldInverse).negate()
  const emitter=this.models(dt,g.aimPoint,deathTime)
  while(this.nextBox<g.map.boxes.length)this.bags.push(droppedBag(this.scene,g.map.boxes[this.nextBox++]))
  for(const update of this.bags)update(g,dt)
  this.fx.draw(g,this.eye,dt,emitter)
  if(g.stormState==='active'||this.storm){
   const theme=g.map.theme
   this.storm=g.stormState==='active'
   const pulse=this.storm&&!g.save.reduce?Math.max(0,1-g.clock%4.6/.24):0
   this.scene.background.set(this.storm?0x161633:theme.sky)
   this.scene.fog.color.set(this.storm?0x282852:theme.fog)
   this.scene.fog.density=(this.storm?.019:theme.fogDensity)/visionScale(g)
   this.sun.intensity=theme.sunIntensity*(this.storm?.48+pulse*.58:1)
   this.renderer.toneMappingExposure=theme.toneMappingExposure*(this.storm?.78+pulse*.32:1)
  }
  this.renderer.render(this.scene,this.eye)
  this.overlay(g,mouse)
 }
 overlay(g,mouse){
  const {c,w,h,d}=this,tr=translate(g.save.lang),t=g.clock,p=g.p
  c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h)
  const {exits,lever,bossName}=g.map
  const tag=(x,y,str,color,size=13)=>{
   c.font='700 '+size+'px Arial'
   const width=c.measureText(str).width+20
   plate(c,x-width/2,y-11,width,22)
   label(c,str,x,y,size,color)
  }
  const lock=(u,x,y,col)=>{
   path(c,[[x,y-17],[x+17,y],[x,y+17],[x-17,y],[x,y-17]],col,1.8)
   tag(x+42,y,Math.round(dist(u,p)/M)+'m',col,11)
  }
  for(const z of exits){
   const [x,y]=this.project(z,2.89)
   tag(x,y,z.id+'   '+tr(z.zh,z.en),z.id==='B'&&!g.ex.gate?red:mint,15)
  }
  tag(...this.project(lever,2.43),'ϟ  '+tr(...names.lever)+'  B',g.ex.gate?mint:'#ffd467')
  for(const b of g.map.boxes)if(['safe','weapon','airdrop'].includes(b.type)&&!b.opened&&b.reveal>t)lock(b,...this.project(b,1.22),'#ffcc57')
  for(const b of [g.corpse,g.airdrop])if(b&&(b.corpseGear||b.g.list.length)&&g.near!==b)
   tag(...this.project(b,2.15),tr(...names[b.type]),b===g.corpse?'#70efff':'#ffda69')
  for(const u of g.enemies){
   if(!u.hp)continue
   const boss=u.type==='boss'
   if(u.reveal>t)lock(u,...this.project(u,1.26),red)
   if(dist(p,u)>radius(g,angle(p,u))*g.sightScale||!clear(g,p,u))continue
   const [x,y]=this.project(u,boss?2.52:2.2),width=boss?112:46
   plate(c,x-width/2,y-5,width,6,'#181b20')
   c.fillStyle=red;c.fillRect(x-width/2,y-4,width*u.hp/u.max,4)
   c.fillStyle='#72dafa';c.fillRect(x-width/2,y-8,width*Math.min(1,u.armor/(u.maxArmor||(boss?120:65))),2)
   if(u.type!=='guard'||g.guide===2)tag(x,y-23,boss?tr(...bossName):tr(...names[u.type]),boss?'#ffb458':red)
  }
  for(const f of g.fx){
   const k=1-f.t/f.max
   if(f.type==='noise'){
    const [x,y]=this.project(f,.82);c.globalAlpha=1-k;ring(c,x,y,9+18*k,'#ffaf54',2);c.globalAlpha=1
   }
   if(f.type!=='number')continue
   const [x,y]=this.project(f,f.height||1.88)
   c.save();c.translate(x+f.vx*k,y-13-f.row*23-42*k-14*Math.sin(Math.PI*k))
   const size=(f.big?23:16)*(1+Math.sin(Math.min(1,k*3)*Math.PI)*.27)
   c.globalAlpha=Math.min(1,(1-k)*4)
   c.textAlign='center';c.textBaseline='middle';c.font='900 '+size+'px Arial'
   c.lineWidth=4;c.strokeStyle='#101820';c.strokeText(f.str,0,0)
   if(f.big){c.shadowBlur=9;c.shadowColor=f.color}
   c.fillStyle=f.color;c.fillText(f.str,0,0);c.restore()
  }
  const near=g.confirmDrop?g.zone:g.near
  this.prompt=null
  if(near&&!g.overlay){
   const drop=near.id==='C'
   const str=drop?tr('确认丢弃主背包并撤离','Confirm pack loss & extract'):near===lever?tr('拉闸 · B','Power B'):tr(...(near.type==='boss'?bossName:names[near.type]))
   const [a,b]=this.project(near,near===lever||near.type==='safe'?2.62:1.79)
   c.font='700 14px Arial'
   const width=c.measureText(str).width+61
   const x=Math.max(width/2+6,Math.min(w-width/2-6,a)),y=Math.max(38,Math.min(h-38,b-34))
   this.prompt=[x,y,width]
   plate(c,x-width/2,y-18,width,36)
   plate(c,x-width/2+8,y-11,22,22,lime)
   label(c,'F',x-width/2+19,y,14,'#132222')
   label(c,str,x+14,y,14,lime)
  }
  this.screen=this.anchor(p)
  if(g.ex.id)ring(c,...this.screen,51,mint,5,-Math.PI/2,-Math.PI/2+Math.PI*2*g.ex.progress/g.zone.hold)
  const alarm=g.ex.id&&g.zone.hold-g.ex.progress<=3
  const edge=c.createRadialGradient(w/2,h/2,h*.24,w/2,h/2,Math.hypot(w,h)*.5)
  edge.addColorStop(0,'transparent')
  edge.addColorStop(1,alarm?'#08ef9aa6':g.hurt||p.hp<32?'#bf1624a6':'#08162583')
  c.fillStyle=edge;c.fillRect(0,0,w,h)
  this.hud(g,mouse,tr)
 }
}
