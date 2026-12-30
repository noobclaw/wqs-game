import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh,restore} from '../src/core/save.js'
import {Raid} from '../src/game/engine.js'
import {mapList} from '../src/core/map.js'
import {guns,damage} from '../src/core/combat.js'
import {maxArmor} from '../src/core/equipment.js'
import {items,appraiseTime} from '../src/core/items.js'
import {blocked} from '../src/core/map.js'
import {translate} from '../src/core/i18n.js'
import {rankInfo,xpForLevel,talentDefs,talentCost,upgradeTalent,talentBonuses,combatPower,melees,meleeOrder} from '../src/core/progression.js'
import {bossArchetypes,bossIntervals} from '../src/core/bosses.js'
import {bossAction,think} from '../src/game/ai.js'
import {Base,report,debriefAction} from '../src/game/ui.js'
import {files,images} from '../src/game/assets.js'
import * as T from '../vendor/three.module.min.js'
import {Renderer} from '../src/game/renderer.js'
import {TacticalView} from '../src/game/renderer3d.js'
import {makeCamera} from '../src/game/space3d.js'
import {CombatFX} from '../src/game/vfx3d.js'

const silent=new Proxy({},{get:()=>()=>{}})
const raid=(s=fresh())=>new Raid(s,silent)
test('first clear unlocks once, replay keeps progression and final sector ends the route',()=>{
 const s=fresh()
 for(const [i,map] of mapList.entries()){
  s.map=map
  for(const first of [true,false]){
   const g=raid(s)
   g.finish(true)
   assert.equal(g.result.nextSector,first?mapList[i+1]:undefined)
   assert.equal(g.result.nextStage,mapList[i+1]??null)
  }
 }
})


