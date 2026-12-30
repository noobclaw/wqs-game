import test from 'node:test'
import assert from 'node:assert/strict'
import {rangeWorld,rangeDummies} from '../src/core/range.js'
import {blocked,W,H} from '../src/core/map.js'
import {fresh,restore} from '../src/core/save.js'
import {guns} from '../src/core/combat.js'
import {operators} from '../src/core/operators.js'
import {skillCooldown} from '../src/core/equipment.js'
import {melees} from '../src/core/progression.js'
import {Raid} from '../src/game/engine.js'
import {trace} from '../src/game/ballistics.js'
import {clear} from '../src/game/vision.js'
import {think} from '../src/game/ai.js'

const sound=new Proxy({},{get:()=>()=>{}})
const range=(save=fresh())=>new Raid(save,sound,{range:true})
function advance(g,seconds){
 for(let i=0;i<Math.round(seconds*60);i++)g.tick(1/60)
}

test('seven fixed targets have clear lanes and the Barrett sweeps all three plates from spawn',()=>{
 const map=rangeWorld(),dummies=rangeDummies(),g=range()
 assert.deepEqual([map.W,map.H,map.spawn],[W,H,{x:780,y:960}])
 assert.deepEqual(g.enemies,dummies)
 assert.deepEqual(dummies.map(u=>[u.hp,u.armor,u.tierLabel]),[
  [200,0,'Lv.0'],[250,140,'Lv.3'],[300,140,'Lv.3'],[400,360,'Lv.6'],...[1,2,3].map(()=>[260,200,'Lv.4'])])
 assert.equal(blocked(map,g.p.x,g.p.y),false)
 for(const u of g.enemies){
  assert.ok(u.isDummy&&u.team===1&&clear(g,g.p,u)&&!blocked(map,u.x,u.y))
  think(g,u,2)
 }
 for(const b of g.map.barrels){
  const a=Math.atan2(b.y-g.p.y,b.x-g.p.x)
  assert.equal(trace(g,g.p,Math.cos(a),Math.sin(a),g.p,1000).target,b)
 }
 assert.equal(g.p.a,0)
 g.switchRangeGun('barrett')
 g.tap=true
 advance(g,.35)
 assert.equal(g.mag.ammo,4)
 assert.deepEqual(g.enemies.map(u=>u.hp),[200,250,300,400,0,0,0])
 assert.equal(g.rangeStats.totalDmg,780)
 assert.equal(g.rangeStats.hits,3)
 assert.equal(g.rangeStats.lastTtk,.01)
 assert.equal(g.orbs.length+g.map.boxes.length,0)
 assert.ok(g.fx.some(f=>f.str==='TTK 0.01s'))
 g.switchRangeOp(1);g.key('KeyV')
 advance(g,6)
 const xy=u=>[u.x,u.y]
 assert.deepEqual(g.enemies.map(xy),dummies.map(xy))
 assert.equal(g.p.hp,g.buffs.maxHp)
 assert.equal(g.bullets.length,0)
})

test('range tracks applied HP and AP, rolling DPS, crit rate, TTK, independent recovery and reset',()=>{
 const g=range(),u=g.enemies[1],b=g.map.barrels.at(-1)
 advance(g,1)
 g.strike(u,80,0,g.p,0,true)
 assert.deepEqual(g.rangeStats.samples,[{t:g.clock,dmg:80,crit:true}])
 assert.equal(g.rangeStats.dps,80)
 advance(g,1.5)
 g.strike(u,40,0,g.p)
 assert.equal(g.rangeStats.dps,80)
 assert.equal(g.rangeStats.critRate,50)
 g.strike(u,900,0,g.p,1)
 const stats=g.rangeStats
 assert.equal(stats.totalDmg,328)
 assert.equal(stats.lastHit,208)
 assert.equal(stats.critRate,33)
 assert.ok(Math.abs(stats.lastTtk-1.5)<1e-8)
 const peak=stats.peakDps
 assert.ok(peak>200)
 g.explode(b,g.p)
 advance(g,1.59)
 assert.ok(!u.hp&&b.dead)
 advance(g,.02)
 assert.deepEqual([u.hp,u.armor,u.firstHitAt,u.respawnAt],[250,140,0,0])
 assert.ok(g.fx.some(f=>f.type==='healBurst'&&f.x===u.x))
 advance(g,2.36)
 assert.deepEqual([stats.dps,stats.samples.length,stats.peakDps],[0,0,peak])
 assert.ok(b.dead)
 advance(g,.05)
 assert.equal(b.dead,false)
 g.explode(b,g.p);g.strike(u,1000,0,g.p)
 g.resetRangeTargets()
 assert.deepEqual(g.rangeStats,range().rangeStats)
 assert.ok(g.enemies.every(t=>t.hp===t.max&&t.armor===t.maxArmor))
 assert.ok(g.map.barrels.every(t=>!t.dead&&t.hp===25))
})

