import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../vendor/three.module.min.js'
import {fresh,restore} from '../src/core/save.js'
import {guns,armor,mount} from '../src/core/combat.js'
import {helmetAp,maxArmor,stockCap} from '../src/core/equipment.js'
import {appraiseTime,items} from '../src/core/items.js'
import {translate} from '../src/core/i18n.js'
import {mapList,maps} from '../src/core/maps.js'
import {operators} from '../src/core/operators.js'
import {Raid} from '../src/game/engine.js'
import {Base} from '../src/game/ui.js'
import {AudioDesk} from '../src/game/audio.js'
import {firearm} from '../src/game/models3d.js'
import {profile} from '../src/game/vfx3d.js'
import {files} from '../src/game/assets.js'
import {squad} from '../src/game/ai.js'
import {radius,minimapPing,clear} from '../src/game/vision.js'
import {M} from '../src/game/space3d.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b)
const silent=new Proxy({},{get:()=>()=>{}})
function raid(opts={}){
 const g=new Raid({...fresh(),...opts},silent)
 Object.assign(g.map,{blocks:[],barrels:[],boxes:[],water:[],buildings:[]})
 Object.assign(g.p,{x:650,y:800})
 g.enemies=[]
 return g
}
function enemy(g,d,hp=1000){
 const x=g.p.x+d,y=g.p.y
 const u={x,y,hp,max:hp,armor:0,level:2,type:'guard',team:1,index:1,weapon:'m4',a:Math.PI,scavenged:[],
  home:{x,y},stun:0,think:80,focus:0,cd:80,path:[],diff:0}
 g.enemies.push(u)
 return u
}
function advance(g,t){
 while(t>1e-9){g.tick(Math.min(.25,t));t-=.25}
}
function shop(opts={}){
 const s={...fresh(),credits:1000000,...opts},base=new Base(s)
 base.render=()=>{}
 const act=k=>base.act(k)
 act('store')
 return {s,base,act,tab:id=>act('mtab:'+id),buy:i=>act('buy'+i)}
}
const roundTrip=s=>restore(JSON.stringify(s))
const additions={
 glock18:['pistol','Glock 18C','9×19mm',19,.14,33,60/1100,1.38,.022,410,true,12800,1680,2.3,27.6,17],
 revolver:['pistol','RSH-12 .50','12.7×55mm',112,.68,5,.56,2.05,.005,570,false,21000,2150,8.2,31.2,16],
 mp7:['smg','HK MP7A2','4.6×30mm',27,.52,40,60/980,1.35,.011,510,true,24500,2220,1.9,35.6,18],
 hk416:['ar','HK416A5','5.56×45mm',42,.48,30,60/820,1.55,.012,720,true,31500,2420,3.1,41.2,19],
 val:['ar','AS VAL','9×39mm',46,.72,30,60/850,1.68,.01,640,true,39000,2280,2.6,42.4,18],
 aa12:['shotgun','AA-12 Auto','12 GA',23,.22,20,60/320,2.65,.185,380,true,44000,1650,5.8,42,18],
 pkp:['lmg','PKP Pecheneg','7.62×54mmR',48,.58,120,60/680,3.6,.02,770,true,56000,2460,4.4,47.2,21],
 vss:['dmr','VSS Vintorez','9×39mm',76,.78,20,.24,1.75,.004,820,true,34000,2380,3.5,45.6,18],
 barrett:['dmr','M82A1 .50 BMG','.50 BMG',260,1,5,1.15,2.85,0,1080,false,78000,2620,12,54.4,20]
}
for(const [id,values] of Object.entries(additions))test(id+' tuning, slot and purchase',()=>{
 const w=guns[id],{cls,name,caliber,damage,penetration,mag,rate,reload,spread,range,auto,price,speed,kick,muzzleOffset,port}=w
 assert.deepEqual([cls,name,caliber,damage,penetration,mag,rate,reload,spread,range,!!auto,price,speed,kick,muzzleOffset,port],values)
 assert.equal(w.slot,cls==='pistol'?'secondary':'primary')
 const {s,buy}=shop({credits:price})
 buy(31+Object.keys(additions).indexOf(id))
 assert.deepEqual([s.credits,s[cls==='pistol'?'sidearm':'gun']],[0,id])
 assert.deepEqual(roundTrip(s),s)
})
test('22 guns have unique geometry, aligned mounts, real shot samples and finite audio parameters',t=>{
 globalThis.document={createElement(){
  const canvas={getContext:()=>ctx}
  const pixels=(w,h)=>({data:new Uint8ClampedArray(w*h*4)})
  const ctx=new Proxy({canvas,createImageData:pixels,getImageData:pixels,createRadialGradient:()=>({addColorStop(){}})},
   {get:(o,k)=>o[k]??(()=>{})})
  return canvas
 }}
 t.after(()=>delete globalThis.document)
 const shapes=new Set(),desk=new AudioDesk(fresh())
 assert.deepEqual(['secondary','primary'].map(slot=>Object.values(guns).filter(w=>w.slot===slot).length),[4,18])
 for(const [id,w] of Object.entries(guns)){
  for(const key of ['damage','mag','rate','reload','range','speed','kick','penetration','port','muzzleOffset'])
   assert.ok(Number.isFinite(w[key])&&w[key]>0,id+' '+key)
  assert.ok(w.penetration<=1&&w.port<w.muzzleOffset&&Number.isFinite(w.spread)&&w.spread>=0)
  assert.equal(files['gun_'+id],'pbr/gun_'+id+'.png')
  const s=fresh()
  s[w.slot==='primary'?'gun':'sidearm']=id
  assert.deepEqual(roundTrip(s),s)
  const u={x:350,y:391,a:-1.38},root=new T.Group()
  root.position.set(u.x/M,0,u.y/M);root.rotation.y=-u.a
  const {gun}=firearm(root,u,id),parts=[]
  gun.traverse(m=>{if(m.isMesh)parts.push([m.geometry.type,...m.position.toArray(),...m.scale.toArray()])})
  shapes.add(JSON.stringify(parts))
  for(const [name,key] of [['muzzle','tip'],['port','port']]){
   const pos=gun.getObjectByName(name).getWorldPosition(new T.Vector3()),point=mount(u,id)[key]
   near(pos.x*M,point.x);near(pos.z*M,point.y)
  }
  const calls=[]
  desk.play=(key,...params)=>{assert.ok(files[key],key);calls.push(params)}
  desk.tone=(...params)=>calls.push(params)
  desk.shot(id,1)
  assert.ok(calls.length>=2&&calls.flat().every(Number.isFinite))
  if(w.silent){assert.ok(calls[0][0]<=.2);assert.ok(calls[0][2]<.1)}
 }
 assert.equal(shapes.size,22)
})
test('AA-12 held trigger fires eight distinct trajectories and one red hull per discharge',()=>{
 const g=raid({gun:'aa12'})
 g.firing=true;g.tick(.01);g.tick(.19)
 assert.equal(g.mag.ammo,18)
 assert.equal(g.bullets.length,16)
 assert.equal(new Set(g.bullets.slice(0,8).map(b=>b.a)).size,8)
 assert.deepEqual(g.fx.filter(f=>f.type==='shell').map(f=>f.hull),[true,true])
 assert.equal(profile('aa12').hull,'red')
})
test('native suppressors stack with Viper and all muzzle tiers at the alert boundary',()=>{
 assert.deepEqual(Object.keys(guns).filter(k=>guns[k].silent),['mp7','val','vss'])
 for(const gun of ['mp7','val','vss','m4'])for(const op of [0,2])for(const muzzle of [0,1,2,3]){
  const g=raid({gun,op,mods:{muzzle}})
  const d=530*[1,.85,.72,.6][muzzle]*(op===2?.7:1)*(gun==='m4'?1:.4)
  const inside=enemy(g,d-.01),outside=enemy(g,d+.01)
  g.fire(g.p,gun,Math.PI/2)
  assert.deepEqual([inside.focus,outside.focus],[5,0])
 }
})
test('Barrett conserves distance across frames, never repeats a hit and stops at three targets',t=>{
 t.mock.method(Math,'random',()=>.9)
 assert.deepEqual(Object.keys(guns).filter(id=>guns[id].pierceThrough),['barrett'])
 for(const step of [1,88,1400]){
  const g=raid({gun:'barrett'})
  const line=[62,120,201,280].map(x=>enemy(g,x))
  g.fire(g.p,'barrett',0)
  const [b]=g.bullets
  assert.equal(b.hitSet.size,1)
  while(g.travel(b,step))assert.ok(b.left>0)
  assert.deepEqual(line.map(u=>u.hp),[740,740,740,1000])
  assert.deepEqual([...b.hitSet],line.slice(0,3))
  near(b.x,g.p.x+183);near(b.left,1080-183)
 }
})
test('collateral kills stop at cover and rings never cross a wall',()=>{
 const g=raid({gun:'barrett'})
 const line=[100,160,280].map(x=>enemy(g,x,90))
 g.map.blocks=[{x:g.p.x+210,y:g.p.y,w:10,h:90,solid:true}]
 g.fire(g.p,'barrett',0)
 assert.equal(g.travel(g.bullets[0],999),false)
 assert.deepEqual(line.map(u=>u.hp),[0,0,90]);assert.equal(g.kills,2)
 near(g.marks[0].x,g.p.x+205)
 assert.deepEqual(g.fx.filter(f=>f.type==='mach').map(f=>Math.round(f.x-g.p.x)),[66,168])
})
test('Barrett detonates a barrel in one shot and produces ten Mach rings on a clear shot',()=>{
 const g=raid({gun:'barrett'}),barrel={x:g.p.x+450,y:g.p.y,hp:500}
 g.map.barrels.push(barrel)
 g.fire(g.p,'barrett',0);assert.equal(g.travel(g.bullets.shift(),1080),false)
 assert.deepEqual([barrel.dead,barrel.hp],[true,0])
 assert.equal(g.fx.filter(f=>f.type==='boom').length,1)
 g.fx=[];g.fire(g.p,'barrett',0);g.travel(g.bullets.shift(),1080)
 assert.equal(g.fx.filter(f=>f.type==='mach').length,10)
})
test('late elite and rival upgrades begin at S-10 without replacing boss weapons',()=>{
 const late=new Set(['hk416','val','mp7','pkp','aa12']),seen=new Set()
 for(const id of mapList){
  const m=maps[id],team=squad(m)
  assert.equal(team.find(u=>u.type==='boss').weapon,m.bossStats.weapon)
  for(const u of team)if(late.has(u.weapon)){
   assert.ok(m.stage>=10&&['elite','rival'].includes(u.type));seen.add(u.weapon)
  }
 }
 assert.deepEqual(seen,late)
})

