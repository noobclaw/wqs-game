import test from 'node:test'
import assert from 'node:assert/strict'
import {guns,armor,damage,mount,effectiveGun} from '../src/core/combat.js'
import {fresh,restore,settle} from '../src/core/save.js'
import {items,loot,times,colors,appraiseTime} from '../src/core/items.js'
import {Raid} from '../src/game/engine.js'
import {Base} from '../src/game/ui.js'
import {translate} from '../src/core/i18n.js'

import * as T from '../vendor/three.module.min.js'
import {grid,auto,packs,safes,container} from '../src/core/inventory.js'
import {mapList,maps} from '../src/core/maps.js'
import {squad} from '../src/game/ai.js'
import {firearm} from '../src/game/models3d.js'
import {profile,laserHit} from '../src/game/vfx3d.js'
import {M} from '../src/game/space3d.js'
import {AudioDesk} from '../src/game/audio.js'
import {random} from '../src/game/paint.js'

test('four secondary and eighteen primary firearms',()=>{
 assert.equal(Object.keys(guns).length,22)
 assert.deepEqual(Object.keys(guns).filter(id=>guns[id].slot==='secondary'),['m9','deagle','glock18','revolver'])
 assert.equal(Object.values(guns).filter(g=>g.slot==='primary').length,18)
})
test('six armor classes absorb once and break at zero',()=>{
 assert.deepEqual(armor,[0,50,90,140,200,270,360])
 for(const [level,ap] of armor.entries()){
  const absorbed=[0,45,55,65,72,78,84][level]
  assert.deepEqual(damage(100,ap,level,100),{hp:absorbed,armor:ap-absorbed,broken:false})
  if(level)assert.deepEqual(damage(100,1,level,100),{hp:1,armor:0,broken:true})
 }
})
test('32 items, legacy appraisal times and crimson tier',()=>{
 assert.equal(Object.keys(items).length,32)
 assert.deepEqual(times,[.35,.55,.65,.8,1.15])
 assert.equal(colors[5],'#ff3b5c')
})