test('barrel recovery keeps the operator walkable and skill cooldown floors apply after gear and talents',()=>{
 const s=fresh()
 s.talents.agility=15;s.chip='overclock';s.op=5
 const g=range(s),b=g.map.barrels.at(-1)
 g.key('KeyQ')
 assert.equal(g.cool,2.5)
 g.explode(b,g.p)
 Object.assign(g.p,{x:b.x,y:b.y})
 assert.equal(blocked(g.map,g.p.x,g.p.y),false)
 advance(g,4)
 assert.equal(b.dead,false)
 assert.equal(blocked(g.map,g.p.x,g.p.y),false)
})

test('all range loadouts, skills, consumables and self-damage stay isolated even with empty stocks',()=>{
 const s={...fresh(),smoke:0,med:0,frag:0,stash:['bolt'],corpse:{map:'dam',items:['bolt']},chip:'overclock'}
 const before=JSON.stringify(s),g=range(s)
 assert.notEqual(g.save.mods,s.mods)
 assert.equal(g.guide,0)
 assert.ok(!s.ownedGuns.includes('barrett'))
 assert.equal(Object.keys(guns).length,22)
 for(const [id,w] of Object.entries(guns)){
  g.switchRangeGun(id)
  const slot=w.slot==='primary'?'gun':'sidearm'
  assert.equal(g.save[slot],id)
  assert.equal(g.gun,id)
  assert.deepEqual([g.reload,g.mag.ammo],[0,w.mag])
 }
 for(const id of Object.keys(melees)){
  g.switchRangeMelee(id);g.key('KeyX')
  assert.ok(g.fx.some(f=>f.type==='slash'&&f.id===id))
 }
 for(const op of operators){
  g.switchRangeOp(op.index)
  assert.equal(g.operator,op)
  assert.equal(g.cool+g.ultCool+g.buff+g.cloak+g.overdrive+g.bulletTime+g.overheal,0)
  for(const [key,field,ability] of [['KeyQ','cool',op.q],['KeyV','ultCool',op.v]]){
   g.key(key);g.key(key)
   assert.equal(g[field],Math.max(2.5,skillCooldown(s,ability.cd)/4))
  }
  advance(g,.5)
 }
 g.switchRangeOp(0)
 g.switchRangeGun('barrett')
 const reserve=g.mag.reserve
 for(let i=0;i<7;i++){
  g.tap=true;g.tick(.04)
  assert.equal(g.mag.ammo,4)
  g.key('KeyR')
  assert.ok(g.reload>0)
  advance(g,3)
  assert.deepEqual([g.mag.ammo,g.mag.reserve],[5,reserve])
 }
 assert.ok(g.kills>=3)
 assert.ok(g.consume('plate'))
 g.key('KeyG');g.key('KeyE')
 advance(g,.5)
 assert.ok(g.fx.some(f=>f.type==='boom'))
 assert.equal(g.smoke.length,1)
 g.strike(g.p,500,0,g.p)
 assert.equal(g.p.hp,1)
 g.key('Digit3')
 assert.ok(g.heal>0)
 advance(g,2)
 assert.equal(g.p.hp,51)
 assert.deepEqual([g.save.med,g.save.frag,g.save.smoke],[0,0,0])
 const barrel=g.map.barrels[0]
 g.explode(barrel,g.p)
 assert.ok(barrel.dead)
 advance(g,300)
 assert.ok(!g.airdrop&&!g.result&&!g.corpse)
 assert.equal(g.stormState,'clear')
 g.finish(false)
 assert.equal(JSON.stringify(s),before)
 const normal=new Raid(s,sound)
 assert.equal(normal.save,s)
 normal.switchRangeGun('barrett');normal.switchRangeOp(3);normal.switchRangeMelee('plasma')
 assert.equal(JSON.stringify(s),before)
})

