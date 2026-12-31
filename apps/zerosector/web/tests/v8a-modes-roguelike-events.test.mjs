import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh,restore} from '../src/core/save.js'
import {blocked,mapList} from '../src/core/map.js'
import {dist,effectiveGun} from '../src/core/combat.js'
import {bossArchetypes,crimsonRelics} from '../src/core/bosses.js'
import {translate} from '../src/core/i18n.js'
import {Raid} from '../src/game/engine.js'
import {Base} from '../src/game/ui.js'

const silent=new Proxy({},{get:()=>()=>{}})
const raid=(mode='extract',extra={})=>new Raid({...fresh(),mode,...extra},silent)
const kill=(g,u)=>g.strike(u,5000,0,g.p)
function run(g,seconds){
 for(let i=0;i<Math.round(seconds*60);i++)g.tick(1/60)
}

test('modes and records survive serialization with per-field validation',()=>{
 for(const mode of ['extract','blitz','bossrush','knife']){
  const s=restore(JSON.stringify({...fresh(),mode,bestWave:13,bestBossRush:73.24}))
  assert.deepEqual([s.mode,s.bestWave,s.bestBossRush],[mode,13,73.24])
 }
 for(const invalid of [-1,1.5,'3',null]){
  const s=restore(JSON.stringify({...fresh(),mode:'__proto__',bestWave:invalid,bestBossRush:-5}))
  assert.deepEqual([s.mode,s.bestWave,s.bestBossRush],['extract',0,0])
 }
})

test('Blitz escalates, rests, drafts, then pays uncollected orbs at the locked multiplier',()=>{
 const g=raid('blitz')
 assert.deepEqual([g.wave,g.waveMult,g.enemies.length,g.map.duration],[1,1,5,Infinity])
 assert.ok(g.enemies.every(u=>dist(g.p,u)>=380&&!blocked(g.map,u.x,u.y)))
 g.p.hp=40;g.p.armor=10;g.mag.reserve=0
 for(const u of g.enemies)kill(g,u)
 run(g,1/60)
 assert.deepEqual([g.p.hp,g.p.armor,g.mag.reserve],[40+Math.round(g.buffs.maxHp/4),33,150])
 assert.deepEqual([g.waveMult,g.save.bestWave,g.draft.length,g.overlay],[1.3,1,3,false])
 g.key('Digit6')
 Object.assign(g.p,g.map.boxes[1])
 run(g,2.75)
 assert.equal(g.wave,1)
 run(g,.05)
 assert.deepEqual([g.wave,g.enemies.length],[2,6])
 for(const u of g.enemies)kill(g,u)
 run(g,2.85)
 assert.equal(g.wave,3)
 assert.ok(g.enemies.some(u=>u.type==='boss'&&u.hp>g.map.bossStats.hp))
 for(const u of g.enemies)kill(g,u)
 run(g,.05)
 assert.deepEqual([g.waveMult,g.save.bestWave],[1.9,3])
 const earned=g.bountyEarned+g.orbs.reduce((sum,o)=>sum+o.cash,0)
 Object.assign(g.p,g.map.spawn)
 g.key('KeyF')
 assert.equal(g.result.success,true)
 assert.equal(g.save.credits,18000+Math.round(earned*1.9))
 assert.ok(g.result.secured.length)
})

import {modes,modeOrder} from '../src/core/modes.js'
import {augmentOrder,rollDraft} from '../src/core/augments.js'
import {bossAction} from '../src/game/ai.js'
import {items} from '../src/core/items.js'
import {readFileSync} from 'node:fs'
import {TacticalView} from '../src/game/renderer3d.js'
import {makeCamera} from '../src/game/space3d.js'
import * as T from '../vendor/three.module.min.js'