const silent=new Proxy({},{get:()=>()=>{}})
const raid=(options={})=>{
 const g=new Raid({...fresh(),...options},silent)
 g.enemies=[];g.map.blocks=[];g.map.barrels=[]
 return g
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b)
const maxMods={muzzle:3,mag:3,optic:3,ammo:3}
const newGunStats={
 deagle:['pistol',68,.42,8,.34,1.65,520,1920,8800,6.2],
 p90:['smg',23,.38,50,60/950,1.95,470,2150,11500,2.1],
 vector:['smg',26,.24,36,60/1150,1.55,430,1880,19500,1.7],
 ak12:['ar',38,.42,30,60/650,1.85,680,2360,14800,4.1],
 scar:['ar',52,.56,24,60/560,1.95,740,2480,28500,5.2],
 saiga:['shotgun',24,.16,12,.29,2.35,365,1620,22500,7],
 m249:['lmg',34,.36,100,60/780,3.15,710,2320,36000,3.4],
 awm:['dmr',185,.94,6,.95,2.45,960,2620,48000,9.5]
}
test('weapon tuning, fire modes, flash, brass, pellets and finite shot audio',()=>{
 const profiles=new Set(),desk=new AudioDesk(fresh()),sounds=[]
 desk.play=(sample,...params)=>sounds.push([sample,...params])
 desk.tone=(...params)=>sounds.push(['tone',...params])
 for(const [id,w] of Object.entries(guns)){
  const {cls,damage,penetration,mag,rate,reload,range,speed,price,kick}=w
  if(newGunStats[id])assert.deepEqual([cls,damage,penetration,mag,rate,reload,range,speed,price,kick],newGunStats[id])
  for(const x of [damage,penetration,mag,rate,reload,range,speed,kick])assert.ok(Number.isFinite(x)&&x>0)
  assert.equal(!!w.auto,['smg','ar','lmg'].includes(cls)||['glock18','aa12','vss'].includes(id))
  assert.ok(w.name&&w.caliber&&w.spread>=0&&w.port>0&&w.port<w.muzzleOffset)
  const f=profile(id),shotgun=['m870','saiga','aa12'].includes(id)
  assert.equal(f.pellets,shotgun?8:1)
  assert.equal(f.hull,shotgun?'red':'brass')
  assert.equal(f.rings,id==='barrett'?10:id==='awm'?6:id==='sr'?5:0)
  assert.ok([f.laser,f.light,f.bolt].every(Number.isFinite))
  profiles.add(JSON.stringify(f))
  const g=raid({gun:id})
  g.fire(g.p,id,.4)
  assert.equal(g.bullets.length,f.pellets)
  assert.equal(!!g.pump,id==='m870')
  if(id==='m870')for(let i=0;i<41;i++)g.tick(1/60)
  const shell=g.fx.find(x=>x.type==='shell')
  const {port}=mount(g.p,id)
  near(shell.x,port.x);near(shell.y,port.y)
  assert.equal(shell.hull,shotgun)
  sounds.length=0;desk.shot(id,.8)
  assert.ok(sounds.length>=2&&sounds.every(([sample,...args])=>sample&&args.every(Number.isFinite)))
 }
 assert.equal(profiles.size,22)
 assert.ok(profile('deagle').light>profile('m9').light)
 assert.ok(profile('awm').light>profile('sr').light)
})
test('22 finite, distinct physical models align muzzle and ejection port on rotated mounts',t=>{
 // Only the raster surface is emulated. All mesh buffers, transforms and materials are real.
 globalThis.document={createElement(){
  const canvas={getContext:()=>c},pixels=(w,h)=>({data:new Uint8ClampedArray(w*h*4)})
  const c=new Proxy({canvas,createImageData:pixels,getImageData:(x,y,w,h)=>pixels(w,h),
   createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})})
  return canvas
 }}
 t.after(()=>delete globalThis.document)
 const signatures=new Set()
 for(const id in guns){
  const parent=new T.Group(),unit={x:92,y:348,a:.81,team:0}
  parent.position.set(unit.x/M,0,unit.y/M);parent.rotation.y=-unit.a
  const {gun,mag,emitter}=firearm(parent,unit,id)
  parent.updateMatrixWorld(true)
  const shape=[]
  gun.traverse(o=>{
   assert.ok(o.matrixWorld.elements.every(Number.isFinite))
   if(!o.isMesh)return
   assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))
   assert.ok(o.scale.toArray().every(n=>n>0),id)
   shape.push([o.geometry.type,...o.scale.toArray(),...o.position.toArray()])
  })
  assert.ok(shape.length>=10&&emitter.position.x>0&&mag.parent===gun)
  signatures.add(JSON.stringify(shape))
  const {tip,port}=mount(unit,id)
  for(const [name,p] of [['muzzle',tip],['port',port]]){
   const v=gun.getObjectByName(name).getWorldPosition(new T.Vector3())
   near(v.x*M,p.x);near(v.z*M,p.y)
  }
  const local=new T.Box3().setFromObject(gun)
  assert.ok(!local.isEmpty()&&local.max.toArray().every(Number.isFinite))
 }
 assert.equal(signatures.size,22)
})
test('independent Deagle magazines survive switches and tactical reload uses the modified capacity',()=>{
 const g=raid({sidearm:'deagle',mods:maxMods})
 assert.equal(g.mag.ammo,45)
 g.key('Digit2');assert.deepEqual([g.gun,g.mag.ammo],['deagle',12])
 g.tick(.23);g.tap=true;g.tick(.01);assert.equal(g.mag.ammo,11)
 g.key('Digit1');assert.deepEqual([g.gun,g.mag.ammo],['m4',45])
 g.key('Numpad2');assert.equal(g.mag.ammo,11)
 g.key('KeyR');near(g.reload,1.65*.76*.78)
 for(let i=0;i<5;i++)g.tick(.25)
 assert.deepEqual([g.mag.ammo,g.mag.reserve],[12,59])
})
test('AWM swept shock rings stop at cover and never duplicate on frame boundaries',()=>{
 for(const wall of [0,200]){
  const g=raid({gun:'awm'})
  if(wall)g.map.blocks=[{x:g.p.x+wall,y:g.p.y,w:2,h:10,solid:true}]
  g.fire(g.p,'awm',0)
  assert.equal(g.fx.filter(f=>f.type==='mach').length,0)
  for(let i=0;i<14;i++)g.tick(1/60)
  const rings=g.fx.filter(f=>f.type==='mach')
  assert.equal(rings.length,wall?2:6)
  rings.forEach((f,i)=>near(f.x,g.p.x+guns.awm.muzzleOffset+12+i*102))
 }
})
test('advanced firearms only enter squads from S-06',()=>{
 const weapons=ids=>new Set(ids.flatMap(id=>squad(maps[id]).map(u=>u.weapon)))
 const start=weapons(mapList.slice(0,5)),late=weapons(mapList.slice(5))
 for(const id of ['ak12','p90','scar','saiga','m249','awm']){
  assert.equal(start.has(id),false);assert.equal(late.has(id),true)
 }
})
test('backpack and secure grids load every size including V3 2×2',()=>{
 assert.deepEqual(packs,[[4,4],[5,4],[6,5],[7,5],[8,6]])
 assert.deepEqual(safes,[[2,1],[2,2],[3,2],[3,3]])
 for(const [pack,dims] of packs.entries())for(const [safe,size] of safes.entries()){
  const g=raid(restore(JSON.stringify({version:1,pack,safe})))
  assert.deepEqual([g.pack.w,g.pack.h],dims);assert.deepEqual([g.safe.w,g.safe.h],size)
 }
})
test('all mod levels apply exact per-weapon bonuses, without changing base records',()=>{
 const original=structuredClone(guns)
 for(const [id,w] of Object.entries(guns)){
  assert.equal(effectiveGun(id),w)
  assert.equal(effectiveGun(id,fresh().mods),w)
  for(const n of [1,2,3]){
   const m=effectiveGun(id,{muzzle:n,mag:n,optic:n,ammo:n})
   near(m.alertRadius,530*[1,.85,.72,.6][n]);near(m.recoilScale,1-.12*n)
   assert.equal(m.mag,Math.ceil(w.mag*[100,115,130,150][n]/100))
   near(m.reload,w.reload*(1-.08*n))
   near(m.zoom,[1,1.06,1.12,1.2][n]);near(m.range,m.zoom*w.range)
   near(m.critChance,[0,.08,.16,.25][n]);near(m.damage,w.damage*(1+m.critChance))
   near(m.penetration,Math.min(1,w.penetration+[0,.08,.16,.26][n]))
   assert.equal(m.grade,['STD','AP','AP+','AP-X'][n])
  }
 }
 assert.deepEqual(guns,original)
})
test('effective alert, recoil, laser, ADS and crit resolve using the weapon at launch',t=>{
 const g=raid({lang:'en',mods:maxMods,sidearm:'deagle'})
 const unit=d=>({x:g.p.x+d,y:g.p.y,hp:100,armor:90,level:2,team:1,index:1})
 g.ads=1;near(g.adsZoom,1.111*1.2);near(laserHit(g).d,780)
 const close=unit(317),far=unit(319)
 g.enemies=[far,close]
 g.fire(g.p,'m4',0);near(g.recoil,.29*.64)
 assert.equal(close.focus,5);assert.equal(far.heard,undefined)
 g.key('Digit2')
 t.mock.method(Math,'random',()=>.24)
 assert.equal(g.travel(g.bullets[0],400),false)
 const result=damage(100,90,2,Math.round(31*1.25*1.5),.48)
 assert.deepEqual([close.hp,close.armor],[result.hp,result.armor])
 assert.ok(g.fx.some(f=>f.type==='number'&&f.str.startsWith('CRIT')&&f.color==='#ffda49'))
})
const lootStats={
 heart:[5,1,1,260000],protocol:[5,2,1,185000],serum:[5,1,2,145000],
 bar:[4,2,1,82000],sat:[4,2,2,95000],nvg:[4,2,1,76000],
 plate:[3,2,2,14500],thermal:[3,1,2,16800],blueprint:[3,2,1,11200],
 stim:[2,1,1,9500],frag:[2,1,1,6800],medbox:[2,2,1,7200]
}
test('all footprints fit, Dam preserves RNG and only high-risk bosses/safes roll crimson',()=>{
 assert.equal(appraiseTime(5),1.45)
 for(const [id,{w,h,tier,value}] of Object.entries(items)){
  assert.ok(auto(null,grid(w,h),{id}));assert.ok(value>0)
  if(lootStats[id])assert.deepEqual([tier,w,h,value],lootStats[id])
 }
 for(const type of ['safe','boss','supply','weapon','medical']){
  const r=random(81),seen=new Set()
  for(let i=0;i<500;i++){
   assert.ok(loot(type,r,0).every(id=>!(id in lootStats)))
   assert.ok(loot(type,r,.349).every(id=>items[id].tier<5))
   for(const item of container(type,0,0,.88,r).g.list)seen.add(item.id)
  }
  for(const id of ['heart','serum','protocol'])assert.equal(seen.has(id),type==='safe'||type==='boss')
 }
 const seen=new Set(),r=random(91)
 for(let i=0;i<500;i++)for(const id of loot('supply',r,.08))seen.add(id)
 for(const id of ['plate','thermal','blueprint','frag','medbox','stim'])assert.ok(seen.has(id),id)
 let calls=0
 assert.deepEqual(loot('safe',()=>{calls++;return 0},0),['drive','scope','chip','drive'])
 assert.equal(calls,5)
})
test('crimson appraisal lasts 1.45 seconds and triggers heartbeat and jackpot',()=>{
 const g=raid(),calls=[]
 g.sound={...silent,play(){},heart(){calls.push('heart')},gold(){calls.push('gold')}}
 g.open(container('boss',0,0,.35,()=>0))
 const i=g.loot.g.list[0];assert.equal(i.id,'heart')
 for(let j=0;j<86;j++)g.tick(1/60)
 assert.equal(i.known,false);assert.deepEqual(calls,['heart'])
 g.tick(1/60);assert.equal(i.known,true);assert.deepEqual(calls,['heart','gold'])
})
for(const bin of ['pack','safe'])test('Digit3 surgical kit from '+bin+' heals fully at 1.8s',()=>{
 const g=raid()
 g.p.hp=1;assert.ok(auto(null,g[bin],{id:'medbox',known:true}))
 assert.equal(g.medCount(),3);g.key('Digit3');assert.equal(g.heal,1.8)
 for(let i=0;i<107;i++)g.tick(1/60)
 assert.equal(g.p.hp,1);g.tick(1/60)
 assert.deepEqual([g.p.hp,g[bin].list.length,g.save.med],[100,0,2])
})