import * as T from '../vendor/three.module.min.js'
import {makeCamera} from '../src/game/space3d.js'
import {TacticalView} from '../src/game/renderer3d.js'
import {images} from '../src/game/assets.js'
import {shouldShowTouch,TouchControls} from '../src/game/touch.js'
import {readFileSync} from 'node:fs'

function surface(){
 const canvas={style:{},replaceChildren(){this.innerHTML=''},firstElementChild:{},lastElementChild:{},classList:{toggle(){},remove(){}}}
 const gradient=()=>({addColorStop(){}})
 const pixels=(w,h)=>({data:new Uint8ClampedArray(w*h*4)})
 const c=new Proxy({canvas,createImageData:pixels,getImageData:(x,y,w,h)=>pixels(w,h),
  createLinearGradient:gradient,createRadialGradient:gradient,createConicGradient:gradient,
  measureText:text=>({width:String(text).length*7})},{get:(o,k)=>o[k]??(()=>{})})
 canvas.getContext=type=>type==='webgl2'?null:c
 return canvas
}

function install(t,env){
 const old=Object.keys(env).map(key=>[key,globalThis[key]])
 Object.assign(globalThis,env)
 t.after(()=>{
  for(const [key,v] of old)if(v===undefined)delete globalThis[key];else globalThis[key]=v
 })
}

test('Three.js range renders seven visible tiers, functional rigs, ammo swaps, death and rebirth across viewports',t=>{
 install(t,{document:{createElement:surface}})
 const g=range(),labels=[],c=surface().getContext(),m={x:550,y:290}
 c.fillText=(text,x,y)=>labels.push({text,x,y})
 const view=Object.assign(Object.create(TacticalView.prototype),{
  c,d:1,eye:makeCamera(1),focus:new T.Vector3(),ibl:{texture:new T.Texture()},
  renderer:{render(scene){
   scene.updateMatrixWorld(true)
   let count=0
   scene.traverseVisible(o=>{
    assert.ok(o.matrixWorld.elements.every(Number.isFinite))
    if(!o.isInstancedMesh)return
    count+=o.count
    assert.ok(o.instanceMatrix.array.subarray(0,o.count*16).every(Number.isFinite))
   })
   assert.ok(count>200)
  }}
 })
 for(const [w,h] of [[1280,720],[1024,600],[844,390]]){
  Object.assign(view,{w,h})
  view.eye.aspect=w/h
  view.begin(g)
  labels.length=0
  view.draw(g,m)
  const tiers=labels.filter(l=>/^Lv\./.test(l.text))
  assert.deepEqual(tiers.map(l=>l.text),g.enemies.map(u=>u.tierLabel))
  assert.ok(tiers.every(l=>l.y>58&&l.y<h-95&&l.x>0&&l.x<w-32))
  if(w===844){
   const [x,y]=view.project(g.enemies[3])
   assert.ok(x+15<w-12-5*44-4*4||y<h-126)
   assert.ok(tiers[1].x-tiers[0].x>=28)
  }
  assert.ok(tiers.slice(5).every((l,i)=>l.x-tiers[i+4].x>36))
  for(const title of ['RANGE / 实战靶场','实时 DPS','峰值 DPS','末次伤害','击破 TTK','暴击率','累计伤害'])
   assert.ok(labels.some(l=>l.text===title))
  assert.deepEqual(labels.filter(l=>l.y===h-59).map(l=>l.text),['Q','V','E','3','SHIFT','SPACE'])
  assert.ok(view.scene.children.some(o=>o.isSpotLight))
 }
 let rig=view.scene.getObjectByName('range-operator')
 for(const op of operators){
  g.switchRangeOp(op.index);g.key('KeyV');g.tick(.04);view.draw(g,m)
  if(op.index)assert.notEqual(view.scene.getObjectByName('range-operator').id,rig.id)
  rig=view.scene.getObjectByName('range-operator')
 }
 for(const id of Object.keys(guns)){
  g.switchRangeGun(id);view.draw(g,m)
  assert.equal(view.scene.children.filter(o=>o.name==='range-operator').length,1)
 }
 g.switchRangeGun('barrett');g.touchAim={x:1,y:0}
 g.tap=true
 view.camera(g,m,.05);g.tick(.1);view.draw(g,m)
 assert.equal(g.p.a,0)
 advance(g,.25);labels.length=0;view.draw(g,m)
 assert.equal(labels.filter(l=>l.text==='Lv.4').length,0)
 const timers=labels.filter(l=>l.text==='TTK 0.01s')
 assert.equal(timers.length,3)
 for(const [i,a] of timers.entries())for(const b of timers.slice(i+1))
  assert.ok(Math.abs(a.x-b.x)>=92||Math.abs(a.y-b.y)>=22)
 advance(g,1.55);labels.length=0;view.draw(g,m)
 assert.equal(labels.filter(l=>l.text==='Lv.4').length,3)
 let released=0
 view.scene.getObjectByName('surfaceWear').material.map.addEventListener('dispose',()=>released++)
 view.endRange()
 assert.equal(released,1)
 assert.equal(view.scene,null)
})

