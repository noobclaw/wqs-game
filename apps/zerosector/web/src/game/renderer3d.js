import * as T from '../../vendor/three.module.min.js'
import {RoomEnvironment} from '../../vendor/RoomEnvironment.js'
import {trails,crossings,roofSymbols} from './terrain.js'
import {Renderer,plate,rangeMarkings} from './renderer.js'
import {battlefield,droppedBag,soldier,firearm} from './models3d.js'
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
// Reinforcements spawn after the battlefield's instance buffers have been built.
// Apply their per-part tints locally without changing the shared studio materials.
function escortModel(scene,u,g){
 const group=new T.Group(),animate=soldier(group,u,g)
 const parts=[]
 group.traverse(o=>{
  if(!o.isMesh)return
  o.material=o.material.clone()
  o.castShadow=o.receiveShadow=!o.material.isMeshBasicMaterial
  parts.push(o)
 })
 scene.add(group)
 return dt=>{
  animate(dt)
  for(const o of parts){
   if(o.flash)o.material.color.setRGB(8,8,8)
   else o.material.color.copy(o.tint)
  }
 }
}
// Keep the indoor set independent of campaign buildings, extraction rigs and NPC death poses.
// Group repeated parts into instance buffers. Only the operator buffer changes on a loadout swap.
function rangeBatch(scene,source,name){
 const root=new T.Group(),bins=new Map()
 root.name=name;scene.add(root)
 source.traverse(o=>{
  if(!o.isMesh)return
  const key=o.geometry.id+'/'+o.material.id
  if(!bins.has(key))bins.set(key,[])
  bins.get(key).push(o)
 })
 for(const parts of bins.values()){
  const {geometry,material}=parts[0]
  const mesh=new T.InstancedMesh(geometry,material,parts.length)
  mesh.frustumCulled=false
  mesh.castShadow=mesh.receiveShadow=!material.isMeshBasicMaterial
  root.add(mesh)
  for(const part of parts)part.batch=mesh
 }
 const white=new T.Color(6,6,6)
 return {
  update(){
   for(const mesh of root.children)mesh.count=0
   source.updateMatrixWorld(true)
   source.traverseVisible(o=>{
    if(!o.isMesh)return
    const mesh=o.batch,i=mesh.count++
    mesh.setMatrixAt(i,o.matrixWorld)
    mesh.setColorAt(i,o.flash?white:o.tint)
   })
   for(const mesh of root.children){
    mesh.visible=mesh.count>0
    mesh.instanceMatrix.needsUpdate=true
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
   }
  },
  remove(){
   scene.remove(root)
   for(const mesh of root.children){
    mesh.dispose()
    if(mesh.material.userData.cloak)mesh.material.dispose()
   }
  }
 }
}