test('connected Blitz spawns and separate stations across every unlocked sector',()=>{
 for(const map of mapList){
  const g=raid('blitz',{map,freeSelect:true})
  assert.equal(g.enemies.length,5)
  assert.ok(g.enemies.every(u=>dist(u,g.p)>=380&&!blocked(g.map,u.x,u.y)))
  assert.equal(g.terminal,null)
  const normal=raid('extract',{map})
  for(const b of [normal.fieldShop,normal.terminal]){
   assert.ok(!blocked(normal.map,b.x,b.y))
   assert.ok(normal.map.boxes.every(o=>dist(o,b)>94))
  }
  const count=normal.enemies.length
  const {x,y}=normal.terminal
  Object.assign(normal.p,{x,y})
  normal.key('KeyF')
  assert.equal(normal.enemies.length,count+3,map)
  normal.dropSupply()
  assert.ok(dist(normal.airdrop,normal.fieldShop)>96,map)
 }
})
test('Blitz hold resets outside insertion and KIA protects XP and safe loot only',()=>{
 for(const success of [false,true]){
  const g=raid('blitz',{bestWave:9})
  for(const u of g.enemies)kill(g,u)
  run(g,1)
  assert.equal(g.save.bestWave,9)
  assert.ok(g.ex.progress>.9)
  Object.assign(g.p,{x:g.map.boxes[1].x,y:g.map.boxes[1].y})
  run(g,.1)
  assert.equal(g.ex.progress,0)
  Object.assign(g.p,g.map.spawn)
  g.safe.list.push({id:'tag'})
  g.pack.list.push({id:'chip'})
  if(!success)g.p.hp=0
  run(g,2.95)
  if(success){
   assert.ok(!g.result)
   run(g,.05)
   assert.equal(g.result.success,true)
   assert.equal(g.result.secured.length,3)
  }else{
   assert.equal(g.result.success,false)
   assert.equal(g.save.credits,18000)
   assert.deepEqual(g.save.stash,['tag'])
   assert.equal(g.save.xp,175)
  }
 }
})

