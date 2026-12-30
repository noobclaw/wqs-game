import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from '../vendor/three.module.min.js'
import {sites,W,H} from '../src/core/map.js'
import {fresh} from '../src/core/save.js'
import {Raid} from '../src/game/engine.js'
import {travel} from '../src/game/ballistics.js'
import {guns} from '../src/core/combat.js'
import {to3,from3,aimPlane,cutaway,makeCamera} from '../src/game/space3d.js'
import {laserHit,profile,bounce,CombatFX} from '../src/game/vfx3d.js'

const raid=()=>new Raid(fresh(),new Proxy({},{get:()=>()=>{}}))
test('r170 dual canvas and separate market groups',()=>{
 assert.equal(T.REVISION,'170')
 const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8')
 assert.match(read('index.html'),/id="field3d"[\s\S]*id="hud2d"/)
 assert.match(read('src/game/ui.js'),/firearms[\s\S]*supplies/)
})
test('XZ game units and oblique ray projection round trip, including viewport corners',()=>{
 assert.deepEqual(to3({x:W,y:H},1.15).toArray(),[80,1.15,60])
 const p={x:10,y:1919}
 assert.deepEqual(from3(to3(p)),p)
 for(const [w,h] of [[1280,720],[1024,600],[390,844]]){
  const c=makeCamera(w/h)
  c.position.set(22,19.5,34);c.lookAt(22,0,17.5);c.updateMatrixWorld()
  for(const [x,y] of [[0,0],[w,h],[w*.6,h*.45],[w/2,h/2]]){
   const hit=aimPlane(c,{x,y},w,h)
   const ndc=to3(hit,1.15).project(c)
   assert.ok(Math.hypot((ndc.x+1)*w/2-x,(1-ndc.y)*h/2-y)<1e-8)
  }
 }
})
test('roofs respond independently to player and reticle and fully restore',()=>{
 const out={x:0,y:0}
 for(const site of sites.slice(1,3)){
  const [,x,y,w,h]=site,inside={x:x+w/2,y:y+h/2}
  assert.equal(cutaway(site,inside,out),true)
  assert.equal(cutaway(site,out,inside),true)
  assert.equal(cutaway(site,{x:x-1,y},out),false)
  assert.equal(cutaway(site,out,out),false)
 }
})
test('weapon dispatch uses physical muzzle, pellet, casing and shock profiles',()=>{
 for(const id of Object.keys(guns)){
  const g=raid(),w=profile(id)
  g.enemies=[];g.fire(g.p,id,0)
  assert.equal(g.fx.find(f=>f.type==='flash').id,id)
  assert.equal(g.bullets.length,['m870','saiga','aa12'].includes(id)?8:1)
  assert.equal(w.rings,id==='barrett'?10:id==='sr'?5:id==='awm'?6:0)
  assert.equal(w.hull,['m870','saiga','aa12'].includes(id)?'red':'brass')
  assert.ok(guns[id].speed/32>=48&&guns[id].speed/32<=82)
  if(id==='m870'){g.tick(.25);g.tick(.25);g.tick(.19)}
  assert.equal(g.fx.find(f=>f.type==='shell').hull,['m870','saiga','aa12'].includes(id))
 }
})
test('PEQ and bullets share nearest block, barrel and target intersections',()=>{
 const g=raid(),p=g.p,u=g.enemies[0]
 p.a=0
 g.enemies=[u];Object.assign(u,{x:p.x+180,y:p.y})
 g.map.blocks=[{x:p.x+71,y:p.y,w:2,h:20,solid:false}]
 g.map.barrels=[{x:p.x+135,y:p.y,hp:25}]
 assert.equal(laserHit(g).d,70)
 g.fire(p,'m4',0);travel(g,g.bullets[0],80)
 assert.equal(g.marks[0].x,p.x+70)
 g.map.blocks=[]
 assert.equal(laserHit(g).d,117)
 g.map.barrels[0].dead=true
 assert.equal(laserHit(g).d,162)
 u.hp=0
 assert.equal(laserHit(g).d,guns.m4.range)
})
test('gravity causes a floor rebound, then settles without tunneling',()=>{
 const p={x:0,y:.01,z:0,vx:2,vy:-3,vz:0}
 bounce(p,.016)
 assert.ok(p.y>=0&&p.vy>0&&p.vy<3&&p.vx<2)
 for(let i=0;i<160;i++){bounce(p,.016);assert.ok(p.y>=0)}
 assert.equal(p.vy,0)
})

