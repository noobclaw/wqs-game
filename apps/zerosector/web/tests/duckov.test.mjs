import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh,restore,stockLimits} from '../src/core/save.js'
import {Raid} from '../src/game/engine.js'
import {Base,report} from '../src/game/ui.js'
import {translate} from '../src/core/i18n.js'
import {auto} from '../src/core/inventory.js'
import {items,loot} from '../src/core/items.js'
import {mapList,blocked} from '../src/core/map.js'
import {think} from '../src/game/ai.js'

const silent=new Proxy({},{get:()=>()=>{}})
const raid=(map='dam',opt={})=>new Raid({...fresh(),map,...opt},silent)
const reload=s=>restore(JSON.stringify(s))

test('VIPER lobby selection survives deployment and has a separate cooldown',()=>{
 const s=fresh(),base=new Base(s)
 base.render=()=>{}
 base.act('op:viper')
 assert.equal(s.op,2)
 const g=new Raid(reload(s),silent)
 g.key('KeyQ')
 assert.deepEqual([g.save.op,g.cool,g.buff],[2,22,0])
})
test('holster is cancelled even by a rejected full magazine reload',()=>{
 const g=raid()
 g.key('KeyC')
 assert.equal(g.holstered,true)
 g.key('KeyR')
 assert.equal(g.holstered,false)
})
test('storm and air supply clock boundaries',()=>{
 const g=raid('port')
 g.enemies=[]
 for(const [time,state,air] of [[74,'clear',0],[75,'clear',1],[115,'warn',1],[127,'active',1],[151,'clear',1]]){
  g.clock=time
  g.tick(.001)
  assert.deepEqual([g.stormState,g.map.boxes.filter(b=>b.type==='airdrop').length],[state,air])
 }
})

import {build,buffs,craft,neededItems,partsValue,sellSafe,dismantleSurplus} from '../src/core/hideout.js'
import {quests,claimQuest,questReady} from '../src/core/quests.js'
import {fits} from '../src/core/inventory.js'
import {dist} from '../src/core/combat.js'
import {LootPanel} from '../src/game/loot.js'
import * as T from '../vendor/three.module.min.js'
import {soldier} from '../src/game/models3d.js'
import {TacticalView} from '../src/game/renderer3d.js'
import {makeCamera} from '../src/game/space3d.js'