for(const [tier,bonus] of [0,15,30,50,70,95].entries())test('helmet '+tier+' AP, crit protection, sight and KIA',()=>{
 assert.equal(helmetAp(tier),bonus)
 for(const [level,ap] of armor.entries())assert.equal(maxArmor({level,helmet:tier}),ap+bonus)
 const {s,tab,buy}=shop({ap:0,level:0})
 tab('gear')
 if(tier)buy(39+tier)
 assert.deepEqual([s.helmet,s.ap,s.credits],[tier,bonus,1000000-[0,2200,6200,14500,29000,54000][tier]])
 buy(22)
 assert.equal(s.ap,360+bonus)
 assert.deepEqual(roundTrip(s),s)
 const g=raid(s)
 const vision=[1,1,1.1,1.15,1.3,1.4][tier]
 near(radius(g,0),700*vision);near(radius(g,Math.PI),390*vision)
 g.p.hp=200
 g.strike(g.p,100,0,null,1,true)
 assert.equal(g.p.hp,100+[0,10,20,35,45,60][tier])
 g.strike(g.p,10,0,null,1,false)
 assert.equal(g.p.hp,90+[0,10,20,35,45,60][tier])
 g.p.armor-=10;g.key('Digit5');assert.equal(g.p.armor,360+bonus)
 g.finish(false)
 const saved=roundTrip(g.save)
 assert.deepEqual([saved.helmet,saved.ap,saved.level],[0,0,0])
 assert.equal(saved.corpse.ap,360)
})
test('helmet purchase refills damaged armor and helmet-only AP absorbs actual enemy headshots',()=>{
 const {s,tab,buy}=shop({ap:1})
 tab('gear');buy(44)
 assert.equal(s.ap,185)
 const g=raid({helmet:5,ap:95,level:0})
 const u=enemy(g,180)
 g.fire(u,'m4',Math.PI);g.travel(g.bullets.shift(),300)
 assert.deepEqual([g.p.hp,g.p.armor],[97,94])
 g.finish(true)
 assert.equal(roundTrip(g.save).ap,94)
})
test('level five ping crosses walls only for live contacts through 320px',()=>{
 const g=raid({helmet:5}),edge=enemy(g,320),far=enemy(g,320.01),dead=enemy(g,100,0)
 g.map.blocks=[{solid:true,x:g.p.x+60,y:g.p.y,w:8,h:110}]
 assert.equal(clear(g,g.p,edge),false)
 assert.deepEqual([edge,far,dead].map(u=>minimapPing(g,u)),[true,false,false])
 g.save.helmet=4
 assert.equal(minimapPing(g,edge),false)
 edge.audible=1;assert.equal(minimapPing(g,edge),true)
})
for(const [tier,cap] of [9,11,13,15,15].entries())test('rig '+tier+' reserves, reload, swap, caps and loss',()=>{
 const {s,tab,buy}=shop({gun:'pkp',sidearm:'glock18'})
 tab('rigs');if(tier)buy(44+tier)
 assert.deepEqual([s.rig,s.credits],[tier,1000000-[0,2800,8400,19500,38000][tier]])
 tab('supplies')
 for(const [i,id] of ['med','smoke','frag','stim','plate','keycard'].entries()){
  const limit=id==='keycard'?5:cap
  assert.equal(stockCap(s,id),limit)
  for(let j=0;j<17;j++)buy(25+i)
  assert.equal(s[id],limit)
  const cash=s.credits;buy(25+i);assert.equal(s.credits,cash)
 }
 assert.deepEqual(roundTrip(s),s)
 const g=raid(s)
 assert.equal(g.mag.reserve,600*(1+tier*.25))
 g.mag.ammo=0;g.key('KeyR')
 near(g.reload,3.6*[1,.92,.85,.78,.72][tier])
 g.key('Digit2')
 near(g.coolShot,tier===4?.2:.22)
 assert.equal(g.mag.reserve,Math.round(165*(1+tier*.25)))
 g.mag.ammo--;g.key('KeyR')
 near(g.reload,1.38*.78*[1,.92,.85,.78,.72][tier])
 g.finish(false)
 assert.deepEqual([g.save.rig,g.save.med,g.save.keycard],[0,0,5])
})
test('rig capacity applies to crafting, blocks over-cap purchases and protects stock on downgrade',()=>{
 const {act,s,buy,tab}=shop({rig:4,med:13,parts:10})
 s.hideout.bench=1
 act('craft:med');act('craft:med')
 assert.deepEqual([s.med,s.parts],[15,7])
 tab('rigs');buy(45)
 assert.deepEqual([s.rig,s.med,s.credits],[4,15,1000000])
})
test('six chip options include unequipped, buy once, free switching, lobby cycling, KIA and restore',()=>{
 const ids=['none','vampire','runner','greed','overclock','juggernaut']
 const {s,buy,tab,act}=shop()
 tab('rigs')
 for(let i=1;i<ids.length;i++){
  const cash=s.credits
  buy(49+i)
  assert.deepEqual([s.chip,s.chips,s.credits],[ids[i],ids.slice(1,i+1),cash-[0,22000,24000,28000,34000,36000][i]])
  const paid=s.credits
  buy(49);assert.equal(s.chip,'none')
  buy(49+i);assert.equal(s.credits,paid)
  const g=new Raid(s,silent);g.finish(false)
  const saved=roundTrip(s)
  assert.deepEqual([saved.chips,saved.chip],[ids.slice(1,i+1),ids[i]])
 }
 act('deploy')
 for(const id of ids){act('cycleChip');assert.equal(s.chip,id)}
 const poor=shop({credits:21999})
 poor.tab('rigs');poor.buy(50)
 assert.deepEqual([poor.s.chips,poor.s.chip,poor.s.credits],[[],'none',21999])
})
test('Vampire heals and repairs once per credited kill with medbay and helmet caps',()=>{
 const g=raid({chip:'vampire',helmet:2,hideout:{medbay:2}})
 g.p.hp=105;g.p.armor=100
 const a=enemy(g,200,1)
 g.strike(a,10,0,g.p);g.strike(a,10,0,g.p)
 assert.deepEqual([g.kills,g.p.hp,g.p.armor],[1,119,115])
 g.strike(enemy(g,220,1),10,0,null)
 assert.deepEqual([g.p.hp,g.p.armor],[119,115])
 g.strike(enemy(g,250,1),10,0,g.p)
 assert.deepEqual([g.p.hp,g.p.armor],[125,120])
})
test('Runner affects walking, sprint and dash recovery',()=>{
 for(const sprint of [false,true]){
  const g=raid({chip:'runner'})
  g.key('KeyD');if(sprint)g.key('ShiftLeft')
  g.tick(.1);near(g.mx,(sprint?355:240)*1.15*(1-Math.exp(-.1/.06)))
  g.key('Space');near(g.roll,.8775)
  advance(g,.87);near(g.roll,.0075);advance(g,.008);assert.equal(g.roll,0)
 }
})
test('Greed upgrades initial and dropped loot without changing maps or rerolling on reopen',t=>{
 t.mock.method(Math,'random',()=>.1)
 for(const map of mapList){
  const before=maps[map].tierBoost
  const g=new Raid({...fresh(),chip:'greed',map},silent)
  near(g.map.tierBoost,before+.18);assert.equal(maps[map].tierBoost,before)
 }
 const g=new Raid({...fresh(),chip:'greed'},silent)
 const safe=g.map.boxes.find(b=>b.type==='safe')
 assert.equal(safe.g.list[0].id,'chip')
 const item=safe.g.list[0]
 g.open(safe);g.tick(.1)
 near(item.progress,.14/appraiseTime(items[item.id].tier))
 g.close();g.open(safe);assert.equal(safe.g.list[0],item)
 const u=g.enemies.find(u=>u.type==='guard')
 g.strike(u,999,0,g.p)
 assert.equal(g.map.boxes.at(-1).g.list[0].id,'tag')
 assert.equal(raid({chip:'greed',op:2,hideout:{gym:3}}).buffs.appraiseMul,1.45*1.4*1.25)
})
test('Overclock cuts both ability timers for every operator',()=>{
 for(const [op,o] of operators.entries()){
  const g=raid({op,chip:'overclock'})
  g.key('KeyQ');g.key('KeyV')
  near(g.cool,o.q.cd*.72);near(g.ultCool,o.v.cd*.72)
 }
})
test('Juggernaut triggers only on armor break, pushes through 220px and respects both timers',()=>{
 const g=raid({chip:'juggernaut',ap:2}),u=enemy(g,220),far=enemy(g,221)
 g.strike(g.p,2,0,u);assert.equal(g.shield,0)
 g.strike(g.p,2,0,u)
 assert.deepEqual([g.shield,g.empCooldown,u.hp,u.stun,u.x-g.p.x,far.hp,far.stun],[2.5,25,940,2.5,270,1000,0])
 assert.equal(g.fx.find(f=>f.type==='emp').radius,220)
 g.strike(g.p,20,0,u);assert.equal(g.p.hp,88)
 advance(g,2.49);near(g.shield,.01);near(u.stun,.01)
 advance(g,.01);assert.equal(g.shield,0);assert.equal(u.stun,0)
 g.strike(g.p,20,0,u);assert.equal(g.p.hp,68)
 advance(g,22.49)
 g.p.armor=1;g.strike(g.p,2,0,u);assert.equal(g.shield,0)
 advance(g,.01);g.p.armor=1;g.strike(g.p,2,0,u)
 assert.equal(g.shield,2.5);assert.equal(g.empCooldown,25)
})