import {TacticalView,createView} from '../src/game/renderer3d.js'
import {Base} from '../src/game/ui.js'
import {translate} from '../src/core/i18n.js'
import {Renderer} from '../src/game/renderer.js'
import {finish} from '../src/game/textures3d.js'

// Canvas methods are stubs for Node. All geometry, materials, lights, matrices,
// the combat simulation and camera projection below are the production objects.
function canvas(){
 const canvas={getContext:()=>ctx}
 const pixels=(w,h)=>({data:new Uint8ClampedArray(4*w*h)})
 const gradient=()=>({addColorStop(){}})
 const ctx=new Proxy({canvas,createImageData:pixels,getImageData:(x,y,w,h)=>pixels(w,h),
  createRadialGradient:gradient,createLinearGradient:gradient,measureText:v=>({width:v.length*10})},
  {get:(o,k)=>o[k]??(()=>{})})
 return canvas
}
test('no WebGL in Node selects the test renderer',()=>{
 assert.ok(createView({getContext:()=>null}) instanceof Renderer)
})
test('market keeps purchase ids stable across languages, slots and five tabs',()=>{
 const base=new Base(fresh())
 const expected={guns:[[0,5,31,32],[1,6,7,33,2,8,9,34,35,3,10,36,11,37,4,12,38,39]],mods:[[13,14,15,16]],gear:[[17,18,19,20,21,22,23,24,40,41,42,43,44]],rigs:[[45,46,47,48,49,50,51,52,53,54]],supplies:[[25,26,27,28,29,30]]}
 for(const lang of ['zh-Hans','en'])for(const [tab,ids] of Object.entries(expected)){
  base.marketTab=tab
  const html=base.store(translate(lang))
  assert.deepEqual([...html.matchAll(/data-act="mtab:(\w+)"/g)].map(m=>m[1]),Object.keys(expected))
  const groups=[...html.matchAll(/<section class="shop (\w+)">([\s\S]+?)<\/section>/g)]
  assert.deepEqual(groups.map(m=>m[1]),tab==='guns'?['firearms','firearms']:[tab])
  assert.deepEqual(groups.map(m=>[...m[2].matchAll(/data-act="buy(\d+)"/g)].map(x=>+x[1])),ids)
  assert.equal((html.match(/class="firearm"/g)??[]).length,tab==='guns'?22:0)
 }
})
test('actual raid scene animates cutaways, pooled muzzle lights, smoke, armor and shell meshes',t=>{
 globalThis.document={createElement:canvas}
 t.after(()=>delete globalThis.document)
 const g=raid(),mouse={x:990,y:298}
 const view=Object.assign(Object.create(TacticalView.prototype),{
  c:canvas().getContext(),w:1280,h:720,d:1,eye:makeCamera(1280/720),focus:new T.Vector3(),
  ibl:{texture:new T.Texture()},renderer:{render(scene){scene.updateMatrixWorld()}}
 })
 view.begin(g)
 for(const kind of ['slab','road','earth','wall','rib','wood','fabric','steel']){
  const mat=finish(kind)
  for(const map of [mat.map,mat.roughnessMap,mat.bumpMap]){
   assert.equal(map.anisotropy,8)
   assert.deepEqual([map.image.width,map.image.height],[512,512])
  }
 }
 view.camera(g,mouse,.016)
 const [x,y]=view.project(g.aimPoint,1.15)
 assert.ok(Math.hypot(x-mouse.x,y-mouse.y)<1e-7)
 view.draw(g,mouse)
 const roofs=view.scene.children.filter(o=>o.name.startsWith('roof:'))
 assert.equal(roofs.length,2)
 for(const [i,[,x,y,w,h]] of sites.slice(1,3).entries()){
  const aim={x:x+w/2,y:y+h/2}
  view.models(.06,aim)
  assert.ok(roofs[i].children[0].material.opacity>0&&roofs[i].children[0].material.opacity<1)
  view.models(.5,aim)
  assert.equal(roofs[i].visible,false)
  assert.equal(roofs[1-i].visible,true)
  view.models(.5,g.p)
  assert.equal(roofs[i].visible,true)
  assert.equal(roofs[i].children[0].material.opacity,1)
 }
 g.fire(g.p,'m4',g.p.a)
 view.draw(g,mouse)
 assert.equal(view.fx.lights[0].intensity,9)
 assert.equal(view.fx.lights[0].distance,10)
 assert.equal(view.fx.batches.get('shell').count,2)
 g.tick(.06);view.draw(g,mouse)
 assert.equal(view.fx.lights[0].intensity,0)
 g.key('KeyQ');g.key('KeyE');g.key('Space')
 g.tick(1/60);view.draw(g,mouse)
 assert.equal(view.fx.pool.domeenergy.used,1)
 g.tick(.25);g.tick(.2);view.draw(g,mouse)
 assert.equal(g.smoke.length,1)
 assert.equal(view.fx.pool.ballsmoke.used,34)
 const elite=g.enemies.find(u=>u.type==='elite')
 g.strike(elite,180,0,g.p)
 g.explode(g.map.barrels[3],g.p)
 view.draw(g,mouse)
 assert.ok(view.fx.lights.some(l=>l.intensity===22&&l.distance===22))
 assert.equal(view.fx.batches.get('shard').count,22)
 assert.ok(view.fx.batches.get('spark').count>=35)
 let instances=0
 view.scene.traverseVisible(o=>{
  if(!o.isInstancedMesh)return
  instances+=o.count
  assert.ok(o.instanceMatrix.array.subarray(0,o.count*16).every(Number.isFinite))
  assert.ok(o.instanceColor.array.subarray(0,o.count*3).every(Number.isFinite))
 })
 assert.ok(instances>1500)
})