test('touch settings validate saved strings and auto detection is clean on desktops',()=>{
 assert.equal(fresh().touchControls,'auto')
 for(const pref of [null,false,'yes',{},['on'],undefined,1,'ON'])
  assert.equal(restore(JSON.stringify({version:1,touchControls:pref})).touchControls,'auto')
 for(const pref of ['auto','off','on']){
  assert.equal(restore(JSON.stringify({...fresh(),touchControls:pref})).touchControls,pref)
  for(const [width,maxTouchPoints,coarsePointer,auto] of [
   [1280,0,false,false],[1024,0,false,false],[901,0,false,false],[900,0,false,true],
   [844,0,false,true],[1024,2,false,true],[1280,0,true,true]
  ])assert.equal(shouldShowTouch(pref,{width,maxTouchPoints,coarsePointer}),pref==='auto'?auto:pref==='on')
 }
})

function pad(id,key){
 return {id,dataset:{touch:key},firstElementChild:{style:{}},classList:{add(){},remove(){}},
  closest(){return this},getBoundingClientRect:()=>({left:0,top:0,width:100,height:100}),
  setPointerCapture(i){this.capture=i},hasPointerCapture(i){return i===this.capture},releasePointerCapture(){this.capture=null}}
}
const pointer=(target,pointerId,clientX=50,clientY=50)=>({
 target,pointerId,clientX,clientY,pointerType:'touch',button:0,preventDefault(){}
})