function rangeModels(scene,g){
 const fixed=new T.Group(),moving=new T.Group()
 const cube=new T.BoxGeometry(),drum=new T.CylinderGeometry(.54,.54,1,24)
 const disc=new T.CircleGeometry(1,32),bag=new T.CapsuleGeometry(.42,.85,4,8)
 const glow=new T.MeshBasicMaterial({toneMapped:false}),steel=finish('steel')
 const dark=0x283949,ice=0x82ecff,gold=0xffbb41
 function part(parent,geometry,mat,color,x,y,z,w,h,d){
  const o=new T.Mesh(geometry,mat)
  o.position.set(x,y,z);o.scale.set(w,h,d);o.tint=new T.Color(color)
  parent.add(o)
  return o
 }
 const box=(parent,...args)=>part(parent,cube,...args)
 const site=g.map.sites[0]
 const center=(site.x+site.w/2)/M
 box(fixed,finish('rib',14,12),0x223443,center,-.65,30,92,.5,64)
 box(fixed,finish('concrete',10,6),0xb4c7d8,center,-.21,30,site.w/M,.42,site.h/M)
 const canvas=document.createElement('canvas')
 canvas.width=site.w;canvas.height=site.h
 const c=canvas.getContext('2d')
 c.translate(-site.x,-site.y);rangeMarkings(c)
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const paint=new T.Mesh(new T.PlaneGeometry(site.w/M,site.h/M),
  new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}))
 paint.name='surfaceWear';paint.position.set(center,.007,30);paint.rotation.x=-Math.PI/2
 scene.add(paint)
 for(const side of [-1,1]){
  const z=30+side*12.1
  box(fixed,steel,dark,center,-.09,z,38,.58,.78)
  for(let x=16;x<52;x+=4){
   box(fixed,finish('hazard'),0xffffff,x,.22,z,2,.07,.53)
   box(fixed,glow,ice,x+1.8,.22,z,1.2,.07,.12)
  }
 }
 // Painted distance ticks, firing line and recessed track guides.
 for(const y of [650,921,1000,1270]){
  box(fixed,steel,dark,1190/M,.009,y/M,25,.016,.16)
  box(fixed,glow,gold,1190/M,.02,y/M,25,.01,.034)
  for(let x=820;x<1590;x+=40)box(fixed,glow,0xc8dbda,x/M,.021,y/M+.18,.045,.01,x%200===20?.52:.22)
 }
 for(const x of [800,810])box(fixed,glow,gold,x/M,.025,30,.08,.01,19)
 for(const b of g.map.blocks){
  const x=b.x/M,z=b.y/M,w=b.w/M,d=b.h/M
  if(b.s==='trenchSandbag'){
   for(let row=0;row<4;row++)for(let i=0;i<4;i++){
    const o=part(fixed,bag,finish('fabric'),row%2?0xb09e75:0x938967,x,.17+row*.33,z-2.3+1.41*i+row%2*.39,1.24,.86,.48)
    o.rotation.x=Math.PI/2
   }
   continue
  }
  const booth=b.w===166,h=booth?1.23:z>40?1.35:2.95
  box(fixed,finish('wall',Math.max(1,w/4),1),0x8998a3,x,h/2,z,w,h,d)
  box(fixed,steel,dark,x,h,z,w+.08,.15,d+.08)
  box(fixed,glow,booth?gold:ice,x,h+.08,z,w>d?w-.2:.09,.015,w>d?.09:d-.2)
  for(let a=1;a<Math.max(w,d);a+=3){
   box(fixed,steel,dark,w>d?x-w/2+a:x,h*.5,w>d?z:z-d/2+a,w>d?.23:w+.09,h,d>w?.23:d+.09)
  }
 }
 for(const [x,y] of [[980,815],[1140,1120],[1390,960]]){
  const light=new T.SpotLight(0xebfaff,118,13,.66,.58)
  light.target.position.set(x/M,0,y/M)
  light.position.copy(light.target.position).add(new T.Vector3(-1,7,1))
  scene.add(light,light.target)
 }
 rangeBatch(scene,fixed,'range-hall').update()
 const barrels=g.map.barrels.map(b=>{
  const o=new T.Group()
  o.position.copy(to3(b));moving.add(o)
  part(o,drum,steel,0xde351b,0,.67,0,1,1.34,1)
  for(const y of [.08,.41,.97,1.32])part(o,drum,steel,dark,0,y,0,1.04,.06,1.04)
  part(o,drum,glow,gold,0,.7,0,1.01,.12,1.01)
  return ()=>o.visible=!b.dead
 })
 const targets=g.enemies.map(u=>{
  const o=new T.Group(),plate=new T.Group()
  moving.add(o);o.position.copy(to3(u));o.add(plate)
  const tint=u.level>=6?0xff7951:u.level===4?gold:u.level?ice:0xd9e8e9
  part(o,drum,steel,dark,0,.09,0,1.32,.18,1.32)
  part(o,drum,glow,tint,0,.16,0,1.33,.035,1.33)
  box(o,steel,dark,0,.52,0,.17,.83,.2)
  plate.rotation.y=-.7
  box(plate,steel,dark,0,1.19,0,.91,1.04,.26)
  box(plate,steel,0xd8e0d9,0,1.92,0,.43,.46,.3)
  box(plate,glow,tint,0,1.97,.16,.38,.084,.03)
  for(const side of [-1,1])box(plate,steel,tint,side*.5,1.46,0,.18,.49,.35)
  for(const [i,r] of [.365,.275,.165,.084].entries())
   part(plate,disc,glow,i%2?0xff432a:0xfff4cd,0,1.25,.14+i*.006,r,r,1)
  return ()=>{
   plate.visible=!!u.hp
   plate.rotation.x=u.flash>0?-.18:0
   plate.traverse(o=>{if(o.isMesh)o.flash=u.flash>0&&!g.save.reduce})
  }
 })
 const fixtures=rangeBatch(scene,moving,'range-targets')
 let rig,animate,loadout
 return dt=>{
  const key=[g.save.op,g.save.gun,g.save.sidearm].join('/')
  if(loadout!==key){
   rig?.remove()
   const parts=new T.Group()
   animate=soldier(parts,g.p,g)
   rig=rangeBatch(scene,parts,'range-operator')
   loadout=key
  }
  for(const update of barrels)update()
  for(const update of targets)update()
  fixtures.update()
  const emitter=animate(dt)
  rig.update()
  return emitter?.getWorldPosition(new T.Vector3())
 }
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
 endRange(){
  if(!this.raid?.isRange)return
  dispose(this.scene)
  this.scene=this.sun=this.models=this.raid=this.fx=null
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
  this.loadout=g.fieldGun??g.save.gun
  this.pickups=new Map()
  this.roundUnits=this.roundBatch=null
  this.initialUnits=g.arena?0:g.enemies.length
  this.escorts=[]
  // Arena squads have their own replaceable instance buffers.
  const field=g.arena?Object.assign(Object.create(g),{enemies:[]}):g.mode==='knife'?
   Object.assign(Object.create(g),{save:{...g.save,gun:g.fieldGun,sidearm:'m9'}}):g
  this.models=g.isRange?rangeModels(scene,g):battlefield(scene,field)
  this.fx=new CombatFX(scene,g.map.exits)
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
  this.mini=g.isRange?null:minimap(g.map)
  this.clock=g.clock;this.focus.copy(to3(g.p))
  if(g.isRange)this.focus.x+=5
  this.eye.zoom=this.zoomFor(g);this.eye.updateProjectionMatrix()
  this.eye.position.copy(this.focus).add(offset);this.eye.lookAt(this.focus);this.eye.updateMatrixWorld()
 }
 project(p,height=0){
  const v=to3(p,height).project(this.eye)
  return [(1+v.x)*this.w*.5,(1-v.y)*this.h*.5]
 }
 anchor(p){return this.project(p,barrelY)}
 zoomFor(g){
  return g.cameraZoom*(g.isRange?Math.min(.81,this.w/this.h*.30):1)
 }
 aim(g,m){
  if(!this.scene||g.overlay||g.touchAim)return
  g.aimPoint=aimPlane(this.eye,m,this.w,this.h)
  g.p.a=angle(g.p,g.aimPoint);g.aimDistance=dist(g.p,g.aimPoint)
 }
 camera(g,m,dt){
  if(this.raid!==g)this.begin(g)
  const zoom=this.zoomFor(g)
  if(this.eye.zoom!==zoom){this.eye.zoom=zoom;this.eye.updateProjectionMatrix()}
  const p=g.p,lead=g.touchAim?new T.Vector3(g.touchAim.x*2,0,g.touchAim.y*2):
   to3(aimPlane(this.eye,m,this.w,this.h)).sub(to3(p)).multiplyScalar(.226).clampLength(0,2.8)
  if(g.isRange)lead.multiplyScalar(.45).add(new T.Vector3(4.1,0,0))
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
 drawRound(g,dt){
  if(this.roundUnits!==g.enemies||this.roundActors.length!==g.enemies.length){
   this.roundBatch?.remove()
   const parts=new T.Group()
   this.roundUnits=g.enemies
   this.roundActors=g.enemies.map(u=>soldier(parts,u,g))
   this.roundBatch=rangeBatch(this.scene,parts,'arena-squad')
  }
  for(const animate of this.roundActors)animate(dt)
  this.roundBatch.update()
 }
 drawPickups(g){
  for(const [drop,model] of this.pickups)if(!g.groundWeapons.includes(drop)){
   model.batch.remove()
   this.pickups.delete(drop)
  }
  for(const drop of g.groundWeapons){
   if(!this.pickups.has(drop)){
    const parts=new T.Group(),{gun}=firearm(parts,drop,drop.id)
    gun.position.x=-.64
    gun.rotation.x=.95
    this.pickups.set(drop,{parts,batch:rangeBatch(this.scene,parts,'field-'+drop.id)})
   }
   const {parts,batch}=this.pickups.get(drop)
   parts.position.copy(to3(drop,.92+.1*Math.sin(g.clock*4)))
   parts.rotation.y=g.clock*.8
   batch.update()
  }
 }
 draw(g,mouse,deathTime=0){
  // The battlefield batches the operator's weapon set at creation.
  if(g.mode==='knife'&&this.loadout!==g.fieldGun)this.begin(g)
  if(g.mode==='knife')this.drawPickups(g)
  const dt=Math.max(0,g.clock+deathTime-this.clock)
  this.clock=g.clock+deathTime
  this.heroView.copy(to3(g.p,1)).applyMatrix4(this.eye.matrixWorldInverse).negate()
  const emitter=this.models(dt,g.aimPoint,deathTime)
  if(g.arena)this.drawRound(g,dt)
  else while(this.initialUnits+this.escorts.length<g.enemies.length)
   this.escorts.push(escortModel(this.scene,g.enemies[this.initialUnits+this.escorts.length],g))
  for(const update of this.escorts)update(dt)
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
  if(!g.isRange&&!g.arena)for(const z of exits){
   const [x,y]=this.project(z,2.89)
   tag(x,y,z.id+'   '+tr(z.zh,z.en),z.id==='B'&&!g.ex.gate?red:mint,15)
  }
  for(const station of [g.terminal,g.fieldShop,g.cashOut,...g.groundWeapons]){
   if(!station||station.done||station===g.near)continue
   const hack=station===g.terminal
   const title=hack?(station.started?(10-station.progress).toFixed(1)+'s':tr('🔒 破解','🔒 Hack')):
    station===g.fieldShop?tr('🛒 补给','🛒 Supply'):station===g.cashOut?tr('撤离锁利','Cash out')+' ×'+g.waveMult.toFixed(2):station.id.toUpperCase()+' Mk.II'
   tag(...this.project(station,2.08),title,hack?'#72faff':'#ffda69')
  }
  if(!g.isRange&&!g.arena)tag(...this.project(lever,2.43),'ϟ  '+tr(...names.lever)+'  B',g.ex.gate?mint:'#ffd467')
  for(const b of g.map.boxes)if(['safe','weapon','airdrop'].includes(b.type)&&!b.opened&&b.reveal>t)lock(b,...this.project(b,1.22),'#ffcc57')
  for(const b of [g.corpse,g.airdrop])if(b&&(b.corpseGear||b.g.list.length)&&g.near!==b)
   tag(...this.project(b,2.15),tr(...names[b.type]),b===g.corpse?'#70efff':'#ffda69')
  for(const u of g.enemies){
   if(!u.hp)continue
   const boss=u.type==='boss'
   if(!u.isDummy&&u.reveal>t)lock(u,...this.project(u,1.26),red)
   if(!u.isDummy&&(dist(p,u)>radius(g,angle(p,u))*g.sightScale||!clear(g,p,u)))continue
   const [x,y]=this.project(u,boss?2.52:2.2),width=boss?112:u.isDummy&&w<950?32:46
   plate(c,x-width/2,y-5,width,6,'#181b20')
   c.fillStyle=red;c.fillRect(x-width/2,y-4,width*u.hp/u.max,4)
   c.fillStyle=u.phase2?'#ffcc51':'#72dafa';c.fillRect(x-width/2,y-8,width*Math.min(1,u.armor/(u.maxArmor||(boss?120:65))),2)
   if(u.isDummy)this.tier(u,x,y)
   else if(u.hvt)tag(x,y-23,tr('👑 黄金运输官','👑 GOLDEN HVT'),'#ffda69')
   else if(u.type!=='guard'||g.guide===2)tag(x,y-23,boss?tr(...bossName):tr(...names[u.type]),boss?'#ffb458':red)
  }
  const timers=g.isRange?[]:null
  for(const f of g.fx){
   const k=1-f.t/f.max
   if(f.type==='noise'){
    const [x,y]=this.project(f,.82);c.globalAlpha=1-k;ring(c,x,y,9+18*k,'#ffaf54',2);c.globalAlpha=1
   }
   if(f.type!=='number')continue
   const [x,y]=this.project(f,f.height||1.88)
   if(f.ttk){
    // Stack simultaneous collateral kills and clear the telemetry card on narrow displays.
    const small=w<=900||h<=500
    const tx=Math.min(w-(g.touchVisible&&small?168:52),x)
    const top=tx>w-(small?210:280)?(small?150:202):78
    let ty=Math.max(top,y-51-28*k)
    while(timers.some(([a,b])=>Math.abs(tx-a)<98&&Math.abs(ty-b)<24))ty+=24
    timers.push([tx,ty])
    c.save();c.globalAlpha=Math.min(1,(1-k)*4)
    plate(c,tx-46,ty-11,92,22,'#302617f5')
    label(c,f.str,tx,ty,14,f.color)
    c.restore()
    continue
   }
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
   const str=g.promptLabel(tr)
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
  if(g.touchAim&&g.aimPoint){
   const [x,y]=this.anchor(g.aimPoint)
   mouse={x,y}
  }
  this.hud(g,mouse,tr)
 }
}