for(const lang of ['zh-Hans','en'])test(lang+' market tabs, filter membership, badges and guarded actions',()=>{
 const {base,s,act,tab}=shop({lang}),tr=translate(lang)
 const html=()=>base.store(tr)
 const names=tr(['枪械军火 (22)','枪匠改装','护甲与头盔','胸挂与芯片','战术补给'],
  ['Firearms (22)','Gunsmith','Armor & helmets','Rigs & chips','Supplies'])
 assert.deepEqual([...html().matchAll(/data-act="mtab:\w+"[^>]*>([^<]+)/g)].map(m=>m[1]),names)
 const labels=tr(['全部','副武器','冲锋','步枪','霰弹','机枪','狙击'],['All','Sidearms','SMGs','Rifles','Shotguns','LMGs','Snipers'])
 assert.deepEqual([...html().matchAll(/data-act="filter:\w+"[^>]*>([^<]+)/g)].map(m=>m[1]),labels)
 for(const [cls,count] of Object.entries({all:22,pistol:4,smg:4,ar:5,shotgun:3,lmg:2,dmr:4})){
  act('filter:'+cls)
  const ids=[...html().matchAll(/pbr\/gun_(\w+)\.png/g)].map(m=>m[1])
  assert.equal(ids.length,count)
  assert.deepEqual(new Set(ids),new Set(Object.keys(guns).filter(k=>cls==='all'||guns[k].cls===cls)))
 }
 for(const bad of ['__proto__','constructor','toString']){act('filter:'+bad);tab(bad)}
 assert.deepEqual([base.marketTab,base.gunClass],['guns','dmr'])
 tab('gear');assert.equal(html().match(/gear_helmet/g).length,5)
 tab('rigs');assert.equal(html().match(/gear_rig/g).length,4)
 for(const id of ['vampire','runner','greed','overclock','juggernaut'])assert.ok(html().includes('chip_'+id))
 const before=structuredClone(s)
 for(const action of ['buy__proto__','buy55','buy31','buy40','buyconstructor'])act(action)
 assert.deepEqual(s,before)
 const lobby=base.deploy(tr)
 assert.equal(lobby.match(/class="art"/g).length,8)
 assert.equal(lobby.match(/class="firearm"/g).length,2)
 for(const label of tr(['护甲','头盔','胸挂','芯片','背包','安全箱','医疗','烟雾'],['Armor','Helmet','Rig','Chip','Pack','Safe box','Med','Smoke']))assert.ok(lobby.includes(label))
})
test('malformed gear and gun fields cannot smuggle inherited names, unowned chips or invalid tiers',()=>{
 for(const bad of ['constructor','__proto__','toString',-1,7,1.2,'3',null,true,{},['runner']]){
  const s=roundTrip({version:1,helmet:bad,rig:bad,chip:bad,chips:[bad,'none'],sidearm:bad,gun:bad})
  assert.deepEqual(s,fresh())
 }
 assert.deepEqual(roundTrip({version:1,helmet:6,rig:5,chips:'runner',chip:'runner',med:10}),fresh())
 const s=restore('{"version":1,"helmet":5,"rig":2,"med":13,"ap":186,"chips":["none","vampire","constructor","vampire","__proto__"],"chip":"greed","__proto__":{"polluted":1}}')
 assert.deepEqual([s.chips,s.chip,s.ap,s.med],[['vampire'],'none',185,13])
 assert.equal({}.polluted,undefined)
 for(const [id,w] of Object.entries(guns)){
  const s=roundTrip({version:1,gun:id,sidearm:id})
  assert.equal(s.sidearm,w.slot==='secondary'?id:'m9')
  assert.equal(s.gun,w.slot==='primary'||id==='m9'?id:'m4')
 }
})
test('new single-shot dispersion stays within the configured cone while the Barrett stays on axis',t=>{
 t.mock.method(Math,'random',()=>.75)
 for(const id of Object.keys(additions)){
  const w=guns[id]
  if(w.pellets)continue
  const g=raid()
  g.fire(g.p,id,.21)
  assert.equal(g.bullets.length,1)
  near(g.bullets[0].a,.21+w.spread*.5)
 }
})
test('read-only equipment snapshot follows purchases, deployment, KIA and chip removal',async t=>{
 const listeners={},nodes={},storage=new Map([['zerosector.v1',JSON.stringify({...fresh(),credits:120000})]])
 const listen=(k,f)=>listeners[k]=f
 const getElementById=id=>id==='chart'?null:nodes[id]??={
  addEventListener:listen,getContext:k=>k==='webgl2'?null:{},replaceChildren(){},
  classList:{toggle(){},remove(){}},style:{},firstElementChild:{},lastElementChild:{}
 }
 const environment={
  document:{documentElement:{},getElementById,addEventListener:listen},
  window:{addEventListener:listen},Image:class{async decode(){}},innerWidth:1024,innerHeight:600,devicePixelRatio:1,
  requestAnimationFrame(){},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}
 }
 const previous=Object.keys(environment).map(k=>[k,globalThis[k]])
 Object.assign(globalThis,environment)
 t.after(()=>{for(const [k,v] of previous)if(v===undefined)delete globalThis[k];else globalThis[k]=v})
 await import('../src/main.js?v6c')
 await new Promise(resolve=>setImmediate(resolve))
 const click=act=>listeners.click({target:{closest:()=>({dataset:{act}})}})
 const read=()=>JSON.parse(window.render_game_to_text())
 const gear=()=>{const {helmet,chestRig,chip,maxArmor}=read();return [helmet,chestRig,chip,maxArmor]}
 assert.equal(Object.getOwnPropertyDescriptor(window,'render_game_to_text').writable,false)
 assert.deepEqual(gear(),[0,0,'none',90])
 for(const act of ['store','mtab:gear','buy44','mtab:rigs','buy48','buy51','deploy'])click(act)
 assert.deepEqual(gear(),[5,4,'runner',185])
 const snapshot=read()
 snapshot.helmet=0;snapshot.chip='none'
 click('start')
 assert.deepEqual(gear(),[5,4,'runner',185])
 assert.deepEqual([read().phase,read().reserveAmmo,read().credits],['raid',300,4000])
 listeners.pagehide();click('back')
 assert.deepEqual(gear(),[0,0,'runner',0])
 click('cycleChip')
 assert.deepEqual(gear(),[0,0,'none',0])
 assert.deepEqual(restore(storage.get('zerosector.v1')).chips,['runner'])
})