test('SR shock rings follow the swept path and stop at the first obstruction',()=>{
 for(const wall of [false,true]){
  const g=raid()
  g.map.barrels=[];g.enemies=[]
  g.map.blocks=wall?[{x:g.p.x+120,y:g.p.y,w:2,h:44}]:[]
  g.fire(g.p,'sr',0)
  assert.equal(g.fx.some(e=>e.type==='mach'),false)
  g.tick(.2)
  const rings=g.fx.filter(e=>e.type==='mach')
  assert.equal(rings.length,wall?1:5)
  assert.deepEqual(rings.map(r=>r.x-g.p.x).map(n=>Math.round(n*10)),wall?[596]:[596,1616,2636,3656,4676])
 }
})
test('a long render frame cannot swallow an entire muzzle flash',()=>{
 const g=raid()
 g.enemies=[];g.tap=true;g.tick(.15)
 assert.equal(g.mag.ammo,29)
 assert.equal(g.fx.filter(f=>f.type==='flash').length,1)
 g.tick(.1)
 assert.equal(g.fx.filter(f=>f.type==='flash').length,0)
})
test('aim remains on the same screen pixel after moving through multiple simulation steps',()=>{
 const g=raid()
 const camera=makeCamera(16/9)
 camera.position.set(12,19.5,63)
 camera.lookAt(12,0,46.5);camera.updateMatrixWorld()
 const cursor={x:967,y:274}
 g.aimPoint=aimPlane(camera,cursor,1280,720)
 g.enemies=[];g.key('KeyW');g.tick(.075);g.tap=true;g.tick(1/60)
 const b=g.bullets[0]
 assert.ok(b)
 const tx=g.aimPoint.x-b.x,ty=g.aimPoint.y-b.y
 assert.ok(Math.abs(b.dx*ty-b.dy*tx)<1e-8)
 assert.ok(tx*b.dx+ty*b.dy>0)
})
test('reduced flash mode attenuates dynamic lighting without suppressing the shot',t=>{
 globalThis.document={createElement:canvas}
 t.after(()=>delete globalThis.document)
 const g=raid();g.save.reduce=true
 const fx=new CombatFX(new T.Scene())
 g.fire(g.p,'m870',0)
 fx.draw(g,makeCamera(1),0)
 assert.equal(fx.lights[0].intensity,3)
 assert.equal(g.bullets.length,8)
})

import {auto,grid,move} from '../src/core/inventory.js'
import {restore} from '../src/core/save.js'
import {AudioDesk} from '../src/game/audio.js'
import {LootPanel} from '../src/game/loot.js'