test('dual pointer capture isolates analog walk, sprint, aim, firing, cancellation and overlays',()=>{
 const root={contains:()=>true},touch=new TouchControls(root),move=pad('stick-move'),aim=pad('stick-aim')
 const g=new Raid(fresh(),sound)
 const sync=(phase='raid')=>touch.sync(phase,g,'auto',{width:844})
 sync('lobby');assert.equal(root.hidden,true)
 sync();assert.equal(root.hidden,false)
 touch.down(pointer(move,2,68))
 assert.deepEqual(g.vector(),{x:.5,y:0})
 assert.equal(g.touchSprint,false)
 const start=g.p.x
 g.tick(.1)
 assert.ok(g.p.x>start&&g.p.x<start+12)
 touch.move(pointer(move,2,110))
 assert.deepEqual(g.vector(),{x:1,y:0})
 assert.equal(g.touchSprint,true)
 g.holstered=true
 touch.down(pointer(aim,5,50,41))
 assert.equal(g.holstered,false)
 assert.equal(g.firing,false)
 touch.move(pointer(aim,5,50,10))
 assert.equal(g.p.a,-Math.PI/2)
 assert.deepEqual(g.aimPoint,{x:g.p.x,y:g.p.y-280})
 assert.ok(g.firing&&g.tap)
 touch.down(pointer(move,7,50,10))
 assert.equal(move.capture,2)
 assert.equal(touch.up({pointerId:7}),false)
 g.tick(.04)
 assert.ok(g.stamina<g.buffs.maxStamina)
 assert.equal(g.aimDistance,280)
 assert.equal(g.mag.ammo,g.stats.mag-1)
 touch.up({pointerId:2,type:'pointerup'})
 assert.equal(g.vector(),null)
 assert.ok(!g.touchSprint&&g.firing&&!g.tap)
 touch.move(pointer(aim,5,80,90))
 assert.equal(g.tap,false)
 assert.ok(Math.abs(g.p.a-Math.atan2(40,30))<1e-12)
 touch.up({pointerId:5,type:'pointerup'})
 assert.equal(g.firing,false)
 assert.equal(aim.firstElementChild.style.transform,'')
 for(const key of ['Tab','KeyM']){
  touch.down(pointer(move,9,1));touch.down(pointer(aim,13,99))
  g.key(key);sync()
  assert.ok(g.overlay&&root.hidden)
  assert.equal(touch.pointers.size,0)
  assert.ok(!g.firing&&!g.tap&&!g.touchSprint&&!g.vector())
  g.close();sync()
  assert.equal(root.hidden,false)
 }
 sync('debrief');assert.equal(root.hidden,true)
 sync('range');assert.equal(root.hidden,false)
 touch.down(pointer(aim,4,1))
 touch.up({pointerId:4,type:'pointercancel'})
 assert.ok(!g.firing&&!g.tap)
})

test('all ten HTML touch actions dispatch exactly once on press including two-way swap',()=>{
 const root={contains:()=>true},touch=new TouchControls(root),g=range()
 touch.sync('range',g,'on',{})
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
 const actions=[...html.matchAll(/data-touch="([^"]+)"/g)].map(m=>m[1])
 const keys=['KeyQ','KeyV','KeyX','KeyR','Digit3','Space','KeyF','KeyE','KeyG','Swap']
 assert.deepEqual(actions.sort(),keys.sort())
 const sent=[],dispatch=g.key.bind(g)
 g.key=code=>{sent.push(code);dispatch(code)}
 for(const key of [...actions,'Swap']){
  const e=pointer(pad('',key),4)
  touch.down(e);touch.move(e);touch.up(e)
 }
 assert.deepEqual(sent,[...keys.slice(0,-1),'Digit2','Digit1'])
 assert.equal(g.gun,g.save.gun)
 assert.ok(g.cool&&g.ultCool&&g.meleeCool&&g.dash)
 assert.equal(g.fx.filter(f=>f.type==='grenade').length,2)
 assert.equal(g.keys.size,0)
})

async function boot(t){
 const nodes={},events={},fieldEvents={},writes=[]
 const listen=(key,f)=>events[key]=f
 const node=id=>id==='chart'?null:nodes[id]??=Object.assign(surface(),{
  addEventListener:(key,f)=>fieldEvents[key]=f,contains:()=>true
 })
 let frame,now
 const storage=new Map()
 install(t,{window:{addEventListener:listen},document:{
  documentElement:{},getElementById:node,querySelector:node,createElement:surface,addEventListener:listen
 },innerWidth:1280,innerHeight:720,devicePixelRatio:1,Image:class{width=192;async decode(){}},Path2D:class{rect(){}},
 requestAnimationFrame:f=>frame=f,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>{writes.push(k);storage.set(k,v)}}})
 t.after(()=>{for(const key of Object.keys(images))delete images[key]})
 await import('../src/main.js?v7b='+encodeURIComponent(t.name))
 await new Promise(resolve=>setImmediate(resolve))
 const read=()=>JSON.parse(window.render_game_to_text())
 const click=act=>events.click({target:{closest:()=>({dataset:{act}})}})
 const key=code=>{events.keydown({code,key:code.at(-1),preventDefault(){}});events.keyup({code})}
 const select=(range,value)=>events.change({target:{dataset:{range},value}})
 const step=(n=1)=>{
  now??=performance.now()
  for(let i=0;i<n;i++)frame(now+=1000/60)
 }
 return {nodes,events,fieldEvents,writes,storage,read,click,key,select,step}
}