const roundTrip=s=>restore(JSON.stringify(s))
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,actual+' != '+expected)
function arena(s=fresh()){
 const g=raid(s)
 g.map.blocks=[];g.map.barrels=[];g.map.water=[];g.enemies=[]
 return g
}
function target(g,x=50,type='guard',hp=100){
 const u={type,x:g.p.x+x,y:g.p.y,hp,max:hp,armor:0,a:Math.PI,team:1,level:2,scavenged:[],stun:20}
 g.enemies.push(u)
 return u
}
function advance(g,seconds){
 for(let i=0;i<Math.round(seconds*60);i++)g.tick(1/60)
}
test('rank uses cumulative XP, caps at 99 and leaves fresh equipment exactly neutral',()=>{
 const s=fresh(),g=raid(s)
 assert.deepEqual(rankInfo(0),{level:1,xp:0,into:0,needed:250,progress:0,dmgBonus:0,bountyBonus:0})
 assert.equal(rankInfo(249).level,1)
 assert.deepEqual(rankInfo(250),{level:2,xp:250,into:0,needed:490,progress:0,dmgBonus:.02,bountyBonus:.03})
 assert.equal(rankInfo(495).progress,.5)
 assert.equal(rankInfo(740).level,3)
 assert.equal(rankInfo(xpForLevel(98)+1e6).level,99)
 assert.equal(rankInfo(xpForLevel(98)).progress,1)
 assert.deepEqual(talentBonuses(s),{dmgMul:1,rateMul:1,reloadMul:1,critBonus:0,critMultAdd:0,bonusHp:0,bonusAp:0,
  bountyMul:1,sellMul:1,appraiseMul:1,speedMul:1,cdMul:1,magnetRadius:160})
 assert.equal(g.stats,guns.m4)
 assert.deepEqual([g.p.hp,g.maxArmor,g.buffs.appraiseMul],[100,90,1])
 g.finish(true);g.finish(true)
 assert.deepEqual([s.credits,s.xp,g.result.bounty,g.result.xpGain],[18000,180,0,180])
})
const costs={firepower:2500,tempo:2800,precision:3000,vitality:2400,greed:2200,agility:2600}
for(const [id,base] of Object.entries(costs))test(id+' has 15 paid upgrades, monotonic power and no overdraft',()=>{
 const s=fresh()
 assert.equal(talentDefs[id].base,base)
 for(let lv=0;lv<15;lv++){
  const cost=Math.round(base*1.48**lv/100)*100,cp=combatPower(s)
  assert.equal(talentCost(id,lv),cost)
  s.credits=cost-1
  assert.equal(upgradeTalent(s,id),false)
  assert.equal(s.talents[id],lv)
  s.credits=cost
  assert.equal(upgradeTalent(s,id),true)
  assert.equal(s.credits,0)
  assert.ok(Number.isInteger(combatPower(s))&&combatPower(s)>cp)
  if(id==='vitality')assert.equal(s.ap,90+15*(lv+1))
 }
 s.credits=1e8
 assert.equal(upgradeTalent(s,id),false)
 assert.deepEqual([s.credits,s.talents[id]],[1e8,15])
 assert.deepEqual(roundTrip(s),s)
})
test('malformed ownership, talents, XP and unowned melee are sanitized',()=>{
 const s=roundTrip({version:1,talents:{precision:3,tempo:1.5,agility:16,greed:-2,vitality:'1',other:2},xp:-35,
  ownedGuns:['toString','sr','sr',3,{},'__proto__'],ownedMelees:['constructor','katana','katana'],melee:'plasma'})
 assert.deepEqual(s.ownedGuns,['m4','m9','sr'])
 assert.deepEqual(s.ownedMelees,['knife','katana'])
 assert.deepEqual(s.talents,{...fresh().talents,precision:3})
 assert.deepEqual([s.xp,s.melee],[0,'knife'])
 assert.equal(upgradeTalent(s,'__proto__'),false)
 assert.deepEqual(roundTrip({version:1,xp:1.5,talents:null,ownedGuns:3,ownedMelees:{}}),fresh())
})
test('live weapon damage, crit threshold, interval, reload, movement, Q/V, appraisal and HP/AP',t=>{
 const s=fresh()
 for(const id of Object.keys(costs))assert.ok(upgradeTalent(s,id))
 s.xp=250
 const g=arena(s),u=target(g,100),base=arena()
 t.mock.method(Math,'random',()=>.17)
 assert.deepEqual([g.p.hp,g.p.armor,maxArmor(s)],[115,105,105])
 g.tap=true;g.tick(1/60)
 near(g.coolShot,guns.m4.rate/1.05)
 advance(g,.1)
 assert.equal(u.hp,100-Math.round(31*1.1*2.12))
 g.key('KeyR')
 near(g.reload,guns.m4.reload*.965*.78)
 for(const game of [g,base]){
  game.key('KeyD');advance(game,.2)
  game.key('KeyQ');game.key('KeyV')
  game.open(game.map.boxes[0]);game.tick(.05)
 }
 near(g.mx,base.mx*1.025)
 near(g.cool+.05,(base.cool+.05)*.97)
 near(g.ultCool+.05,(base.ultCool+.05)*.97)
 near(g.loot.g.list[0].progress,.05*1.1/appraiseTime(items.aid.tier))
 g.strike(u,200,0,g.p)
 assert.equal(g.orbs[0].cash,Math.round(650*1.21))
})
test('rolling 5.5s streak, bounty curve, expiration and extraction collect distant orbs exactly once',()=>{
 const g=arena()
 for(const [i,name] of [null,'DOUBLE KILL','TRIPLE KILL','RAMPAGE','UNSTOPPABLE','UNSTOPPABLE'].entries()){
  const u=target(g,350)
  g.strike(u,120,0,g.p);g.strike(u,120,0,g.p)
  assert.equal(g.streakCount,i+1)
  assert.equal(g.killBanner?.en??null,name)
  assert.equal(g.orbs[i].cash,Math.round(650*Math.min(2,1+i*.25)))
  assert.equal(g.orbs[i].xp,35)
 }
 advance(g,2.2)
 assert.equal(g.killBanner,null)
 assert.equal(g.bountyEarned,0)
 advance(g,3.3)
 assert.equal(g.streakCount,0)
 g.strike(target(g,350,'boss'),150,0,g.p)
 assert.equal(g.killBanner.en,'BOSS SLAIN')
 assert.equal(g.orbs.at(-1).cash,8500)
 const sum=g.orbs.reduce((n,o)=>n+o.cash,0)
 g.finish(true)
 assert.deepEqual([g.orbs.length,g.result.bounty,g.save.credits,g.result.xpGain],[0,sum,18000+sum,710])
 assert.deepEqual([g.result.levelBefore,g.result.levelAfter],[1,2])
})
test('magnet accelerates up to 620, KIA retains collected XP/cash only and all permanent upgrades',()=>{
 const s=fresh(),base=new Base(s)
 base.render=()=>{}
 s.credits=150000
 base.act('buy39');base.act('mtab:rigs');base.act('melee:katana')
 base.act('talent:agility')
 const wallet=s.credits,g=arena(s)
 for(const x of [194,196])g.strike(target(g,x,'elite'),160,0,g.p)
 g.tick(.1)
 assert.ok(g.orbs[0].x<g.p.x+194)
 assert.equal(g.orbs[1].x,g.p.x+196)
 g.tick(.1)
 assert.equal(g.orbs[0].speed,620)
 advance(g,.35)
 assert.deepEqual([g.bountyEarned,g.xpEarned,g.orbs.length],[1400,75,1])
 assert.ok(g.fx.some(f=>f.str==='+₡1400'))
 g.finish(false)
 const saved=roundTrip(s)
 assert.deepEqual([saved.credits,saved.xp,saved.gun,saved.talents.agility,saved.melee],[wallet+1400,75,'m9',1,'katana'])
 assert.deepEqual(saved.ownedGuns,['m4','m9','barrett'])
 assert.deepEqual(saved.ownedMelees,['knife','katana'])
 assert.match(base.deploy(translate('en')),/reissue-best/)
 base.act('reissue-best')
 assert.equal(s.gun,'barrett')
 base.act('mtab:guns');base.act('buy2');base.act('buy39')
 assert.deepEqual([s.gun,s.credits,s.ownedGuns.length],['barrett',wallet+1400,3])
})
test('Barrett collateral is scoped to victims of a single projectile',()=>{
 const g=arena({...fresh(),gun:'barrett'})
 target(g,140);target(g,210)
 g.fire(g.p,'barrett',0)
 g.tick(.1)
 assert.equal(g.kills,2)
 assert.equal(g.killBanner.en,'COLLATERAL')
})
test('incoming bearings cap at six, exclude dash and expire after .9s',()=>{
 const g=arena()
 for(let i=0;i<7;i++)g.strike(g.p,1,i,null)
 assert.equal(g.damageDirs.length,6)
 assert.deepEqual(g.damageDirs[0],{a:Math.PI+1,t:.9,max:.9})
 g.key('Space');g.strike(g.p,9,2,null)
 assert.equal(g.damageDirs[0].a,Math.PI+1)
 advance(g,.5);near(g.damageDirs[0].t,.4)
 advance(g,.4);assert.deepEqual(g.damageDirs,[])
})