test('Boss Rush native stats, cross-archetype, Apex overload, final jackpot and record',()=>{
 const g=raid('bossrush')
 const boss=()=>g.enemies.find(u=>u.type==='boss')
 const native=g.map.bossStats
 assert.equal(g.bossArchetype,bossArchetypes.dam)
 assert.deepEqual([boss().hp,boss().armor,boss().weapon],[native.hp,native.armor,native.weapon])
 assert.deepEqual(g.enemies.map(u=>u.type),['boss','guard','guard'])
 g.p.hp=40;g.p.armor=g.mag.ammo=g.mag.reserve=0
 kill(g,boss())
 assert.deepEqual([g.p.hp,g.p.armor,g.mag.ammo,g.mag.reserve,g.draft.length],[75,32,30,150,3])
 assert.equal(g.orbs.filter(o=>o.speed>0).length,6)
 g.pickAugment(g.draft.findIndex(id=>!['goldrush','lightning'].includes(id)))
 run(g,2.15);assert.equal(g.rushRound,1)
 run(g,.05);assert.equal(g.rushRound,2)
 assert.notEqual(g.bossArchetype,bossArchetypes.dam)
 assert.deepEqual([boss().hp,boss().armor],[325,150])
 assert.equal(g.enemies.filter(u=>u.type==='elite').length,2)
 kill(g,boss());assert.equal(g.draft.length,3)
 run(g,2.2)
 assert.deepEqual([g.rushRound,g.bossArchetype],[3,'apex'])
 const u=boss()
 Object.assign(u,{x:g.p.x+60,y:g.p.y,hp:u.max/2,target:g.p})
 bossAction(g,u,1/60)
 assert.ok(u.phase2&&u.bossShield>0)
 assert.equal(g.strikes.filter(b=>b.kind==='cluster').length,3)
 const before=g.bountyEarned+g.orbs.reduce((n,o)=>n+o.cash,0)
 kill(g,u)
 assert.equal(g.result.success,true)
 assert.ok(g.result.secured.some(id=>crimsonRelics.includes(id)&&items[id].tier===5))
 assert.deepEqual(g.result.secured,g.save.stash)
 assert.equal(g.save.bestBossRush,4.4)
 assert.equal(g.save.credits,18000+before+Math.round(8500*g.streakMult)+25000)
 const again=new Raid(g.save,silent)
 run(again,.5)
 for(let i=1;i<=3;i++){
  kill(again,again.enemies.find(u=>u.type==='boss'))
  if(i<3)run(again,2.2)
 }
 assert.equal(again.save.bestBossRush,4.4)
})
test('Knife protects the durable profile, uses temporary Mk.II loot and banks the +60% bonus once',()=>{
 for(const success of [true,false]){
  const gear={gun:'barrett',sidearm:'deagle',level:3,ap:124,helmet:2,rig:3,med:5,smoke:4,frag:4,stim:4,plate:4}
  const s={...fresh(),mode:'knife',...gear},g=new Raid(s,silent)
  assert.deepEqual(g.protectedGear,gear)
  assert.deepEqual([g.gun,g.mag.ammo,g.mag.reserve,g.p.level,g.p.armor,g.save.med,g.save.smoke,g.save.frag],['m9',0,0,1,50,3,2,1])
  const box=g.map.boxes.find(b=>b.type==='weapon')
  Object.assign(g.p,{x:box.x,y:box.y});g.nearby();g.key('KeyF')
  assert.equal(g.loot,box)
  assert.equal(g.groundWeapons.length,1)
  const {id}=g.groundWeapons[0]
  g.key('KeyF');g.key('KeyF')
  assert.equal(g.groundWeapons.length,0)
  assert.equal(g.gun,id)
  const stats=effectiveGun(id,{muzzle:2,mag:2,optic:2,ammo:2})
  assert.equal(g.mag.ammo,stats.mag)
  assert.equal(g.stats.damage,stats.damage)
  g.tap=true;g.tick(1/60)
  assert.equal(g.mag.ammo,stats.mag-1)
  g.open(box);g.close()
  assert.equal(g.groundWeapons.length,0)
  g.pack.list.push({id:'chip'})
  g.bountyEarned=1000
  for(const [key,value] of Object.entries(gear))assert.equal(s[key],value)
  g.finish(success);g.finish(true)
  assert.equal(g.save,s)
  for(const [key,value] of Object.entries(gear))assert.equal(s[key],value)
  assert.deepEqual(s.mods,fresh().mods)
  assert.deepEqual(s.stash,success?['chip']:[])
  assert.equal(g.result.bounty,success?1600:1000)
 }
})

function arena(){
 const g=raid()
 g.map.blocks=[];g.map.barrels=[];g.enemies=[]
 Object.assign(g.p,{x:500,y:500,a:0})
 return g
}
function target(g,x,y=0,hp=500){
 const u={x:g.p.x+x,y:g.p.y+y,type:'guard',team:1,hp,max:hp,level:0,armor:0,scavenged:[],a:0,stun:30,index:g.enemies.length}
 g.enemies.push(u)
 return u
}
test('five kills draft without pausing, selection keys, saturation and invalid picks',()=>{
 assert.equal(augmentOrder.length,8)
 const active=Object.fromEntries(augmentOrder.map(id=>[id,3]))
 assert.deepEqual(rollDraft(active),[])
 active.missile=2
 assert.deepEqual(rollDraft(active,()=>0),['missile','missile','missile'])
 const g=arena()
 for(let i=0;i<3;i++){
  for(let j=0;j<4;j++)kill(g,target(g,300))
  assert.equal(g.draft,null)
  kill(g,target(g,300))
  const id=g.draft[i],lv=g.augments[id]||0
  assert.equal(new Set(g.draft).size,3)
  assert.equal(g.overlay,false)
  const before=g.clock
  g.tick(.2)
  assert.ok(g.clock>before)
  g.pickAugment(4)
  assert.equal(g.draft.length,3)
  g.key('Digit'+(6+i))
  assert.equal(g.draft,null)
  assert.equal(g.augments[id],lv+1)
 }
 g.augments=active;g.openDraft();g.key('Digit8')
 assert.equal(g.augments.missile,3)
 assert.equal(g.openDraft(),false)
})