test('main range toolbar, touch input, T, Escape, pagehide and exit leave the live save and storage byte-identical',async t=>{
 const {read,click,key,select,nodes,events,writes,storage,step}=await boot(t)
 assert.equal(Object.getOwnPropertyDescriptor(window,'render_game_to_text').writable,false)
 const original=read(),baseline=JSON.stringify([...storage]),count=writes.length
 assert.deepEqual([original.inRange,original.touchVisible,original.touchControls],[false,false,'auto'])
 assert.match(nodes.base.innerHTML,/data-act="range"/)
 click('range')
 assert.deepEqual([read().phase,read().inRange,read().touchVisible],['range',true,false])
 assert.equal(nodes['range-bar'].hidden,false)
 for(const [name,n] of [['gun',22],['op',6],['melee',4]])
  assert.equal(nodes['[data-range="'+name+'"]'].innerHTML.match(/<option/g).length,n)
 select('gun','barrett');select('op','2');select('melee','plasma')
 assert.deepEqual([read().weaponId,read().op,read().melee],['barrett',2,'plasma'])
 key('KeyV');assert.equal(read().cloaked,true)
 globalThis.innerWidth=1024;globalThis.innerHeight=600;events.resize()
 assert.equal(read().touchVisible,false)
 globalThis.innerWidth=844;globalThis.innerHeight=390;events.resize()
 assert.equal(read().touchVisible,true)
 const stick=pad('stick-aim')
 events.pointerdown(pointer(stick,8,100))
 step(3)
 events.pointerup({...pointer(stick,8),type:'pointerup'})
 step(20)
 assert.deepEqual([read().rangeDps,read().rangePeakDps,read().rangeLastTtk,read().kills],[780,780,.01,3])
 key('KeyT')
 assert.deepEqual([read().rangePeakDps,read().enemiesAlive],[0,7])
 for(const code of ['KeyE','KeyG','KeyQ','KeyX','Digit3'])key(code)
 step(36)
 click('range-reset');assert.equal(read().rangeDps,0)
 key('Escape')
 assert.deepEqual(read(),original)
 assert.ok(nodes['range-bar'].hidden&&nodes['touch-hud'].hidden)
 for(let i=0;i<10;i++){
  click('range');assert.ok(read().inRange)
  select('gun','barrett')
  if(i===0)events.pagehide()
  else click('range-exit')
  assert.deepEqual(read(),original)
 }
 assert.equal(writes.length,count)
 assert.equal(JSON.stringify([...storage]),baseline)
})

test('settings persist, both secondary entries work and raid overlays release touch controls',async t=>{
 const {read,click,key,nodes,events,storage}=await boot(t)
 click('settings')
 assert.match(nodes.overlay.innerHTML,/data-pref="touchControls"/)
 events.input({target:{dataset:{pref:'touchControls'},value:'on'}})
 assert.equal(restore(storage.get('zerosector.v1')).touchControls,'on')
 click('close')
 for(const entry of ['hideout','store']){
  click(entry)
  assert.match(nodes.base.innerHTML,/data-act="range"/)
  click('range')
  assert.equal(read().touchVisible,true)
  click('range-exit');assert.equal(read().touchVisible,false)
 }
 click('deploy');click('start')
 assert.equal(read().touchVisible,true)
 key('Tab');assert.ok(read().lootOpen&&!read().touchVisible)
 click('interact');assert.ok(read().touchVisible&&!read().lootOpen)
 key('KeyM');assert.equal(read().touchVisible,false)
 key('Escape');assert.equal(read().touchVisible,true)
 events.pagehide()
 assert.deepEqual([read().phase,read().touchVisible],['debrief',false])
})