const families={
 juggernaut:['dam','rail','frostline'],marksman:['ridge','canyon','silo','nexus'],
 pyro:['drydock','terminal','refinery'],tech:['port','outpost','polar','lab'],apex:['vault']
}
function encounter(map){
 const g=raid({...fresh(),map})
 const u=g.enemies.find(u=>u.type==='boss')
 g.enemies=[u]
 g.map.blocks=[];g.map.water=[];g.map.barrels=[]
 Object.assign(u,{x:g.p.x+150,y:g.p.y,target:g.p,cd:80})
 return {g,u}
}
for(const [type,ids] of Object.entries(families))for(const id of ids)test(id+' · '+type+' warning, timing and impact',()=>{
 const {g,u}=encounter(id)
 assert.equal(bossArchetypes[id],type)
 assert.equal(g.bossArchetype,type)
 if(type==='apex')u.hp=u.max*.55
 g.clock=5.99
 bossAction(g,u,.01)
 assert.ok(!u.sniperLock&&!u.bossShield&&!u.phase2&&!g.strikes.length&&!g.fireZones.length)
 g.clock=Math.max(6,bossIntervals[type]??0)
 u.target=null;bossAction(g,u,.01)
 assert.ok(!u.sniperLock&&!u.bossShield&&!u.phase2&&!g.strikes.length&&!g.fireZones.length)
 const y=u.y
 think(g,u,1/60)
 if(type!=='apex')assert.equal(u.nextSpecial,g.clock+bossIntervals[type])
 if(type==='juggernaut'){
  assert.equal(u.bossShield,3.2)
  assert.deepEqual(g.strikes.map(b=>[b.kind,b.t]),[['frag',1.1]])
  const hp=u.hp
  g.strike(u,100,0,g.p,1)
  assert.equal(hp-u.hp,55)
  g.strike(u,100,Math.PI,g.p,1)
  assert.equal(hp-u.hp,155)
  g.updateAbilities(1.09);assert.equal(g.p.hp,100)
  g.updateAbilities(.01);assert.equal(g.p.hp,77)
 }else if(type==='marksman'){
  assert.equal(u.sniperLock,1)
  near(u.sniperAngle,Math.PI)
  bossAction(g,u,.99);assert.equal(g.bullets.length,0)
  bossAction(g,u,.01)
  const [b]=g.bullets
  assert.deepEqual([b.stats.damage,b.stats.penetration,b.stats.speed],[58,.72,3400])
  g.travel(b,400)
  const hit=damage(100,90,2,58,.72)
  assert.deepEqual([g.p.hp,g.p.armor],[hit.hp,hit.armor])
 }else if(type==='pyro'){
  assert.deepEqual(g.fireZones.map(z=>[z.radius,z.t,z.hostile===u]),[[92,4.5,true]])
  assert.equal(g.strikes[0].t,1.1)
  g.updateAbilities(.25);assert.equal(g.p.hp,98)
  g.p.y+=150;g.updateAbilities(.8);assert.equal(g.p.hp,98)
  g.p.y-=150;g.updateAbilities(.05);assert.equal(g.p.hp,75)
  g.p.y+=150;g.updateAbilities(3.4);assert.equal(g.fireZones.length,0)
 }else if(type==='tech'){
  assert.ok(Math.abs(u.y-y)>100)
  assert.deepEqual(g.strikes.map(b=>[b.kind,b.t,b.radius]),[['emp',.85,210]])
  g.updateAbilities(.84);assert.equal(g.p.armor,90)
  g.updateAbilities(.01);assert.deepEqual([g.p.armor,g.empSlow],[66,1.5])
 }else{
  assert.equal(u.phase2,true)
  assert.equal(u.armor,u.maxArmor+120)
  assert.match(g.message[0],/二阶段/)
  assert.deepEqual(g.enemies.slice(1).map(e=>e.type),['elite','elite'])
  for(const e of g.enemies.slice(1))assert.equal(blocked(g.map,e.x,e.y),false)
  assert.deepEqual(g.strikes.map(b=>b.t),[.9,1.25,1.6])
  assert.equal(g.fx.filter(f=>f.type==='mortarWarn').length,3)
  bossAction(g,u,1);assert.equal(g.enemies.length,3)
  g.strike(u,1000,0,g.p,1)
  const drop=g.map.boxes.at(-1)
  assert.equal(drop.type,'boss')
  const relic=drop.g.list[0].id
  assert.ok(['heart','protocol','serum'].includes(relic))
  assert.equal(items[relic].tier,5)
 }
})
test('cover cancels a sniper lock and a sidestep dodges the fixed bearing',()=>{
 for(const cover of [true,false]){
  const {g,u}=encounter('ridge')
  g.clock=7
  bossAction(g,u,.01)
  if(cover)g.map.blocks.push({solid:true,x:g.p.x+70,y:g.p.y,w:12,h:80})
  else g.p.y+=55
  bossAction(g,u,1)
  assert.equal(g.bullets.length,cover?0:1)
  for(const b of g.bullets)g.travel(b,450)
  assert.equal(g.p.hp,100)
 }
})
const blades={knife:[0,58,.25,68,.42,120,0],machete:[14000,92,.4,82,.48,145,0],
 katana:[38000,138,.62,96,.4,165,26],plasma:[82000,210,.95,108,.34,180,34]}