const maxBase={bench:3,medbay:3,gym:3,rig:3}
function advance(g,seconds){
 for(let i=0;i<Math.round(seconds*60);i++)g.tick(1/60)
}
test('twelve upgrades are atomic and preserve duplicates outside the exact bill',()=>{
 const s=fresh()
 assert.deepEqual(buffs(s),{maxHp:100,maxStamina:100,healMul:1,sprintMul:1,appraiseMul:1,modDiscount:1,passiveIncome:0})
 const costs={
  bench:[[6000,'bolt bolt tape'],[18000,'wire wire blueprint'],[45000,'blueprint blueprint drive']],
  medbay:[[6500,'aid aid shot'],[19000,'shot shot cell'],[48000,'medbox shot shot']],
  gym:[[5500,'tape tape cell'],[17000,'fuel fuel radio'],[42000,'watch fuel fuel']],
  rig:[[8000,'wire wire cell cell'],[24000,'drive drive cell cell'],[60000,'chip drive drive']]
 }
 for(const key in costs){
  for(const [i,[credits,ids]] of costs[key].entries()){
   s.stash=['heart',...ids.split(' ')]
   s.credits=credits-1
   const before=structuredClone(s)
   assert.equal(build(s,key),false)
   assert.deepEqual(s,before)
   s.credits++
   const last=s.stash.pop()
   const partial=structuredClone(s)
   assert.equal(build(s,key),false)
   assert.deepEqual(s,partial)
   s.stash.push(last,last)
   assert.equal(build(s,key),true)
   assert.deepEqual([s.credits,s.stash,s.hideout[key]],[0,['heart',last],i+1])
   const b=buffs(s)
   if(key==='bench')assert.equal(b.modDiscount,[.9,.82,.75][i])
   if(key==='gym')assert.deepEqual([b.maxStamina,b.appraiseMul,b.sprintMul],[[115,1.15,1.05],[130,1.3,1.1],[145,1.45,1.15]][i])
   if(key==='medbay')assert.deepEqual([b.maxHp,b.healMul],[[112,.9],[125,.8],[140,.7]][i])
   if(key==='rig')assert.equal(b.passiveIncome,[3000,7500,15000][i])
  }
  assert.equal(build(s,key),false)
 }
 assert.deepEqual(reload(s).hideout,maxBase)
 assert.equal(build(s,'constructor'),false)
})
test('permanent buffs affect healing, appraisal, stamina, actual purchases and each settlement once',()=>{
 const s={...fresh(),hideout:{...maxBase},parts:67}
 const base=new Base(s)
 base.render=()=>{}
 base.act('mtab:mods');base.act('buy13')
 assert.deepEqual([s.mods.muzzle,s.credits],[1,10875])
 const g=new Raid(s,silent)
 g.enemies=[]
 assert.deepEqual([g.p.hp,g.stamina],[140,145])
 g.p.hp=101
 g.key('Digit3')
 assert.ok(Math.abs(g.heal-1.05)<1e-8)
 advance(g,1.05)
 assert.deepEqual([g.p.hp,s.med],[140,1])
 g.key('KeyF')
 advance(g,.23)
 assert.equal(g.loot.g.list[0].known,false)
 g.tick(.025)
 assert.equal(g.loot.g.list[0].known,true)
 g.finish(false);g.finish(false)
 assert.deepEqual([s.credits,s.parts,g.result.income],[25875,67,15000])
 const restored=reload(s)
 assert.deepEqual(restored.hideout,maxBase)
 assert.equal(restored.parts,67)
 new Raid(restored,silent).finish(true)
 assert.equal(restored.credits,40875)
})
test('demand follows only next levels and active deliveries. Surplus protects relics and needed duplicates',()=>{
 const s=fresh()
 assert.deepEqual(neededItems(s),new Set(['bolt','aid','shot','cell','wire','tape']))
 s.hideout.bench=1
 assert.deepEqual(neededItems(s),new Set(['blueprint','aid','shot','cell','wire','tape']))
 s.hideout={...maxBase}
 assert.equal(neededItems(s).size,0)
 s.quest=2
 assert.deepEqual(neededItems(s),new Set(['bolt','radio']))
 s.stash=['heart','bar','radio','radio','bolt','aid','watch','tag']
 assert.equal(partsValue('aid'),1)
 assert.equal(partsValue('watch'),7)
 assert.equal(dismantleSurplus(s,0),0)
 assert.equal(dismantleSurplus(s,2),0)
 assert.equal(dismantleSurplus(s,7),5)
 assert.equal(dismantleSurplus(s),8)
 assert.deepEqual([s.stash,s.parts],[['heart','bar','radio','radio','bolt'],13])
 assert.equal(sellSafe(s),342000)
 assert.deepEqual([s.credits,s.stash],[360000,['radio','radio','bolt']])
 s.quest=6
 assert.deepEqual(neededItems(s),new Set(['drive','fuel']))
 s.parts=99998
 assert.equal(dismantleSurplus(s),1)
 assert.deepEqual([s.parts,s.stash],[99999,['radio','radio']])
})
test('all five workshop outputs respect locks, stock caps, and part balances without partial consumption',()=>{
 for(const [id,level,cost,count] of [['med',1,3,2],['frag',1,3,1],['stim',1,4,1],['plate',2,5,1],['keycard',3,12,1]]){
  const s=fresh(),limit=stockLimits[id]
  s.parts=cost;s.hideout.bench=level-1;s[id]=limit-count
  assert.equal(craft(s,id),false)
  s.hideout.bench++;s.parts--
  assert.equal(craft(s,id),false)
  s.parts++;s[id]++
  assert.equal(craft(s,id),false)
  assert.equal(s.parts,cost)
  s[id]--
  assert.equal(craft(s,id),true)
  assert.deepEqual([s.parts,s[id]],[0,limit])
 }
 assert.equal(craft(fresh(),'toString'),false)
})
test('all campaign stages enforce prerequisites, consume deliveries once, and pay exact rewards after reload',()=>{
 const steps=[
  ['dam',8000,{parts:4}],['build',10000,{plate:1,parts:4}],['bolts',14000,{frag:2}],
  ['ridge',18000,{stim:2}],['mods',22000,{parts:6}],['port',26000,{keycard:1}],
  ['supply',32000,{plate:2,parts:6}],['terminal',38000,{frag:2,stim:2}],
  ['outpost',45000,{keycard:1,parts:8}],['expand',52000,{plate:2}],['refinery',62000,{parts:10}],
  ['frostline',72000,{keycard:1,stim:2}],['polar',88000,{plate:2,parts:12}],['lab',105000,{keycard:2}],['vault',180000,{parts:25}]
 ]
 let s=fresh()
 assert.equal(quests.length,15)
 for(const [i,[goal,credits,extra]] of steps.entries()){
  const id='Q-'+String(i+1).padStart(2,'0')
  assert.equal(quests[i].id,id)
  assert.equal(claimQuest(s),false)
  if(goal==='build')s.hideout.gym=1
  else if(goal==='mods')s.mods.optic=s.mods.mag=1
  else if(goal==='expand')Object.assign(s.hideout,{rig:2,bench:2})
  else if(goal==='bolts'||goal==='supply'){
   s.stash.push(goal==='bolts'?'bolt':'fuel')
   assert.equal(claimQuest(s),false)
   s.stash.push(goal==='bolts'?'bolt':'drive')
  }else s.cleared.push(goal)
  assert.equal(questReady(s),true)
  const expected=reload(s)
  expected.quest++
  expected.stash=[]
  expected.credits+=credits
  for(const k in extra)expected[k]+=extra[k]
  assert.equal(claimQuest(s,'Q-99'),false)
  assert.deepEqual(claimQuest(s,id),{credits,...extra})
  s=reload(s)
  assert.deepEqual(s,expected)
  assert.equal(claimQuest(s,id),false)
 }
 assert.equal(questReady(s),false)
 assert.equal(claimQuest(s),false)
 assert.equal(s.quest,15)
 const alt={...fresh(),quest:2,stash:['bolt','radio'],frag:8,cleared:['rail']}
 claimQuest(alt)
 assert.deepEqual([alt.stash,alt.frag,alt.quest],[['bolt'],9,3])
 assert.equal(questReady(alt),true)
})
test('invalid progression, parts, and malformed corpse data cannot enter a save',()=>{
 const s=fresh()
 for(const n of [-1,null,1.5,100000,'1',{},[1]]){
  assert.deepEqual(reload({...s,parts:n,quest:n,hideout:{gym:n,bench:n,rig:n,medbay:n}}),s)
 }
 assert.deepEqual(reload({...s,quest:16,hideout:{bench:4}}),s)
 const c={map:'dam',x:320,y:1500,level:2,ap:90,gun:'ak12',sidearm:'m9',items:['bolt']}
 for(const invalid of [{map:'__proto__'},{gun:'deagle'},{sidearm:'scar'},{level:7},{ap:91},{x:null},{y:2048},{items:['constructor']},{items:Array(13).fill('aid')}]){
  assert.equal(reload({...s,corpse:{...c,...invalid}}).corpse,null)
 }
 const map=raid().map,block=map.blocks[0]
 const snapped=reload({...s,corpse:{...c,x:block.x,y:block.y}}).corpse
 assert.ok(blocked(map,block.x,block.y))
 assert.equal(blocked(map,snapped.x,snapped.y),false)
})