test('chain lightning arcs at most twice, respects range and never chains recursively',t=>{
 const g=arena(),main=target(g,90),a=target(g,130),b=target(g,160),c=target(g,180),far=target(g,311)
 g.augments.lightning=2
 a.stun=b.stun=0
 t.mock.method(Math,'random',()=>.59)
 g.strike(main,100,0,g.p)
 assert.deepEqual([main.hp,a.hp,b.hp,c.hp,far.hp],[400,455,455,500,500])
 assert.deepEqual([a.stun,b.stun],[.35,.35])
 assert.equal(g.fx.filter(f=>f.type==='lightning').length,2)
})
test('explosive impacts affect nearby targets only and ricochet redirects off a hit and a wall',t=>{
 t.mock.method(Math,'random',()=>.9)
 for(const wall of [false,true]){
  const g=arena()
  g.augments={explosive:2,ricochet:1}
  if(wall)g.map.blocks=[{x:610,y:500,w:20,h:60,solid:true}]
  else target(g,118)
  const next=target(g,70,50),far=target(g,70,150)
  g.fire(g.p,g.gun,0);run(g,.15)
  assert.equal(next.hp,500-19-25-15)
  assert.equal(far.hp,500)
  assert.equal(g.fx.filter(f=>f.type==='burst').length,2)
 }
})
test('blade wave pierces, ignites barrels and expires after 320px',()=>{
 const g=arena(),a=target(g,110),b=target(g,170),far=target(g,520)
 const barrel={x:805,y:500,hp:25}
 g.map.barrels.push(barrel)
 g.augments.bladewave=2;g.key('KeyX')
 assert.equal(g.projectiles[0].speed,980)
 run(g,.2)
 assert.deepEqual([a.hp,b.hp],[442,442])
 run(g,.15)
 assert.ok(barrel.dead)
 assert.equal(g.projectiles.length,0)
 assert.equal(far.hp,500)
})
test('missiles count trigger pulls, home and deal level-scaled splash',()=>{
 const g=arena(),a=target(g,0,200),b=target(g,30,200)
 g.augments.missile=2
 for(let i=0;i<4;i++)g.fire(g.p,g.gun,0)
 assert.equal(g.projectiles.length,0)
 g.fire(g.p,g.gun,0)
 assert.equal(g.projectiles[0].target,a)
 a.x+=40
 run(g,.45)
 assert.deepEqual([a.hp,b.hp,g.projectiles.length],[330,330,0])
})
test('berserk restores HP/AP and accelerates free fire, gold rush splits exact bonus cash',()=>{
 const g=arena()
 g.augments={berserk:2,goldrush:2}
 g.p.hp=30;g.p.armor=0
 kill(g,target(g,300))
 assert.deepEqual([g.p.hp,g.p.armor,g.berserk],[66,44,4.4])
 assert.equal(g.orbs.length,5)
 assert.equal(g.orbs.reduce((n,o)=>n+o.cash,0),1495)
 g.tap=true;g.tick(1/60)
 assert.equal(g.mag.ammo,30)
 assert.equal(g.coolShot,g.stats.rate/1.2)
 run(g,4.4);g.tap=true;g.tick(1/60)
 assert.equal(g.mag.ammo,29)
})
test('cluster splits once into three delayed grenades with independent 90px blasts',()=>{
 const g=arena(),u=target(g,230)
 g.augments.cluster=1
 g.key('KeyG');run(g,.43)
 assert.equal(g.fx.filter(f=>f.mini).length,3)
 run(g,.4);assert.equal(u.hp,320)
 run(g,.05);assert.equal(u.hp,0)
 assert.equal(g.fx.filter(f=>f.mini).length,0)
 assert.deepEqual(g.fx.filter(f=>f.type==='burst').map(f=>f.radius),[90,90,90])
})