for(const [id,stats] of Object.entries(blades))test(id+' · market, PBR, silent cone, cooldown, backstab and barrels',()=>{
 const [price,dmg,pen,range,cd,arc,lunge]=stats,w=melees[id]
 assert.deepEqual([w.price,w.damage,w.pen,w.range,w.cd,w.arc,w.lunge??0],stats)
 assert.equal(files['melee_'+id],'pbr/melee_'+id+'.png')
 const s={...fresh(),credits:price},base=new Base(s)
 base.render=()=>{}
 base.act('mtab:rigs')
 const page=base.store(translate('en'))
 assert.ok(page.includes('data-act="melee:'+id+'"'))
 assert.equal((page.match(/data-act="melee:/g)??[]).length,meleeOrder.length)
 base.act('melee:'+id);base.act('melee:knife');base.act('melee:'+id)
 assert.equal(s.melee,id);assert.equal(s.credits,0)
 assert.equal(s.ownedMelees.filter(key=>key===id).length,1)
 const g=arena(s),x=g.p.x
 const face=target(g,range,'elite',800),far=target(g,range+1),rear=target(g,-40)
 const back=target(g,45,'elite',800);back.a=0
 g.key('KeyX');g.key('KeyX')
 assert.deepEqual([face.hp,far.hp,rear.hp,back.hp],[800-dmg,100,100,800-2*dmg])
 assert.equal(far.heard,undefined)
 assert.equal(g.p.x,x+lunge)
 assert.equal(g.meleeCool,cd)
 assert.equal(g.fx.filter(f=>f.type==='slash').length,1)
 assert.ok(g.fx.some(f=>f.str==='背刺暴击!'))
 const ambush=arena(s)
 ambush.cloak=4
 const victim=target(ambush,48,'guard',dmg*2)
 ambush.key('KeyX')
 assert.deepEqual([ambush.cloak,victim.hp,ambush.kills,ambush.killBanner.en],[0,0,1,'BACKSTAB'])
 const explosive=arena(s)
 const barrel={x:explosive.p.x+52,y:explosive.p.y,hp:60}
 explosive.map.barrels.push(barrel)
 explosive.key('KeyX');assert.equal(barrel.dead,true)
})
test('post-raid deck applies Greed only to nonessential loot, claims once, upgrades CP and reissues free',t=>{
 const node={}
 globalThis.document={getElementById:()=>node}
 t.after(()=>delete globalThis.document)
 const s=fresh()
 upgradeTalent(s,'greed')
 s.stash=['bolt','aid','bar']
 const g=raid(s)
 g.finish(true);report(g)
 const before=s.credits,cp=combatPower(s)
 assert.match(node.innerHTML,/debrief-sell-safe.*90,200/)
 assert.equal(debriefAction(g,'debrief-sell-safe'),90200)
 assert.equal(debriefAction(g,'debrief-sell-safe'),0)
 assert.deepEqual(s.stash,['bolt','aid'])
 assert.equal(debriefAction(g,'debrief-qclaim').credits,8000)
 assert.equal(debriefAction(g,'debrief-qclaim'),false)
 assert.equal(debriefAction(g,'debrief-talent:firepower'),true)
 assert.ok(combatPower(s)>cp)
 assert.equal(s.credits,before+90200+8000-2500)
 report(g)
 assert.ok(node.innerHTML.includes(combatPower(s).toLocaleString('en-US')))
 assert.doesNotMatch(node.innerHTML,/debrief-qclaim/)
 const kia=raid(s)
 kia.finish(false);report(kia)
 assert.match(node.innerHTML,/debrief-reissue/)
 assert.doesNotMatch(node.innerHTML,/deploy-next/)
 assert.equal(debriefAction(kia,'debrief-reissue'),true)
 assert.equal(s.gun,'m4')
 assert.equal(s.credits,before+90200+8000-2500)
})

function surface(){
 const gradient=()=>({addColorStop(){}})
 const pixels=(w,h)=>({data:new Uint8ClampedArray(w*h*4)})
 const classes=new Set()
 const canvas={
  getContext:type=>type==='webgl2'?null:ctx,firstElementChild:{},lastElementChild:{},style:{setProperty(){}},
  classList:{toggle(){},remove(){},add:key=>classes.add(key),contains:key=>classes.has(key)},
  replaceChildren(){this.innerHTML=''},append(el){el.parentElement=this;this.children.push(el)},
  remove(){this.parentElement?.children.splice(this.parentElement.children.indexOf(this),1)},children:[]
 }
 const ctx=new Proxy({canvas,createImageData:pixels,getImageData:(x,y,w,h)=>pixels(w,h),
  createRadialGradient:gradient,createLinearGradient:gradient,createConicGradient:gradient,
  measureText:v=>({width:String(v).length*8})},{get:(o,k)=>o[k]??(()=>{})})
 return canvas
}
async function boot(t){
 const nodes={},handlers={}
 let frame,raw,now
 const listen=(name,cb)=>handlers[name]=cb
 const node=id=>id==='chart'?null:nodes[id]??=Object.assign(surface(),{addEventListener:listen})
 const env={window:{addEventListener:listen},document:{getElementById:node,querySelector:node,documentElement:{},addEventListener:listen,createElement:surface},
  localStorage:{getItem:()=>raw,setItem:(k,v)=>raw=v},Image:class{async decode(){}},Path2D:class{rect(){}},
  innerWidth:1024,innerHeight:600,devicePixelRatio:1,requestAnimationFrame:cb=>frame=cb}
 const old=new Map(Object.keys(env).map(k=>[k,globalThis[k]]))
 Object.assign(globalThis,env)
 t.after(()=>{
  for(const [key,v] of old)if(v===undefined)delete globalThis[key];else globalThis[key]=v
  for(const key in images)delete images[key]
 })
 await import('../src/main.js?progression')
 await new Promise(resolve=>setImmediate(resolve))
 const read=()=>JSON.parse(window.render_game_to_text())
 const click=act=>{
  assert.ok(nodes.base.innerHTML.includes('data-act="'+act+'"'),'visible '+act)
  handlers.click({target:{closest:()=>({dataset:{act}})}})
  if(read().phase==='raid')frame(now=performance.now())
 }
 const hold=(code,count=1)=>{
  handlers.keydown({code,key:code.at(-1),preventDefault(){}})
  for(let i=0;i<count;i++)frame(now+=1000/60)
  handlers.keyup({code})
 }
 return {read,click,hold,nodes,handlers,saved:()=>JSON.parse(raw)}
}
test('main input and persistence · loot X, replay, automatic selection, back, instant deploy, KIA and reissue',async t=>{
 const {read,click,hold,nodes,handlers,saved}=await boot(t)
 const state=read()
 assert.equal(Object.getOwnPropertyDescriptor(window,'render_game_to_text').writable,false)
 for(const key of ['xp','level','combatPower','talents','melee','ownedMelees','ownedGuns','bountyEarned','streak','nextStage','bossArchetype'])
  assert.ok(Object.hasOwn(state,key),key)
 assert.deepEqual([state.xp,state.level,state.bossArchetype,state.combatPower],[0,1,'juggernaut',combatPower(fresh())])
 const extract=()=>{
  hold('KeyA',17);hold('KeyW',324);hold('KeyF',188)
  assert.deepEqual([read().phase,read().mapId,read().nextStage,saved().map],['debrief','dam','rail','rail'])
 }
 click('start')
 hold('KeyF',30)
 assert.equal(read().lootOpen,true)
 const item=nodes.box.children[0]
 item.ondblclick()
 assert.ok(read().backpackValue>0)
 hold('KeyX')
 assert.equal(read().backpackValue,0)
 assert.equal(read().lootOpen,true)
 hold('KeyF')
 hold('KeyX')
 extract()
 click('debrief-qclaim')
 assert.deepEqual([read().quest,read().credits],[1,26000])
 click('debrief-talent:firepower')
 assert.ok(read().combatPower>state.combatPower)
 assert.match(nodes.base.innerHTML,/class="cp-gain"/)
 assert.equal(saved().talents.firepower,1)
 click('replay-stage')
 assert.deepEqual([read().phase,read().mapId,saved().map],['raid','dam','dam'])
 extract()
 assert.doesNotMatch(nodes.base.innerHTML,/data-act="next"/)
 click('back')
 assert.deepEqual([read().phase,read().mapId],['lobby','rail'])
 assert.match(nodes.base.innerHTML,/data-act="map:rail" aria-pressed="true"/)
 click('map:dam');click('start');extract()
 click('deploy-next')
 assert.deepEqual([read().phase,read().mapId,saved().map],['raid','rail','rail'])
 handlers.pagehide()
 assert.deepEqual([read().phase,read().nextStage,saved().gun],['debrief',null,'m9'])
 click('debrief-reissue')
 assert.equal(saved().gun,'m4')
 assert.equal(read().phase,'debrief')
})


for(const [w,h] of [[1024,600],[1280,720]])for(const lang of ['en','zh-Hans'])
 test(lang+' '+w+'×'+h+' bounty, melee, direction and banner stay separate from six dock slots',()=>{
  const g=arena({...fresh(),lang}),view=new Renderer(surface()),labels=[],arcs=[]
  g.key('KeyX')
  g.strike(g.p,1,0,null)
  for(let i=0;i<2;i++)g.strike(target(g,12),130,0,g.p)
  g.tick(.05)
  view.c.fillText=(text,x,y)=>labels.push({text,x,y})
  view.c.arc=(x,y,r)=>arcs.push(r)
  Object.assign(view,{w,h})
  view.hud(g,{x:440,y:220},translate(lang))
  assert.deepEqual(labels.filter(l=>l.y===h-59).map(l=>l.text),['Q','V','E','3','SHIFT','SPACE'])
  assert.ok(labels.some(l=>l.y===h-136&&l.text.startsWith('X ')))
  assert.ok(labels.some(l=>l.y===97&&l.text==='+₡1,463 ×1.25'))
  assert.ok(labels.some(l=>l.y===110&&l.text.includes('DOUBLE KILL')))
  assert.ok(arcs.includes(66))
  const base=new Base(g.save)
  assert.equal((base.hideout(translate(lang)).match(/data-act="talent:/g)??[]).length,6)
 })
test('3D ability pools render valid meshes for all sector families and all four arcs',t=>{
 globalThis.document={createElement:surface}
 t.after(()=>delete globalThis.document)
 const scene=new T.Scene(),fx=new CombatFX(scene),camera=makeCamera(16/9)
 for(const [i,map] of ['dam','ridge','drydock','port','vault'].entries()){
  const {g,u}=encounter(map)
  g.spatialEffects=true;g.clock=8;u.hp=Math.floor(u.max*.55)
  bossAction(g,u,.01)
  g.save.melee=meleeOrder[i%4]
  g.key('KeyX')
  g.strike(target(g,300),200,0,g.p)
  fx.draw(g,camera,.01)
  assert.equal(fx.pool.orbenergy.used,1)
  assert.equal(fx.pool['crescent'+melees[g.save.melee].arc+'energy'].used,2)
  if(map==='dam')assert.equal(fx.pool.shieldshield.used,1)
  if(map==='ridge')assert.ok(fx.pool.lineenergy.used>=2)
  scene.updateMatrixWorld(true)
  scene.traverseVisible(o=>{
   assert.ok(o.matrixWorld.elements.every(Number.isFinite))
   if(o.isMesh)assert.ok(Number.isFinite(o.material.opacity))
  })
 }
})
test('vault escorts join the live Three.js scene after battlefield creation',t=>{
 globalThis.document={createElement:surface}
 t.after(()=>delete globalThis.document)
 const g=raid({...fresh(),map:'vault'}),u=g.enemies.find(e=>e.type==='boss')
 const view=Object.assign(Object.create(TacticalView.prototype),{
  c:surface().getContext(),w:1024,h:600,d:1,eye:makeCamera(1024/600),focus:new T.Vector3(),
  ibl:{texture:new T.Texture()},renderer:{render(scene){scene.updateMatrixWorld(true)}}
 })
 view.begin(g)
 g.clock=9
 Object.assign(g.p,{x:u.x+60,y:u.y})
 u.hp=u.max/2;u.target=g.p
 bossAction(g,u,.01)
 view.draw(g,{x:550,y:290})
 assert.equal(view.escorts.length,2)
 view.draw(g,{x:550,y:290})
 assert.equal(view.escorts.length,2)
})

test('Greed applies in the market to both safe sales and explicit sell-all',t=>{
 const s={...fresh(),stash:['bolt','bar']},base=new Base(s)
 globalThis.document={getElementById:()=>null}
 globalThis.requestAnimationFrame=()=>{}
 t.after(()=>{delete globalThis.document;delete globalThis.requestAnimationFrame})
 base.render=()=>{}
 base.act('talent:greed')
 base.act('sell-safe')
 assert.deepEqual(s.stash,['bolt'])
 assert.equal(s.credits,18000-2200+90200)
 base.act('sell')
 assert.deepEqual(s.stash,[])
 assert.equal(s.credits,18000-2200+90200+Math.round(items.bolt.value*1.1))
})
test('a combat dash avoids the telegraphed EMP, frag, thermite and mortar',()=>{
 for(const map of ['port','dam','drydock']){
  const {g,u}=encounter(map)
  g.clock=10
  bossAction(g,u,.01)
  // Wait outside of the hazard, then dash through the strike center at detonation.
  const delay=g.strikes[0].t
  const y=g.p.y
  g.p.y+=250
  g.updateAbilities(delay-.1)
  g.p.y=y
  g.key('Space')
  g.tick(.11)
  assert.equal(g.strikes.length,0)
  assert.deepEqual([g.p.hp,g.p.armor,g.empSlow],[100,90,0])
 }
})
test('gear, chip, mods, hideout and rank feed deterministic power, KIA vitality works without a vest',()=>{
 const s=fresh()
 for(const change of [()=>s.gun='hk416',()=>s.sidearm='glock18',()=>s.helmet++,()=>s.level++,()=>s.rig++,
  ()=>s.chip='runner',()=>s.mods.muzzle++,()=>s.hideout.gym++,()=>s.xp=250]){
  const before=combatPower(s)
  change()
  assert.ok(combatPower(s)>before)
  assert.equal(combatPower(structuredClone(s)),combatPower(s))
 }
 raid(s).finish(false)
 assert.equal(upgradeTalent(s,'vitality'),true)
 const g=raid(roundTrip(s))
 assert.deepEqual([g.maxArmor,g.p.armor,g.p.hp],[15,15,115])
 g.strike(g.p,10,0,null)
 assert.deepEqual([g.p.armor,g.p.hp],[10,110])
})