test('VIPER range edges, armor rounding, independent reveal and stun timers, no movement or firing',()=>{
 const g=raid('dam',{op:2})
 const [u,v,w,dead]=g.enemies
 g.enemies=[u,v,w,dead]
 for(const [target,d,ap] of [[u,480,55],[v,520,12],[w,521,8],[dead,60,5]]){
  Object.assign(target,{x:g.p.x+d,y:g.p.y,armor:ap,cd:0,target:g.p})
 }
 dead.hp=0
 g.map.boxes=['safe','weapon','airdrop','medical','safe'].map((type,i)=>({type,x:g.p.x+(i===4?521:520),y:g.p.y}))
 g.key('KeyQ')
 assert.deepEqual([u.armor,u.stun,u.reveal,v.armor,v.stun,v.reveal,w.reveal,dead.stun],[27,3.5,6,12,undefined,6,undefined,undefined])
 assert.deepEqual(g.map.boxes.map(b=>b.reveal),[6,6,6,undefined,undefined])
 assert.equal(g.fx.find(f=>f.type==='emp').max,.85)
 assert.ok(g.fx.some(f=>f.str==='-28 EMP'))
 g.key('KeyQ')
 assert.equal(u.armor,27)
 const pos=[u.x,u.y]
 for(let i=0;i<210;i++)think(g,u,1/60)
 assert.deepEqual([u.x,u.y,u.stun,u.cd,g.bullets.length],[...pos,0,0,0])
 g.cool=0;u.armor=1;g.key('KeyQ')
 assert.equal(u.armor,0)
 assert.ok(g.fx.some(f=>f.type==='shatter'))
})
test('Act I is immune, Acts II–V pulse outdoors, both buildings and active stim prevent damage',()=>{
 for(const [i,map] of mapList.entries()){
  const g=raid(map)
  let alarms=0
  g.sound={...silent,alarm(){alarms++},tone(){},inject(){}}
  const at=t=>{g.clock=t;g.triggerStorm()}
  at(114.999)
  assert.equal(g.stormState,'clear')
  at(115);at(126.99)
  assert.equal(alarms,i<3?0:1)
  assert.equal(g.stormState,i<3?'clear':'warn')
  at(127);at(128.49)
  assert.equal(g.stormState,i<3?'clear':'active')
  assert.equal(g.p.hp,i<3?100:96)
  at(128.5)
  const hp=i<3?100:92
  assert.equal(g.p.hp,hp)
  for(const [j,b] of g.map.buildings.entries()){
   Object.assign(g.p,{x:b.x+b.w/2,y:b.y+b.h/2})
   at(130+j*1.5)
   assert.deepEqual([g.sheltered,g.p.hp],[true,hp])
  }
  Object.assign(g.p,g.map.spawn)
  g.key('Digit4');at(133)
  assert.deepEqual([g.sheltered,g.stimTime,g.p.hp],[false,8,hp])
  g.stimTime=0
  at(151)
  assert.deepEqual([g.stormState,g.p.hp],['clear',hp])
 }
})
test('75s drop is outside buildings on all sectors, with guaranteed gold, nearby AI alert and no repeat',()=>{
 for(const map of mapList){
  const g=raid(map),count=g.map.boxes.length
  g.clock=74.9;g.tick(.01)
  assert.equal(g.airdrop,null)
  g.clock=75
  g.dropSupply()
  const b=g.airdrop
  assert.deepEqual([b.type,b.g.list.length,b.opened],['airdrop',3,false])
  assert.ok(!blocked(g.map,b.x,b.y,38))
  assert.ok(!g.map.buildings.some(r=>b.x>=r.x&&b.x<=r.x+r.w&&b.y>=r.y&&b.y<=r.y+r.h))
  const near=g.enemies.filter(u=>dist(u,b)<720)
  assert.ok(near.length>0)
  for(const u of near)assert.deepEqual([u.focus,u.heard],[5,{x:b.x,y:b.y}])
  assert.ok(b.g.list.some(i=>items[i.id].tier===4))
  assert.ok(b.g.list.every(i=>!i.known&&items[i.id].tier>=3))
  g.tick(.01);g.dropSupply()
  assert.equal(g.map.boxes.at(-1),b)
  assert.equal(g.map.boxes.length,count+1)
 }
 for(const boost of [0,.349,.35,.88])assert.equal(loot('airdrop',()=>0,boost).some(id=>items[id].tier===5),boost>=.35)
})
test('KIA stores only pack and gear, F restores better gear once and opens known items',()=>{
 const g=raid('dam',{gun:'scar',sidearm:'deagle'})
 g.p.armor=63
 auto(null,g.safe,{id:'bar',known:true})
 auto(null,g.pack,{id:'watch',known:true})
 g.finish(false)
 const s=reload(g.save)
 assert.deepEqual([s.gun,s.sidearm,s.level,s.ap,s.med,s.stash],['m9','m9',0,0,0,['bar']])
 assert.deepEqual(s.corpse,{map:'dam',x:g.p.x,y:g.p.y,gun:'scar',sidearm:'deagle',level:2,ap:63,items:['watch']})
 assert.equal(new Raid({...s,map:'ridge'},silent).corpse,null)
 const next=new Raid(s,silent)
 assert.equal(next.near.type,'corpse')
 next.key('KeyF')
 assert.deepEqual([s.corpse,next.gun,s.sidearm,next.p.level,next.p.armor],[null,'scar','deagle',2,63])
 assert.equal(next.loot,next.corpse)
 assert.deepEqual(next.loot.g.list.map(i=>[i.id,i.known]),[['watch',true]])
 next.p.armor=5;next.close();next.key('KeyF')
 assert.equal(next.p.armor,5)
 next.key('KeyF');next.key('Digit2')
 assert.equal(next.mag.ammo,8)
 next.finish(false)
 assert.deepEqual([s.corpse.items,s.corpse.ap],[[],5])
})
test('corpse has space for twelve mixed footprints and never downgrades equipment',()=>{
 const items=['plate','plate','drive','plate','plate','plate','radio','plate','plate','plate','plate','plate']
 const corpse={map:'dam',x:375,y:1570,level:1,ap:20,gun:'mp5',sidearm:'m9',items}
 const g=raid('dam',{corpse,gun:'awm',sidearm:'deagle'})
 const bag=g.corpse.g
 assert.deepEqual(bag.list.map(i=>i.id),items)
 for(const i of bag.list)assert.ok(fits(bag,i,i.x,i.y))
 g.open(g.corpse)
 assert.deepEqual([g.gun,g.save.sidearm,g.p.level,g.p.armor],['awm','deagle',2,90])
})
test('a second death replaces one corpse, leaving the sector alive without recovery spends the chance',()=>{
 const g=raid()
 g.finish(false)
 const next=new Raid(g.save,silent)
 auto(null,next.pack,{id:'knife',known:true})
 next.finish(false)
 assert.deepEqual(g.save.corpse.items,['knife'])
 assert.equal(g.save.corpse.gun,'m9')
 const last=new Raid(g.save,silent)
 last.finish(true)
 assert.equal(last.save.corpse,null)
 const empty=raid('dam',{gun:'m9',level:0,ap:0})
 empty.finish(false)
 assert.equal(empty.save.corpse,null)
})
test('holster multiplies gym and stim sprint and immediately cancels on combat input',()=>{
 const run=(holster,gym)=>{
  const g=raid('dam',{hideout:{...fresh().hideout,gym}})
  g.enemies=[]
  if(holster)g.key('KeyC')
  g.key('ShiftLeft');g.key('KeyD');g.key('Digit4')
  g.tick(.05)
  return g
 }
 const base=run(false,0),gym=run(false,3),fast=run(true,3)
 assert.ok(Math.abs(gym.mx/base.mx-1.15)<1e-9)
 assert.ok(Math.abs(fast.mx/gym.mx-1.18)<1e-9)
 for(const key of ['Digit1','Digit2','KeyR','aiming','tap','firing']){
  const g=run(true,3)
  if(key in g||['aiming','tap','firing'].includes(key)){g[key]=true;g.tick(.01)}
  else g.key(key)
  assert.equal(g.holstered,false,key)
 }
})
test('bleed requires stage 2+, unarmored 22 HP loss, ticks for 8s, stops at 1 and is cured at either heal boundary',()=>{
 const hit=(map,raw,ap=0)=>{
  const g=raid(map,{ap,level:ap?2:0})
  g.enemies=[]
  g.strike(g.p,raw,0)
  return g
 }
 assert.equal(hit('dam',40).bleed,0)
 assert.equal(hit('rail',21).bleed,0)
 assert.equal(hit('ridge',60,90).bleed,0)
 const g=hit('rail',22)
 assert.equal(g.bleed,8)
 advance(g,1);assert.equal(g.p.hp,76)
 advance(g,7);assert.deepEqual([g.p.hp,g.bleed],[62,0])
 const low=hit('port',98)
 advance(low,4)
 assert.equal(low.p.hp,1)
 low.key('Digit3')
 assert.equal(low.bleed,0)
 const healing=hit('rail',22)
 healing.key('Digit3')
 assert.equal(healing.bleed,0)
 healing.strike(healing.p,22,0)
 assert.equal(healing.bleed,8)
 advance(healing,1.5)
 assert.deepEqual([healing.bleed,healing.p.hp,healing.save.med],[0,100,1])
})