test('hack takes ten live seconds, attracts exactly three guards, drops one safe and the exact bounty',()=>{
 const g=raid('knife',{map:'rail'}),t=g.terminal
 const units=g.enemies.length,boxes=g.map.boxes.length
 Object.assign(g.p,{x:t.x,y:t.y})
 g.nearby();g.key('KeyF')
 assert.equal(t.started,true)
 assert.equal(g.overlay,false)
 assert.equal(g.enemies.length,units+3)
 assert.ok(g.enemies.slice(-3).every(u=>u.type==='guard'&&u.heard===t&&!blocked(g.map,u.x,u.y)))
 for(const u of g.enemies)u.stun=20
 run(g,9.95)
 assert.equal(t.done,false)
 assert.equal(g.map.boxes.length,boxes)
 run(g,.05)
 assert.equal(t.progress,10)
 assert.equal(g.map.boxes.at(-1).type,'safe')
 assert.ok(dist(t,g.map.boxes.at(-1))<94)
 assert.equal(g.orbs.reduce((n,o)=>n+o.cash,0)+g.bountyEarned,23000)
 run(g,.5)
 assert.equal(g.bountyEarned,23000)
 assert.equal(g.map.boxes.length,boxes+1)
})
test('courier arrives at 42s, pays one keycard up to the cap, and escapes cleanly at A',()=>{
 for(const outcome of ['kill','capped','escape']){
  const g=raid('extract',{keycard:outcome==='capped'?5:0})
  g.enemies=[]
  run(g,41.95)
  assert.equal(g.hvt,null)
  run(g,.05)
  const u=g.hvt,n=g.map.boxes.length
  assert.deepEqual([u.hp,u.armor],[198,132])
  assert.ok(dist(u,g.map.spawn)>=520&&!blocked(g.map,u.x,u.y))
  if(outcome==='escape'){
   Object.assign(u,g.map.exits[0]);run(g,.15)
   assert.ok(u.escaped&&!u.hp)
   assert.deepEqual([g.kills,g.save.keycard,g.orbs.length,g.map.boxes.length],[0,0,0,n])
  }else{
   kill(g,u);kill(g,u)
   assert.equal(g.save.keycard,outcome==='capped'?5:1)
   assert.equal(g.orbs.filter(o=>o.speed).reduce((n,o)=>n+o.cash,0),18000)
   assert.equal(g.map.boxes.at(-1).type,'boss')
   assert.equal(g.kills,1)
  }
  run(g,.2);assert.equal(g.enemies.length,1)
 }
})
test('B and F shop purchases use only field bounty, reject overspending, and exclude the range',()=>{
 for(const mode of modeOrder){
  const g=raid(mode)
  Object.assign(g.p,{x:g.fieldShop.x,y:g.fieldShop.y})
  g.nearby();g.key('KeyF')
  assert.equal(g.fieldShopOpen,true)
  g.buyField('heal')
  assert.equal(g.bountyEarned,0)
  g.p.hp=34;g.mag.reserve=g.p.armor=0
  g.bountyEarned=12500
  g.buyField('heal')
  assert.deepEqual([g.p.hp,g.p.armor,g.mag.reserve,g.bountyEarned],[100,g.maxArmor,g.stats.mag*5,9500])
  g.key('KeyB')
  g.aimPoint={x:g.p.x+130,y:g.p.y+70}
  g.buyField('airstrike')
  assert.equal(g.bountyEarned,5000)
  assert.equal(g.strikes.length,3)
  assert.equal(dist(g.strikes[0],g.aimPoint),0)
  g.key('KeyB');g.buyField('draft')
  assert.deepEqual([g.draft.length,g.bountyEarned,g.save.credits,g.fieldShopOpen],[3,0,18000,false])
 }
 const range=new Raid(fresh(),silent,{range:true})
 range.key('KeyB')
 assert.equal(range.fieldShopOpen,false)
})