test('new shortcuts spend stock only on valid actions and keycards add one chip',()=>{
 const g=raid({keycard:2,stim:2})
 g.key('Digit5');assert.equal(g.save.plate,1)
 g.p.armor=0;g.key('Digit5');assert.deepEqual([g.save.plate,g.p.armor],[0,90])
 g.key('Digit4');g.key('Digit4');assert.deepEqual([g.save.stim,g.stimTime],[1,8])
 g.key('KeyG');g.key('KeyG');assert.equal(g.save.frag,0)
 g.tick(.25);g.tick(.21)
 assert.equal(g.fx.filter(f=>f.type==='boom').length,1);assert.equal(g.smoke.length,0)
 const box=g.near=container('safe',g.p.x,g.p.y,0,()=>0)
 const n=box.g.list.length
 g.key('KeyF');g.key('KeyF');g.key('KeyF')
 assert.deepEqual([g.save.keycard,box.g.list.length,box.g.list.at(-1).id],[1,n+1,'chip'])
})
for(const lang of ['zh-Hans','en'])test('Black Market purchases, caps and saved loadout in '+lang,t=>{
 const s={...fresh(),lang,credits:2000000},base=new Base(s),root={}
 globalThis.document={documentElement:{},getElementById:id=>id==='base'?root:null}
 t.after(()=>delete globalThis.document)
 base.act('store')
 const html=()=>root.innerHTML
 const disabled=i=>new RegExp('data-act="buy'+i+'"[^>]*disabled').test(html())
 const purchase=(i,price)=>{
  const before=s.credits
  assert.ok(html().includes('data-act="buy'+i+'"'))
  assert.equal(disabled(i),false)
  base.act('buy'+i)
  assert.equal(before-s.credits,price)
 }
 const capped=i=>{
  assert.ok(disabled(i))
  const before=structuredClone(s)
  base.act('buy'+i)
  assert.deepEqual(s,before)
 }
 const tab=id=>{
  base.act('mtab:'+id)
  assert.equal(base.marketTab,id)
  assert.ok(html().includes('data-act="mtab:'+id+'" class="on"'))
 }
 tab('guns')
 assert.ok(html().includes(translate(lang)('副武器','Sidearms')))
 assert.equal((html().match(/class="firearm"/g)||[]).length,22)
 capped(0);capped(2);purchase(5,8800);capped(5);purchase(12,48000);capped(12)
 assert.deepEqual([s.gun,s.sidearm],['awm','deagle'])
 tab('mods')
 for(const [i,prices] of [[13,[9500,24000,52000]],[14,[11000,28000,60000]],[15,[12500,32000,68000]],[16,[14000,36000,78000]]]){
  for(const price of prices)purchase(i,price)
  capped(i)
 }
 assert.deepEqual(s.mods,maxMods)
 tab('rigs')
 tab('gear')
 for(const [i,price] of [1500,4300,8900,16500,32000,58000].entries()){
  purchase(17+i,price);capped(17+i)
  assert.deepEqual([s.level,s.ap],[i+1,armor[i+1]])
 }
 for(const cost of [14000,42000,95000,185000])purchase(23,cost)
 for(const cost of [36000,110000,240000])purchase(24,cost)
 capped(23);capped(24)
 assert.deepEqual([s.pack,s.safe],[4,3])
 tab('supplies')
 for(const [index,key] of ['med','smoke','frag','stim','plate','keycard'].entries()){
  const max=key==='keycard'?5:9
  const price=[750,550,1800,2400,3200,12500][index]
  for(let n=s[key];n<max;n++)purchase(25+index,price)
  capped(25+index);assert.equal(s[key],max)
 }
 tab('guns')
 assert.ok(html().includes('AP-X · Mk.IV'))
 const deploy=base.deploy(translate(lang))
 assert.match(deploy,/Desert Eagle/);assert.match(deploy,/AP-X · Mk.IV/)
 assert.equal((deploy.match(/data-act="op[0-9]"/g)||[]).length,2)
 assert.deepEqual(restore(JSON.stringify(s)),s)
 const before=structuredClone(s)
 for(const action of ['mtab:__proto__','mtab:constructor','buy-1','buy999','buy__proto__','op2','buy13'])base.act(action)
 assert.equal(base.marketTab,'guns');assert.deepEqual(s,before)
 s.credits=0;base.render();capped(8)
})
test('malformed saves reject inherited names, mixed slots, bad caps and nested pollution',()=>{
 const s=restore('{"version":1,"op":2,"gun":"deagle","sidearm":"__proto__","mods":{"__proto__":{"bad":1},"ammo":4,"optic":-1,"muzzle":2,"mag":"3","constructor":3},"pack":5,"safe":4,"frag":10,"plate":-1,"keycard":6,"stim":null,"stash":["constructor","heart"]}')
 assert.deepEqual(s,{...fresh(),op:2,mods:{muzzle:2,mag:0,optic:0,ammo:0},stash:['heart']})
 assert.equal({}.bad,undefined)
 for(const id of ['m4','constructor','toString',{},['deagle'],null])
  assert.equal(restore(JSON.stringify({version:1,sidearm:id})).sidearm,'m9')
 assert.deepEqual(restore('{"version":1,"gun":"sr","safe":1}'),{...fresh(),gun:'sr',safe:1})
})
test('KIA clears both slots and carried stock but preserves keycards and all permanent progress',()=>{
 const s={...fresh(),sidearm:'deagle',gun:'m249',mods:maxMods,pack:4,safe:3,keycard:2,unlocked:7,cleared:['dam','rail']}
 const g=new Raid(s,silent)
 auto(null,g.safe,{id:'heart',known:true})
 g.finish(false)
 const saved=restore(JSON.stringify(s))
 assert.deepEqual([saved.gun,saved.sidearm,saved.level,saved.ap],['m9','m9',0,0])
 assert.deepEqual([saved.med,saved.smoke,saved.frag,saved.stim,saved.plate],[0,0,0,0,0])
 assert.deepEqual([saved.mods,saved.pack,saved.safe,saved.keycard,saved.cleared,saved.unlocked,saved.stash],[maxMods,4,3,2,['dam','rail'],7,['heart']])
 const success={...fresh(),gun:'scar',sidearm:'deagle'}
 settle(success,{success:true,kills:1,secured:[]})
 assert.deepEqual([success.gun,success.sidearm,success.frag,success.stim,success.plate],['scar','deagle',1,1,1])
})