function wounded(med=0){
 const g=raid()
 g.enemies=[];g.p.hp=33;g.save.med=med
 return g
}
function stash(bin,id){
 const item={id,known:true}
 assert.ok(auto(null,bin,item))
 return item
}
function advanceRaid(g,seconds){
 while(seconds>.25){g.tick(.25);seconds-=.25}
 g.tick(seconds)
}

for(const [id,seconds,amount] of [['shot',1.15,55],['aid',1.35,30]]){
 test('Numpad3 consumes exactly the selected backpack '+id+' at completion',()=>{
  const g=wounded(),first=stash(g.pack,id),second=stash(g.pack,id)
  stash(g.pack,'bolt')
  g.key('Numpad3')
  assert.equal(g.heal,seconds)
  assert.equal(g.medCount(),2)
  g.tick(.2);const remaining=g.heal
  g.key('Digit3')
  assert.equal(g.heal,remaining)
  advanceRaid(g,seconds-.21)
  assert.equal(g.p.hp,33)
  assert.equal(g.pack.list[0],first)
  g.tick(.011)
  assert.equal(g.heal,0)
  assert.equal(g.p.hp,33+amount)
  assert.equal(g.save.med,0)
  assert.equal(g.medCount(),1)
  assert.equal(g.pack.list[0],second)
  assert.deepEqual(g.pack.list.map(i=>i.id),[id,'bolt'])
  assert.ok(g.fx.some(f=>f.type==='number'&&f.str==='+'+amount+' HP'&&f.big))
 })
}
test('medkit wins over loot, then safe syringe before pack bandage, HP caps at 100',()=>{
 const g=wounded(1)
 const aid=stash(g.pack,'aid'),shot=stash(g.safe,'shot')
 g.key('Digit3')
 assert.equal(g.heal,1.5)
 advanceRaid(g,1.49)
 assert.deepEqual([g.save.med,g.medCount(),g.p.hp],[1,3,33])
 g.tick(.02)
 assert.deepEqual([g.save.med,g.medCount(),g.p.hp],[0,2,83])
 assert.ok(g.fx.some(f=>f.type==='number'&&f.str==='+50 HP'))
 assert.equal(g.safe.list[0],shot)
 g.key('Digit3');advanceRaid(g,1.16)
 assert.deepEqual([g.p.hp,g.medCount(),g.safe.list.length],[100,1,0])
 assert.equal(g.pack.list[0],aid)
})
test('overlay blocks heal and moving the selected item out prevents free healing',()=>{
 const g=wounded(),item=stash(g.pack,'aid')
 g.open();g.key('Numpad3');assert.equal(g.heal,0)
 g.close();g.key('Digit3');assert.equal(g.heal,1.35)
 g.open()
 assert.ok(move(g.pack,g.loot.g,item,0,0))
 advanceRaid(g,1.4)
 assert.deepEqual([g.heal,g.p.hp,g.save.med],[0,33,0])
 assert.equal(g.loot.g.list[0],item)
})
for(const [key,setup,zh,en,tones] of [
 ['Digit3',{hp:100},'生命值已满','Health full',1],
 ['Digit3',{},'没有医疗物资 · 搜箱取绷带/医疗针或黑市购买','No medical supplies · Loot bandage/syringe or buy in market',2],
 ['KeyE',{},'没有烟雾弹 · 请在黑市购买','No smoke grenades · Buy in market',1],
 ['KeyQ',{cool:3.2},'技能冷却中 · 4s','Skill on cooldown · 4s',1],
 ['Space',{stamina:17},'体力不足','Not enough stamina',1],
 ['Space',{roll:.5},'闪避冷却中','Dash on cooldown',1],
 ['KeyR',{},'弹匣已满','Magazine full',1]
]){
 test(key+' rejects with sound and bilingual notice for '+en,()=>{
  const g=wounded(),calls=[]
  g.save.smoke=0;g.sound={tone:(...args)=>calls.push(args)}
  if(setup.hp)g.p.hp=setup.hp
  else Object.assign(g,setup)
  g.key(key)
  assert.deepEqual(g.message,[zh,en])
  assert.ok(g.noticeTime>0)
  assert.equal(calls.length,tones)
  assert.deepEqual([g.reload,g.heal,g.buff,g.dash,g.save.smoke],[0,0,0,0,0])
 })
}
for(const action of ['tap','Digit2','Numpad2','Numpad1']){
 test(action+' interrupts healing without spending the supply',()=>{
  const g=wounded(action==='tap'||action==='Digit2'?1:0),item=stash(g.pack,'shot')
  const med=g.save.med
  if(action==='Numpad1')g.key('Digit2')
  g.key('Digit3');assert.ok(g.heal>0)
  advanceRaid(g,g.heal-.005)
  if(action==='tap'){g.tap=true;g.tick(.016);assert.equal(g.mag.ammo,29)}
  else {g.key(action);assert.equal(g.gun,action==='Numpad1'?'m4':'m9')}
  assert.equal(g.heal,0)
  assert.deepEqual(g.message,['治疗已中断','Heal cancelled'])
  advanceRaid(g,1.6)
  assert.equal(g.pack.list[0],item)
  assert.deepEqual([g.p.hp,g.save.med],[33,med])
 })
}
test('M870 reload clears a pending pump and never ejects mid-reload',()=>{
 const g=raid()
 g.enemies=[];g.gun=g.save.gun='m870';g.weapons.m870={ammo:3,reserve:10}
 g.tap=true;g.tick(.016)
 assert.ok(g.pump>0)
 g.key('KeyR')
 assert.ok(g.reload>0)
 assert.equal(g.pump,0)
 advanceRaid(g,.7)
 assert.equal(g.fx.some(f=>f.type==='shell'),false)
})
test('recruit kit covers low funds and M9, preserving better gear and supplies',()=>{
 const s=fresh(),base=new Base(s),html=()=>base.deploy(translate('en'))
 base.render=()=>{}
 s.med=0;s.credits=2500
 assert.doesNotMatch(html(),/data-act="kit"/)
 s.credits--
 assert.match(html(),/data-act="kit"/)
 base.act('kit')
 assert.deepEqual([s.ap,s.level,s.med],[90,2,2])
 assert.doesNotMatch(html(),/data-act="kit"/)
 Object.assign(s,{gun:'m9',credits:8000,ap:0,level:0,med:4})
 assert.match(html(),/data-act="kit"/)
 base.act('kit')
 assert.deepEqual([s.ap,s.level,s.med],[50,1,4])
})
test('drag snaps to target grid cell dimensions and medical details explain key 3',t=>{
 const box=grid(5,4),pack=grid(6,5),safe=grid(2,2)
 const rect=(left,width,height)=>({left,top:0,right:left+width,bottom:height,width,height})
 const rects={box:rect(0,500,400),pack:rect(520,240,150),safe:rect(780,60,44)}
 const detail={}
 globalThis.document={getElementById:k=>k==='detail'?detail:{clientWidth:rects[k].width,getBoundingClientRect:()=>rects[k]}}
 detail.style={}
 t.after(()=>delete globalThis.document)
 const panel=Object.assign(Object.create(LootPanel.prototype),{grids:{box,pack,safe},tr:translate('en')})
 const i=stash(box,'aid')
 panel.drag={i,ghost:{style:{},classList:{toggle(){},remove(){}}}}
 for(const [x,y,g,a,j] of [[700,105,pack,4,3],[825,33,safe,1,1]]){
  panel.dragMove({clientX:x,clientY:y})
  assert.deepEqual(panel.drag.target,{g,a,j})
 }
 for(const id of ['aid','shot']){
  panel.describe({id,known:true})
  assert.match(detail.textContent,/Press 3 to heal/)
 }
})
test('HUD shows full tier armor, total heals and simultaneous extraction and healing',()=>{
 const g=wounded(),ctx=canvas().getContext(),labels=[],bars=[]
 ctx.fillText=str=>labels.push(str)
 ctx.fillRect=(x,y,w)=>{if(ctx.fillStyle==='#70bffc')bars.push(w)}
 const view={c:ctx,w:1280,h:720}
 stash(g.safe,'aid')
 Object.assign(g.p,{x:2290,y:246})
 g.key('Digit3');g.tick(.15)
 for(const [level,armor] of [[1,50],[2,90]]){
  Object.assign(g.p,{level,armor})
  Renderer.prototype.hud.call(view,g,{x:700,y:330},translate('en'))
 }
 assert.deepEqual(bars,[205,205])
 assert.ok(labels.includes('Heal 1'))
 assert.ok(labels.some(l=>String(l).includes('Healing · Bandage 1.2s')))
 assert.ok(labels.some(l=>String(l).includes('EXTRACTING')))
})
test('healing creates a foot ring, rising glow and a completion burst in the 3D scene',t=>{
 globalThis.document={createElement:canvas}
 t.after(()=>delete globalThis.document)
 const g=wounded(1),fx=new CombatFX(new T.Scene()),eye=makeCamera(1)
 g.spatialEffects=true
 fx.draw(g,eye,0)
 const idle=fx.pool.quadglow.used
 g.key('Digit3');g.tick(.1);fx.draw(g,eye,.1)
 assert.ok(fx.pool.ringenergy?.used>0)
 assert.ok(fx.pool.quadglow.used>idle)
 advanceRaid(g,1.42);fx.draw(g,eye,.02)
 assert.equal(g.heal,0)
 assert.ok(fx.pool.ringenergy.used>0)
 advanceRaid(g,1);fx.draw(g,eye,.016)
 assert.equal(fx.pool.ringenergy.used,0)
})
test('audio intensity works before first gesture and without AudioContext',()=>{
 const sound=new AudioDesk(fresh())
 for(const level of [0,1,2,1,0]){
  sound.setIntensity(level)
  assert.equal(sound.intensity,level)
 }
 sound.start();sound.mix()
})
test('only new saves get the louder music default',()=>{
 assert.equal(fresh().music,.45)
 for(const music of [0,.25,.88,1])assert.equal(restore(JSON.stringify({version:1,music})).music,music)
})
test('completed carried heal sends the floating HP number and injector cue once',()=>{
 const g=wounded(1),events=[]
 g.sound={tone(){},inject:()=>events.push('inject')}
 g.key('Digit3');advanceRaid(g,1.65)
 const popups=g.fx.filter(f=>f.type==='number')
 assert.deepEqual(popups.map(f=>f.str),['+50 HP'])
 assert.deepEqual(events,['inject'])
 assert.deepEqual([g.p.hp,g.save.med],[83,0])
})
test('raid music responds to firing, nearby living boss and extraction with a five-second release',()=>{
 const g=wounded()
 assert.equal(g.musicIntensity(),1)
 g.tap=true;g.tick(.016)
 assert.equal(g.musicIntensity(),2)
 advanceRaid(g,4.9)
 assert.equal(g.musicIntensity(),2)
 advanceRaid(g,.2)
 assert.equal(g.musicIntensity(),1)
 const boss=raid().enemies.find(u=>u.type==='boss')
 Object.assign(boss,{x:g.p.x+200,y:g.p.y});g.enemies=[boss]
 assert.equal(g.musicIntensity(),2)
 boss.hp=0;advanceRaid(g,5.1)
 assert.equal(g.musicIntensity(),1)
 Object.assign(g.p,{x:2290,y:246});g.tick(.1)
 assert.equal(g.musicIntensity(),2)
})
test('music scheduler keeps sixteenths on audio time and skips missed beats after a stall',()=>{
 const sound=new AudioDesk(fresh()),times=[]
 sound.ctx={currentTime:1,state:'running'}
 sound.scheduleStep=(step,time)=>times.push([step,time])
 sound.schedule()
 assert.ok(times.length>0&&times[0][1]>=1)
 for(let i=1;i<=300;i++){sound.ctx.currentTime=1+i*.025;sound.schedule()}
 assert.ok(times.length>=66)
 for(let i=0;i<times.length;i++){
  assert.equal(times[i][0],i%64)
  assert.ok(Math.abs(times[i][1]-times[0][1]-i*60/132/4)<1e-9)
 }
 const before=times.length
 sound.ctx.currentTime+=10;sound.schedule()
 assert.ok(times.length>before&&times.length<=before+2)
 assert.ok(times.slice(before).every(([,t])=>t>=sound.ctx.currentTime))
 sound.save.muted=true;sound.ctx.currentTime++
 const muted=times.length
 sound.schedule()
 assert.equal(times.length,muted)
})