test('mode selection stays in the briefing and preserves the 1024×600 deploy grid',()=>{
 const css=readFileSync(new URL('../styles.css',import.meta.url),'utf8')
 const base=new Base(fresh())
 base.render=()=>{}
 assert.deepEqual(modeOrder,['extract','blitz','bossrush','knife'])
 for(const lang of ['en','zh-Hans'])for(const mode of modeOrder){
  base.act('mode:'+mode)
  const html=base.deploy(translate(lang))
  const [brief,aside]=html.split('<aside>')
  assert.match(brief,/class="facts"[\s\S]+class="mode-bar"[\s\S]+class="survey"/)
  assert.equal((brief.match(/data-act="mode:/g)||[]).length,4)
  assert.ok(brief.includes('class="on" data-act="mode:'+mode+'"'))
  assert.equal((html.match(/aria-pressed="true"/g)||[]).length,2)
  assert.doesNotMatch(aside,/mode-bar/)
  assert.match(aside,/data-act="start"[\s\S]+\/\/ 01<\/em>/)
  if(mode!=='extract')assert.ok(aside.includes(translate(lang)(modes[mode].zh,modes[mode].en)))
 }
 // At 600px the last grid row ends at the bottom padding of the full-height lobby.
 assert.match(css,/\.lobby\{[^}]*height:calc\(100% - var\(--bar\)\)/)
 assert.match(css,/\.lobby aside\{[^}]*grid-template-rows:auto minmax\(0,1fr\) repeat\(7,auto\)/)
 const padding=css.match(/@media\(max-height:690px\)\{\s*\.lobby aside\{padding:(\d+)px/)[1]
 assert.ok(600-Number(padding)<=594)
})

function surface(){
 const gradient=()=>({addColorStop(){}})
 const pixels=(w,h)=>({data:new Uint8ClampedArray(w*h*4)})
 const canvas={getContext:type=>type==='webgl2'?null:ctx}
 const ctx=new Proxy({canvas,createImageData:pixels,getImageData:(x,y,w,h)=>pixels(w,h),
  createRadialGradient:gradient,createLinearGradient:gradient,createConicGradient:gradient,
  measureText:v=>({width:String(v).length*8})},{get:(o,k)=>o[k]??(()=>{})})
 return canvas
}
test('TacticalView draws pickups, active hack, HVT, arcs, crescents, missile trails and replacement waves',t=>{
 globalThis.document={createElement:surface}
 t.after(()=>delete globalThis.document)
 const view=Object.assign(Object.create(TacticalView.prototype),{
  c:surface().getContext(),w:1024,h:600,d:1,eye:makeCamera(1024/600),focus:new T.Vector3(),
  ibl:{texture:new T.Texture()},renderer:{render(scene){scene.updateMatrixWorld(true)}}
 })
 const draw=g=>{
  view.draw(g,{x:550,y:290})
  let meshes=0
  view.scene.traverseVisible(o=>{
   assert.ok(o.matrixWorld.elements.every(Number.isFinite))
   if(!o.isMesh)return
   meshes++
   assert.ok(Number.isFinite(o.material.opacity))
   if(o.isInstancedMesh)assert.ok(o.instanceMatrix.array.subarray(0,o.count*16).every(Number.isFinite))
  })
  assert.ok(meshes>10)
 }
 const g=raid('knife')
 view.begin(g)
 g.clock=42;g.updateEvents(0)
 g.startHack();g.terminal.progress=4
 const box=g.map.boxes.find(b=>b.type==='weapon')
 g.open(box);g.close()
 draw(g)
 assert.equal(view.pickups.size,1)
 assert.ok(view.fx.pool.panelenergy.used===2)
 assert.equal(view.escorts.length,4)
 Object.assign(g.p,{x:box.x,y:box.y});g.key('KeyF')
 draw(g)
 assert.equal(view.pickups.size,0)
 Object.assign(g.p,g.map.spawn)
 g.augments={bladewave:1,missile:3,lightning:3}
 g.key('KeyX')
 for(let i=0;i<4;i++)g.fire(g.p,g.gun,0)
 g.updateProjectiles(.016)
 assert.equal(g.projectiles.length,2)
 g.effect('lightning',g.p,.2,{dx:132,dy:26})
 g.effect('burst',g.p,.3,{radius:76})
 draw(g)
 assert.ok(view.fx.pool.crescent120slash.used>0)
 assert.ok(view.fx.pool.lineenergy.used>=18)
 assert.ok(view.fx.pool.boltenergy.used>0)
 g.p.hp=0;g.finish(false)
 draw(g)
 const waves=raid('blitz')
 view.begin(waves);draw(waves)
 for(const u of waves.enemies)kill(waves,u)
 run(waves,2.85);draw(waves)
 assert.equal(view.roundActors.length,6)
 assert.equal(view.scene.children.filter(o=>o.name==='arena-squad').length,1)
})

test('45% field drop threshold excludes patrols and a re-opened case never duplicates a gun',t=>{
 const g=raid('knife')
 t.mock.method(Math,'random',()=>.45)
 kill(g,g.enemies.find(u=>u.type==='elite'))
 assert.equal(g.groundWeapons.length,0)
 Math.random.mock.mockImplementation(()=>.4499)
 for(const type of ['guard','elite','rival','boss'])kill(g,g.enemies.find(u=>u.hp&&u.type===type))
 assert.equal(g.groundWeapons.length,3)
 assert.equal(g.draft.length,3)
})
test('explosive piercing rounds emit exactly one burst per hit, including the final penetration',t=>{
 const g=arena()
 t.mock.method(Math,'random',()=>.9)
 g.augments.explosive=1
 for(const x of [100,220,340])target(g,x)
 g.fire(g.p,'barrett',0)
 run(g,.2)
 assert.equal(g.fx.filter(f=>f.type==='burst').length,3)
})

test('main connects selector, keyboard and shop controls to the read-only live snapshot',async t=>{
 const nodes={},events={}
 const listen=(key,f)=>events[key]=f
 const node=id=>id==='chart'?null:nodes[id]??=Object.assign(surface(),{
  style:{setProperty(){}},classList:{toggle(){},add(){},remove(){}},addEventListener(){},
  replaceChildren(){this.innerHTML=''},firstElementChild:{},lastElementChild:{}
 })
 let raw,frame
 const env={window:{addEventListener:listen},document:{documentElement:{},getElementById:node,
  querySelector:node,addEventListener:listen,createElement:surface},
  innerWidth:1024,innerHeight:600,devicePixelRatio:1,Image:class{width=192;async decode(){}},
  Path2D:class{rect(){}},requestAnimationFrame:f=>frame=f,localStorage:{getItem:()=>raw,setItem:(k,v)=>raw=v}}
 const old=new Map(Object.keys(env).map(k=>[k,globalThis[k]]))
 Object.assign(globalThis,env)
 t.after(()=>{for(const [k,v] of old)if(v===undefined)delete globalThis[k];else globalThis[k]=v})
 await import('../src/main.js?v8a')
 await new Promise(resolve=>setImmediate(resolve))
 const read=()=>JSON.parse(window.render_game_to_text())
 const click=act=>events.click({target:{closest:()=>({dataset:{act}})}})
 const press=code=>events.keydown({code,preventDefault(){}})
 assert.equal(Object.getOwnPropertyDescriptor(window,'render_game_to_text').writable,false)
 assert.equal(read().mode,'extract')
 click('mode:blitz')
 assert.equal(JSON.parse(raw).mode,'blitz')
 click('start')
 frame(performance.now()+16)
 const state=read()
 assert.deepEqual([state.mode,state.wave,state.waveMult,state.rushRound,state.enemiesAlive],['blitz',1,1,0,5])
 assert.deepEqual([state.augments,state.draft,state.terminalState,state.hvtActive,state.bestWave,state.bestBossRush],[{},null,null,false,0,0])
 state.augments.missile=3
 assert.deepEqual(read().augments,{})
 press('KeyB')
 assert.equal(read().fieldShopOpen,true)
 assert.equal(node('field-shop').hidden,false)
 assert.equal(node('draft-bar').hidden,true)
 assert.match(node('field-shop').innerHTML,/supply:airstrike/)
 click('supply')
 assert.equal(read().fieldShopOpen,false)
})