import {images} from '../src/game/assets.js'
import {chart} from '../src/game/chart.js'
function canvas(){
 const result={labels:[],clientWidth:870,clientHeight:658,getContext:()=>ctx}
 const pixels=(w,h)=>({data:new Uint8ClampedArray(4*w*h)})
 const gradient=()=>({addColorStop(){}})
 const ctx=new Proxy({canvas:result,createImageData:pixels,getImageData:(x,y,w,h)=>pixels(w,h),
  createRadialGradient:gradient,createLinearGradient:gradient,createConicGradient:gradient,
  measureText:v=>({width:String(v).length*8}),fillText:s=>result.labels.push(s)},
  {get:(o,k)=>o[k]??(()=>{})})
 return result
}
test('real Three.js rig, weapon recovery, EMP dome, alert markers and storm lighting at both HUD sizes',t=>{
 globalThis.document={createElement:canvas}
 images.prop_safe={}
 globalThis.devicePixelRatio=1
 globalThis.Path2D=class{rect(){}}
 t.after(()=>{delete globalThis.document;delete globalThis.Path2D;delete globalThis.devicePixelRatio;delete images.prop_safe})
 const previous=raid('port',{op:2,gun:'awm',sidearm:'deagle'})
 previous.finish(false)
 const g=new Raid(previous.save,silent)
 const parent=new T.Group(),animate=soldier(parent,g.p,g)
 const lenses=parent.getObjectsByProperty('name','viperVisor')
 assert.deepEqual(lenses.map(o=>o.tint.getHex()),[0x56faff,0xaf74ff])
 assert.ok(parent.getObjectByName('collarBeacon').material.isMeshBasicMaterial)
 g.key('KeyC');animate(.01)
 assert.ok(parent.getObjectByName('weaponMount').rotation.z<-.6)
 g.key('KeyC')
 const hud=canvas(),mouse={x:542,y:328}
 const view=Object.assign(Object.create(TacticalView.prototype),{
  c:hud.getContext(),w:1280,h:720,d:1,eye:makeCamera(1280/720),focus:new T.Vector3(),
  ibl:{texture:new T.Texture()},renderer:{render(scene){scene.updateMatrixWorld()}}
 })
 view.begin(g);view.camera(g,mouse,.01);view.draw(g,mouse)
 assert.ok(hud.labels.includes('03   VIPER')&&hud.labels.includes('EMP脉冲'))
 assert.ok(hud.labels.includes('☠ 阵亡遗体'))
 g.clock=75;g.dropSupply()
 const map=canvas()
 chart(map,g.map,'zh-Hans',g)
 assert.ok(map.labels.includes('★ 空投箱')&&map.labels.includes('☠ 阵亡遗体'))
 g.key('KeyF');g.close()
 assert.equal(g.gun,'awm')
 g.key('KeyQ')
 g.tick(.17)
 view.draw(g,mouse)
 assert.equal(view.bags.length,1)
 assert.equal(view.fx.pool.domeenergy.used,1)
 const dome=view.fx.pool.domeenergy.list[0]
 assert.equal(dome.material.color.getHex(),0x885bff)
 assert.ok(Math.abs(dome.scale.x-3)<1e-6)
 assert.ok(hud.labels.includes('★ 空投箱'))
 view.w=1024;view.h=600
 g.save.lang='en';g.clock=115;g.triggerStorm()
 view.draw(g,mouse)
 assert.ok(hud.labels.includes('⚠ EMP storm in 12s · Take shelter indoors'))
 const base=view.sun.intensity
 g.clock=127;g.triggerStorm();view.draw(g,mouse)
 assert.ok(view.sun.intensity<base)
 assert.equal(view.scene.background.getHex(),0x161633)
 assert.ok(hud.labels.some(label=>String(label).includes('Exposed')))
 g.clock=151;g.triggerStorm();view.draw(g,mouse)
 assert.equal(view.sun.intensity,base)
 assert.equal(view.scene.fog.density,g.map.theme.fogDensity)
 assert.equal(view.scene.background.getHex(),g.map.theme.sky)
})
function element(){
 const classes=new Set()
 return {style:{setProperty(){}},innerHTML:'',append(child){child.parentElement=this},
  classList:{add:k=>classes.add(k),contains:k=>classes.has(k),remove:k=>classes.delete(k),toggle(){}}}
}
for(const lang of ['zh-Hans','en'])test(lang+' lobby, campaign, manual, debrief and hidden vs appraised demand badges',t=>{
 const nodes={}
 globalThis.document={documentElement:{},getElementById:k=>k==='chart'||k==='toast'?null:nodes[k]??=element(),
  querySelector:k=>nodes[k]??=element(),createElement:element}
 globalThis.requestAnimationFrame=()=>{}
 t.after(()=>{delete globalThis.document;delete globalThis.requestAnimationFrame})
 const tr=translate(lang),s={...fresh(),lang,stash:['bolt','aid','tag','bar']},ui=new Base(s)
 const html=()=>nodes.base.innerHTML
 ui.render()
 const nav=html().match(/<nav>(.*?)<\/nav>/)[1]
 assert.deepEqual([...nav.matchAll(/data-act="(\w+)"/g)].map(m=>m[1]),['deploy','store','hideout','ops'])
 for(const label of tr(['部署','仓库与黑市','藏身处','行动悬赏','铁壁','鹰眼','幽影'],['Deploy','Stash & market','Hideout','Operations','BASTION','HAWK','VIPER']))assert.ok(html().includes(label))
 assert.equal(html().match(/class="portrait"/g).length,6)
 assert.ok(html().includes('pbr/portrait_viper.png'))
 ui.act('op:viper');assert.ok(html().includes('EMP'))
 ui.act('store')
 const badge=tr('★ 急需','★ NEED')
 assert.equal(html().split(badge).length-1,2)
 assert.match(html(),/data-act="sell-safe"/)
 ui.act('dismantle')
 assert.deepEqual([s.parts,s.stash],[5,['bolt','aid','bar']])
 ui.act('sell-safe')
 assert.deepEqual([s.credits,s.stash],[100000,['bolt','aid']])
 ui.act('hideout')
 assert.equal(html().match(/data-act="build:/g).length,4)
 assert.equal(html().match(/data-act="craft:/g).length,5)
 assert.ok(html().includes(tr('枪匠工作台','Gunsmith Bench')))
 assert.match(html(),/class="bad">1 \/ 2/)
 s.stash.push('bolt','tape')
 ui.act('build:bench');ui.act('craft:med')
 assert.deepEqual([s.hideout.bench,s.med,s.parts],[1,4,2])
 ui.act('ops')
 assert.ok(html().includes(tr('军需官','Quartermaster')))
 assert.match(html(),/Q-01/)
 assert.match(html(),/data-act="qclaim"[^>]*disabled/)
 ui.show('manual')
 for(const name of ['G · 4 · 5',...tr(['电磁风暴','收枪疾跑','空投箱','遗体找回'],['EMP storm','Holster','Airdrop','Corpse recovery'])])
  assert.ok(nodes.overlay.innerHTML.includes(name))
 ui.modal=null
 const g=new Raid(s,silent)
 g.key('KeyF')
 const panel=new LootPanel(g),aid=g.loot.g.list[0]
 assert.equal(panel.elements.get(aid).innerHTML.includes(badge),false)
 g.enemies=[];advance(g,.36);panel.paint()
 assert.equal(panel.elements.get(aid).innerHTML.includes(badge),true)
 g.finish(true);report(g)
 assert.ok(html().includes(tr('主线任务可领奖','Main quest ready')))
 ui.act('ops')
 assert.match(html(),/class="ready"/)
 ui.act('qclaim')
 assert.deepEqual([s.quest,s.parts,s.credits],[1,6,102000])
 assert.match(html(),/Q-02/)
 s.hideout.rig=2
 const kia=new Raid(s,silent)
 kia.finish(false);report(kia)
 assert.ok(html().includes(tr('矿机产币','Rig mined')+' +₡7,500'))
 assert.ok(html().includes(tr('遗体包已留在 S-01','Remains in S-01')))
})

test('input handlers expose read-only V5-C state, persist VIPER and cancel holster on both mouse buttons',async t=>{
 const handlers={},nodes={},data=new Map()
 const listen=(type,fn)=>handlers[type]=fn
 function getElementById(id){
  if(id==='chart')return null
  if(!nodes[id]){
   const el=canvas(),ctx=el.getContext()
   nodes[id]=Object.assign(el,element(),{getContext:type=>type==='webgl2'?null:ctx,addEventListener:listen,
    firstElementChild:{},lastElementChild:{},replaceChildren(){this.innerHTML=''}})
  }
  return nodes[id]
 }
 const env={window:{addEventListener:listen},document:{documentElement:{},getElementById,createElement:canvas,addEventListener:listen},
  localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)},Image:class{async decode(){}},
  innerWidth:1024,innerHeight:600,devicePixelRatio:1,requestAnimationFrame(){}}
 const old=new Map(Object.keys(env).map(k=>[k,globalThis[k]]))
 Object.assign(globalThis,env)
 t.after(()=>{
  for(const [key,v] of old)if(v===undefined)delete globalThis[key];else globalThis[key]=v
  for(const key of Object.keys(images))delete images[key]
 })
 await import('../src/main.js?v5c')
 await new Promise(resolve=>setImmediate(resolve))
 const click=act=>handlers.click({target:{closest:()=>({dataset:{act}})}})
 const read=()=>JSON.parse(window.render_game_to_text())
 assert.equal(Object.getOwnPropertyDescriptor(window,'render_game_to_text').writable,false)
 click('op:viper')
 assert.equal(JSON.parse(data.get('zerosector.v1')).op,2)
 click('start')
 const state=read()
 assert.deepEqual([state.phase,state.op,state.holstered,state.bleed,state.storm,state.sheltered,state.airdropActive,
  state.corpseActive,state.parts,state.quest],['raid',2,false,0,'clear',false,false,false,0,0])
 for(const button of [2,0]){
  for(const repeat of [false,true])handlers.keydown({code:'KeyC',key:'c',repeat,preventDefault(){}})
  assert.equal(read().holstered,true)
  handlers.pointerdown({button,clientX:560,clientY:240})
  assert.equal(read().holstered,false)
  handlers.pointerup({button})
 }
 handlers.pagehide()
 assert.equal(read().phase,'debrief')
 click('start')
 assert.equal(read().corpseActive,true)
})
