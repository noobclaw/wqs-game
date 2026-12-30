import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../vendor/three.module.min.js'
import {world,blocked,W,H,spawn,lever,sites} from '../src/core/map.js'
import {maps,mapList} from '../src/core/maps.js'
import {exits,advance,newExit} from '../src/core/extraction.js'
import {fresh,restore,accessible} from '../src/core/save.js'
import {dist,detonate} from '../src/core/combat.js'
import {items,loot,total} from '../src/core/items.js'
import {container} from '../src/core/inventory.js'
import {time,translate} from '../src/core/i18n.js'
import {trace} from '../src/game/ballistics.js'
import {clear} from '../src/game/vision.js'
import {squad,patrol,think} from '../src/game/ai.js'
import {Raid} from '../src/game/engine.js'
import {random} from '../src/game/paint.js'
import {finish} from '../src/game/textures3d.js'
import {makeCamera,cutaway} from '../src/game/space3d.js'
import {TacticalView} from '../src/game/renderer3d.js'
import {Base,report,download} from '../src/game/ui.js'
import {chart} from '../src/game/chart.js'
import {floor} from '../src/game/terrain.js'
import {images} from '../src/game/assets.js'

const silent=new Proxy({},{get:()=>()=>{}})
const raid=(map,lang='zh-Hans')=>new Raid({...fresh(),map,lang},silent)
const specs={
 dam:['01',360,1,0,12,'Anvil',260,120,'m4',1],
 rail:['02',360,1.15,.08,13,'Railhammer',275,125,'m4',1],
 ridge:['03',360,1.3,.14,14,'Timberwolf',285,130,'sr',1],
 port:['04',360,1.45,.2,14,'Helmsman',305,135,'m870',1],
 drydock:['05',360,1.6,.26,15,'Torch',325,145,'m4',1],
 terminal:['06',360,1.75,.32,16,'Ignition',345,155,'m4',2],
 outpost:['07',360,1.95,.38,16,'Scorpion',365,165,'m4',2],
 canyon:['08',360,2.15,.44,17,'Sidewinder',385,175,'sr',2],
 refinery:['09',390,2.35,.5,18,'Furnace',410,185,'m4',2],
 frostline:['10',390,2.6,.56,18,'Kodiak',435,195,'m870',2],
 silo:['11',390,2.8,.62,19,'Frostbite',460,205,'sr',2],
 polar:['12',390,3,.68,20,'Aurora',485,215,'m4',2],
 lab:['13',390,3.25,.74,20,'Warden',510,225,'m4',2],
 nexus:['14',420,3.5,.8,21,'Obsidian',535,240,'sr',3],
 vault:['15',420,3.8,.88,22,'Zero Prime',560,260,'m4',3]
}
const lighting={
 // sky, fog density, directional color and intensity, door light
 dam:[0x1b2630,.0065,0xffe1b0,2.55,0xffa536],
 rail:[0x26313a,.0061,0xffdfb8,2.4,0xffcc71],
 ridge:[0x16241f,.007,0xffbe7d,2.1,0xffb355],
 port:[0x16242f,.0072,0xdceaff,2.25,0xffae4a],
 drydock:[0x1c212b,.0074,0xc8d9eb,1.94,0xff8f2d],
 terminal:[0x2a1f1c,.0071,0xff9d5c,2.35,0xff743b],
 outpost:[0x423121,.0055,0xffd99e,2.95,0xffc161],
 canyon:[0x3b2316,.0082,0xff9b4a,2.32,0xffad39],
 refinery:[0x2e1819,.0075,0xff7d47,2.12,0xff6035],
 frostline:[0x243b4d,.0056,0xeaf6ff,2.65,0xffa63d],
 silo:[0x152333,.0076,0xb0dcff,1.98,0xff922f],
 polar:[0x0b1f26,.0071,0x9deeff,1.56,0x65ffdf],
 lab:[0x09111c,.0078,0x82b7ff,1.55,0x52edff],
 nexus:[0x170c16,.0073,0xb496ff,1.68,0xff5268],
 vault:[0x0d1219,.0069,0xc6dcff,2.05,0xffcb52]
}
const halls=[2,3,3,2,3,1,2,3,1,3,4,2,3,3,4]
test('macro layouts span four building counts, seven insertion regions and fifteen palettes',()=>{
 const all=mapList.map(id=>maps[id])
 assert.deepEqual(all.map(m=>m.buildings.length),halls)
 assert.ok(new Set(all.map(m=>m.buildings.length)).size>=4)
 assert.equal(new Set(all.map(({theme:t})=>JSON.stringify([t.sky,t.sun,t.lamp]))).size,15)
 assert.ok(all.filter(m=>m.partitions?.length).length>=12)
 assert.deepEqual([...new Set(all.flatMap(m=>m.buildings.map(s=>s.doors.length)))].sort(),[1,2,3,4])
 const wet=all.filter(m=>m.water?.length&&m.bridges?.length)
 assert.ok(wet.length>=4)
 assert.equal(new Set(wet.map(m=>JSON.stringify([m.water,m.bridges]))).size,wet.length)
 const band=(v,max)=>Math.floor(v*3/max)
 assert.equal(new Set(all.map(({spawn:p})=>[band(p.x,W),band(p.y,H)].join())).size,7)
 assert.deepEqual(maps.rail.rails.map(([x,y,len,v])=>[x,len,v]),[[0,W,false],[0,W,false]])
 for(const id of ['ridge','canyon'])assert.ok(!maps[id].roads.length&&maps[id].trails.length)
 for(const id of ['canyon','polar'])assert.ok(world(id).blocks.some(b=>b.s==='rockRidge'))
 assert.ok(world('frostline').blocks.some(b=>b.s==='trenchSandbag'))
 assert.equal(maps.polar.theme.hemiSky,0x59e6c3)
 const refinery=world('refinery')
 assert.ok(refinery.blocks.some(b=>b.s==='throne'))
 assert.equal(refinery.boxes.filter(b=>b.type==='safe'&&cutaway(refinery.buildings[0],b)).length,2)
 assert.deepEqual(maps.refinery.buildings[0].slice(1),[640,448,1280,1024])
 assert.deepEqual(maps.drydock.buildings[0].slice(3),[1088,512])
 assert.ok(world('silo').blocks.some(b=>b.s==='siloCap'&&b.x===1280&&b.y===960))
})
test('water blocks movement off deck while bullets and sight cross between dry banks',()=>{
 for(const [id,count] of Object.entries({port:2,drydock:3,terminal:1,frostline:3})){
  const m=world(id)
  assert.equal(m.bridges.length,count)
  for(const [x,y,w,h] of m.bridges){
   const vertical=h>w
   for(let t=-20;t<=(vertical?h:w)+20;t+=4)
    assert.ok(!blocked(m,x+(vertical?w/2:t),y+(vertical?t:h/2)),id+' bridge '+[x,y,t])
  }
  const [x,y,w,h]=m.water[0],across=w<h
  let tested=0
  for(let t=64;t<(across?h:w)-64;t+=16){
   const p={x:x+(across?-32:t),y:y+(across?t:-32)},d=(across?w:h)+64
   const dx=+across,dy=1-dx,q={x:p.x+dx*d,y:p.y+dy*d}
   if(blocked(m,p.x,p.y)||blocked(m,q.x,q.y)||m.bridges.some(([a,b,u,v])=>across?p.y>=b&&p.y<=b+v:p.x>=a&&p.x<=a+u))continue
   assert.ok(blocked(m,(p.x+q.x)/2,(p.y+q.y)/2),id)
   const g={map:m,p,smoke:[],enemies:[]}
   if(!clear(g,p,q)||trace(g,p,dx,dy,p,d).hit)continue
   tested++
  }
  assert.ok(tested>=3,id+' clear cross-channel shots '+tested)
 }
})
test('each polar pass and fortified canal crossing independently reconnects the two banks',()=>{
 for(const id of ['polar','frostline']){
  const m=world(id),goal=id==='polar'?m.squad.find(p=>p.type==='boss'):m.exits[0]
  const reaches=bridges=>flood({...m,bridges}).some(p=>dist(p,goal)<17)
  assert.equal(m.bridges.length,id==='polar'?2:3)
  assert.equal(reaches([]),false,id+' shoreline bypass')
  for(const bridge of m.bridges)assert.ok(reaches([bridge]),id+' crossing '+bridge)
 }
})
test('sector layouts and patrols are independent, with Dam as the legacy default',()=>{
 assert.deepEqual(mapList,Object.keys(specs))
 assert.equal(mapList.length,15)
 assert.deepEqual([W,H],[2560,1920])
 const all=mapList.map(world),m=world()
 assert.equal(m.id,'dam')
 assert.deepEqual([m.spawn,m.lever,m.sites.map(s=>[...s])],[spawn,lever,sites])
 assert.deepEqual(m.exits.map(({id,x,y,hold})=>({id,x,y,hold})),exits)
 assert.deepEqual(squad(),squad(m))
 for(const field of ['blocks','sites','lever','spawn','bossName','flanks','routePreview','squad']){
  assert.equal(new Set(all.map(o=>JSON.stringify(o[field]))).size,15,field)
 }
 for(const i of [0,1,2])assert.equal(new Set(all.map(m=>[m.exits[i].x,m.exits[i].y].join())).size,15)
 assert.equal(new Set(all.map(m=>JSON.stringify([m.roads,m.trails]))).size,15)
 assert.equal(new Set(all.map(m=>JSON.stringify(m.buildings))).size,15)
 for(const [i,map] of all.entries()){
  const act=Math.floor(i/3)
  assert.deepEqual([map.id,map.stage,map.act,map.biome],[mapList[i],i+1,act+1,['temperate','port','desert','arctic','night'][act]])
  assert.deepEqual(map.bossStats,{hp:specs[map.id][6],armor:specs[map.id][7],weapon:specs[map.id][8]})
  if(i){
   const prev=all[i-1]
   assert.ok(map.tierBoost>prev.tierBoost&&map.lootMult>prev.lootMult&&map.squad.length>=prev.squad.length)
   for(const type of ['guard','elite','boss','rival']){
    const unit=m=>squad(m).find(u=>u.type===type)
    assert.ok(unit(map).hp>unit(prev).hp&&unit(map).armor>unit(prev).armor,type)
   }
  }
  const freshMap=world(map.id)
  assert.notEqual(map.boxes[0].g,freshMap.boxes[0].g)
  assert.notEqual(map.barrels[0],freshMap.barrels[0])
  assert.notEqual(map.blocks[0],freshMap.blocks[0])
 }
})
test('campaign guard, escort and rival loadouts reach both advertised stat endpoints',()=>{
 const stats=id=>['guard','elite','rival'].map(type=>{
  const u=squad(maps[id]).find(u=>u.type===type)
  return [u.hp,u.maxArmor]
 })
 assert.deepEqual(stats('dam'),[[68,0],[100,55],[115,65]])
 assert.deepEqual(stats('vault'),[[118,45],[175,115],[195,120]])
 assert.equal(squad(maps.rail)[0].weapon,'mp5')
 const end=squad(maps.vault)
 assert.ok(end.filter(u=>u.type==='guard').every(u=>u.weapon==='m4'))
 for(const gun of ['sr','m870'])assert.ok(end.some(u=>u.type==='elite'&&u.weapon===gun))
 assert.ok(end[0].cd<squad()[0].cd)
})
test('Silo crossfire cannot alert the insertion sentry during appraisal',t=>{
 const rng=Math.random
 t.after(()=>{Math.random=rng})
 for(const seed of [1,38,91]){
  Math.random=random(seed)
  const g=raid('silo'),u=g.enemies[0]
  g.key('KeyF')
  for(let i=0;i<360;i++)g.update(1/60)
  assert.deepEqual([u.x,u.y,g.p.hp,g.p.armor],[u.home.x,u.home.y,100,90])
 }
})
test('fuel farms support long detonation chains and the observatory has extra weapons',()=>{
 for(const id of ['terminal','refinery']){
  const {barrels}=world(id)
  let count=0
  detonate(barrels,barrels[0],()=>count++)
  assert.ok(count>=5,id+' ignition chain '+count)
 }
 const weapons=id=>world(id).boxes.filter(b=>b.type==='weapon').length
 assert.ok(weapons('polar')>weapons('silo'))
})
test('save migration only admits own string map IDs',()=>{
 assert.equal(fresh().map,'dam')
 for(const map of [...mapList,'__proto__','constructor','toString','north',[],['lab'],{},null,12,undefined]){
  const legacy=restore(JSON.stringify({version:1,map}))
  assert.equal(legacy.map,mapList.includes(map)?map:'dam')
  assert.equal(legacy.unlocked,mapList.includes(map)?maps[map].stage:1)
  const s=restore(JSON.stringify({...fresh(),map,cleared:[map,map]}))
  assert.deepEqual(s.cleared,mapList.includes(map)?[map]:[])
  assert.equal(s.map,legacy.map)
  assert.equal(s.unlocked,Math.min(15,legacy.unlocked+Number(mapList.includes(map))))
 }
})
test('progression respects locked saves, damaged fields, free selection and the final stage cap',()=>{
 const s=fresh()
 assert.deepEqual([s.cleared,s.unlocked,s.freeSelect],[[],1,false])
 assert.deepEqual(mapList.filter(id=>accessible(s,id)),['dam'])
 for(const value of [-1,0,16,1.5,'15',null,[],{}]){
  const loaded=restore(JSON.stringify({...s,map:'vault',freeSelect:value,unlocked:value,cleared:value}))
  assert.deepEqual(loaded,s)
 }
 const free=restore(JSON.stringify({...s,freeSelect:true,map:'vault'}))
 assert.equal(free.map,'vault')
 assert.ok(mapList.every(id=>accessible(free,id)))
 assert.equal(accessible(free,'__proto__'),false)
 for(const [i,id] of mapList.entries()){
  assert.equal(accessible(s,id),true)
  s.map=id
  const g=new Raid(s,silent)
  g.finish(true)
  assert.equal(g.result.nextSector,mapList[i+1])
  assert.equal(s.unlocked,Math.min(15,i+2))
  assert.deepEqual(s.cleared,mapList.slice(0,i+1))
  const replay=new Raid(s,silent)
  replay.finish(true)
  assert.equal(replay.result.nextSector,undefined)
  assert.deepEqual(restore(JSON.stringify(s)).cleared,s.cleared)
 }
 const practice=new Raid({...fresh(),freeSelect:true,map:'polar'},silent)
 practice.finish(true)
 assert.deepEqual([practice.save.unlocked,practice.save.cleared],[13,['polar']])
})
test('Dam retains the V3.1 seeded sequence including dead drops and the RNG overload',()=>{
 const next=random(1540)
 const expected={
  starter:['aid','cell','tag','ammo'],supply:['ammo','lens','radio','knife'],medical:['shot','aid','shot','cell'],
  office:['files','drive','scope'],weapon:['ammo','scope','knife','watch'],safe:['drive','tag','crest','watch'],
  guard:['cell','tag','wire'],elite:['tag','files','drive'],boss:['chip','watch','tag','radio'],
  rival:['drive','tag','files','tag','ammo','watch']
 }
 for(const [type,ids] of Object.entries(expected))assert.deepEqual(loot(type,next,maps.dam.tierBoost),ids)
 assert.deepEqual(container('weapon',1,2,()=>0).g.list.map(i=>i.id),['ammo','scope','knife','drive'])
})
test('packed loot value, tier and gold density increase strictly at each risk level',()=>{
 let previous=[0,0,0]
 for(const id of mapList){
  const rng=random(7),ids=[]
  for(let i=0;i<2000;i++)for(const type of ['safe','weapon','medical','office','supply']){
   const box=container(type,0,0,maps[id].tierBoost,rng)
   ids.push(...box.g.list.map(i=>i.id))
  }
  const values=[total(ids)/10000,ids.reduce((a,k)=>a+items[k].tier,0)/ids.length,ids.filter(k=>items[k].tier===4).length/ids.length]
  values.forEach((n,i)=>assert.ok(n>previous[i],id+' '+values+' vs '+previous))
  previous=values
 }
})
test('advance uses supplied hold durations, including interruption at a different exit',()=>{
 const s=newExit(),custom=[{id:'A',hold:7}]
 advance(s,'A',6,false,custom)
 assert.deepEqual([s.progress,s.done],[6,false])
 advance(s,'B',1,false,custom)
 assert.deepEqual([s.progress,s.id],[0,null])
 advance(s,'A',7,false,custom)
 assert.deepEqual([s.progress,s.done],[7,true])
})

function flood(map){
 const q=[map.spawn],seen=new Set([map.spawn.x+map.spawn.y*W])
 for(let i=0;i<q.length;i++)for(const [dx,dy] of [[16,0],[-16,0],[0,16],[0,-16]]){
  const x=q[i].x+dx,y=q[i].y+dy,k=x+y*W
  if(seen.has(k)||blocked(map,x,y))continue
  seen.add(k);q.push({x,y})
 }
 return q
}
for(const id of mapList){
 test(id+' objectives, squad, patrols and door approaches are connected on a 16px grid',()=>{
  const m=world(id),q=flood(m)
  // Include unmarked rooms and pockets between props, even if they contain no loot.
  if(id!=='dam'){
   let open=0
   for(let y=m.spawn.y%16;y<H;y+=16)for(let x=m.spawn.x%16;x<W;x+=16){
    if(!blocked(m,x,y))open++
   }
   assert.equal(q.length,open,'isolated walkable grid cells')
  }
  assert.equal(m.buildings.length,halls[m.stage-1])
  assert.deepEqual(m.buildings,m.sites.filter(s=>s.roof))
  assert.deepEqual(m.exits.map(z=>[z.id,z.hold]),[['A',6],['B',4],['C',3]])
  assert.deepEqual(m.doors,m.buildings.flatMap(b=>b.doors))
  const g=raid(id)
  g.dropSupply()
  const points=[m.spawn,m.lever,g.map.airdropPoint,...m.exits,...m.boxes,...m.squad,...m.flanks.flat()]
  for(const site of m.buildings){
   assert.equal(site.roof,true)
   const {x,y,w,h}=site
   assert.ok(site.doors.length>=1&&site.doors.length<=4)
   if(id!=='dam')assert.ok(site.partitions.length>0)
   const sides=site.doors.map(([u,v])=>v===y?'N':v===y+h?'S':u===x?'W':u===x+w?'E':null)
   assert.deepEqual(sides,site.mask??['N','S','W','E'])
   for(const [side,len] of [['N',w],['S',w],['W',h],['E',h]]){
    if(sides.includes(side))continue
    for(let t=0;t<len;t+=16){
     const px='NS'.includes(side)?x+t:side==='E'?x+w:x
     const py='WE'.includes(side)?y+t:side==='S'?y+h:y
     assert.ok(blocked(m,px,py,1),'gap in closed wall '+site.id+' '+side)
    }
   }
   for(const [x,y,r] of site.doors){
    const a=Math.round(Math.cos(r)),b=Math.round(Math.sin(r))
    for(const offset of [-46,0,46]){
     assert.equal(blocked(m,x+offset*a,y+offset*b),false,'threshold '+[x,y,offset])
    }
    for(const t of [-64,64]){
     assert.equal(blocked(m,x+t*a,y+t*b,1),true,'missing door jamb '+[x,y])
     // Allow a split into two lanes immediately behind a door (Dam HQ).
     const depth=t/2
     points.push({x:x+depth*b,y:y-depth*a})
     assert.ok([-40,0,40].some(d=>!blocked(m,x+t*b+d*a,y-t*a+d*b)),'sealed approach '+[x,y,t])
    }
   }
  }
  for(const p of points){
   const note=(p.type||p.id||'point')+' '+[p.x,p.y]
   assert.equal(blocked(m,p.x,p.y),false,'blocked '+note)
   assert.ok(q.some(other=>dist(p,other)<17),'unreachable '+note)
  }
  const route=m.routePreview
  assert.deepEqual(route[0],[m.spawn.x,m.spawn.y])
  assert.deepEqual(route.at(-1),[m.exits[0].x,m.exits[0].y])
  for(let i=1;i<route.length;i++){
   const [x,y]=route[i-1],[u,v]=route[i]
   const steps=Math.ceil(Math.hypot(u-x,v-y))
   for(let j=0;j<=steps;j++)assert.equal(blocked(m,x+(u-x)*j/steps,y+(v-y)*j/steps),false,'route segment '+i)
  }
 })
 test(id+' physical loot and drum footprints clear all walls, cover and each other',()=>{
  const m=world(id)
  const objects=[...m.boxes,...m.barrels].map(p=>({...p,w:({safe:60,weapon:64,medical:38})[p.type]??(p.type?52:36),h:p.type==='safe'?52:36}))
  objects.push(...m.blocks,...(m.water??[]).map(([x,y,w,h])=>({x:x+w/2,y:y+h/2,w,h})))
  for(const [i,p] of objects.entries())for(const b of objects.slice(i+1)){
   assert.ok(Math.abs(b.x-p.x)>=(b.w+p.w)/2||Math.abs(b.y-p.y)>=(b.h+p.h)/2,'collision '+[p.x,p.y,b.x,b.y])
  }
  const kinds=new Set(m.blocks.map(b=>b.s))
  for(const kind of {dam:['treeGreen_large'],port:['containerTallRed','containerTallBlue','containerRed','containerBlue','containerOchre','containerSteel'],
   outpost:['rockDesert','blastWall','solarPanel','fuelTank','tank_sand','sandbagBeige'],lab:['cryoPod','serverRack','labConsole','tank_dark']}[id]??[])assert.ok(kinds.has(kind),kind)
  if(m.biome==='arctic')for(const kind of ['pineSnow','iceBarrier','siloCap','tank_arctic'])assert.ok(kinds.has(kind),kind)
  if(id==='outpost')assert.equal([...kinds].some(k=>k.startsWith('tree')),false)
 })
 test(id+' starter F prompt, sight line and uninterrupted six-second appraisal',()=>{
  const g=raid(id),b=g.map.boxes[0],first=g.enemies[0]
  assert.equal(b.type,'starter')
  assert.equal(g.near,b)
  assert.ok(dist(g.p,b)<88)
  assert.ok(dist(g.p,first)>415)
  assert.equal(clear(g,g.p,b),true)
  g.key('KeyF')
  assert.equal(g.loot,b)
  for(let i=0;i<360;i++){
   g.update(1/60)
   assert.deepEqual([g.p.hp,g.p.armor,first.x,first.y],[100,90,first.home.x,first.home.y])
  }
  assert.deepEqual(b.g.list.map(i=>i.known),[true,true,true,true])
 })
 test(id+' sector boss, rewards, patrol routing and crate selection',()=>{
  const g=raid(id),m=g.map,boss=g.enemies.find(u=>u.type==='boss')
  assert.deepEqual([m.code,m.duration,m.lootMult,m.tierBoost,g.enemies.length,m.bossName[1],boss.hp,boss.armor,boss.weapon,m.boxes.filter(b=>b.type==='safe').length],specs[id].slice(0,10))
  assert.equal(cutaway(m.buildings.find(s=>s.id===m.bossSite),boss),true)
  const rivals=g.enemies.filter(u=>u.type==='rival')
  assert.equal(rivals.length,2)
  assert.notDeepEqual(m.flanks[0],m.flanks[1])
  for(const u of rivals){
   const loop=m.flanks[u.index%2]
   const start=dist(u,loop[0])<38?1:0
   assert.equal(patrol(u,m),loop[start])
   for(let step=0;step<loop.length;step++){
    Object.assign(u,loop[(start+step)%loop.length])
    assert.equal(patrol(u,m),loop[(start+step+1)%loop.length])
   }
   assert.equal(u.way,start)
  }
  g.strike(boss,2000,0,g.p)
  assert.deepEqual(g.message,[m.bossName[0]+'已倒下 · 搜索金色战利品',m.bossName[1]+' down · Secure legendary loot'])
  assert.equal(g.boss,true)
  assert.equal(m.boxes.at(-1).type,'boss')
  const z=m.rivalZone,caseInZone=m.boxes.find(b=>b.x>z.x&&b.y>z.y&&b.x<z.x+z.w&&b.y<z.y+z.h)
  const scout=rivals[0]
  g.enemies=[scout]
  Object.assign(scout,{x:caseInZone.x,y:caseInZone.y})
  think(g,scout,.01)
  assert.equal(scout.goal,caseInZone)
  assert.equal(scout.scavenged.length,2)
  assert.equal(m.boxes[0].opened,false)
 })
 test(id+' powered B, drop-pack C, A and timeout follow the active raid',()=>{
  for(const key of ['A','B','C']){
   const g=raid(id)
   g.enemies=[]
   const zone=g.map.exits.find(z=>z.id===key)
   if(key==='B'){
    Object.assign(g.p,g.map.lever)
    g.nearby();g.key('KeyF')
    assert.equal(g.ex.gate,50)
   }
   Object.assign(g.p,{x:zone.x,y:zone.y})
   assert.equal(g.zone,zone)
   if(key==='C'){
    g.update(.1);assert.equal(g.ex.progress,0)
    g.key('KeyF');assert.equal(g.pack.w,0)
   }
   for(let j=0;j<zone.hold*60-1;j++)g.update(1/60)
   assert.equal(g.result,undefined)
   g.update(1/60)
   assert.equal(g.result.exit,key)
   assert.equal(g.result.success,true)
   assert.deepEqual(g.save.cleared,[id])
   assert.equal(g.save.unlocked,Math.min(15,g.map.stage+1))
  }
  const g=raid(id)
  g.clock=g.map.duration-.1;g.update(.05)
  assert.equal(g.result,undefined)
  g.update(.06);assert.equal(g.result.success,false)
  assert.deepEqual([g.save.cleared,g.save.unlocked],[[],1])
 })
}

// Canvas is the platform boundary. Record actual draw calls from the HUD,
// chart and PNG exporter, and run real Three.js transforms without a GPU.
function canvas(){
 const c={labels:[],draws:[],clientWidth:870,clientHeight:658,getContext:()=>ctx,toDataURL:()=> 'data:image/png;base64,'}
 const pixels=(w,h)=>({data:new Uint8ClampedArray(w*h*4)})
 const gradient=()=>({addColorStop(){}})
 const ctx=new Proxy({canvas:c,createImageData:pixels,getImageData:(x,y,w,h)=>pixels(w,h),
  createRadialGradient:gradient,createLinearGradient:gradient,createConicGradient:gradient,
  measureText:v=>({width:String(v).length*8}),fillText:(s,x,y)=>c.labels.push([s,x,y]),
  drawImage:img=>c.draws.push(img)},{get:(o,k)=>o[k]??(()=>{})})
 return c
}
function mockDOM(t){
 const base={},overlay={replaceChildren(){}},output=[],links=[]
 globalThis.document={documentElement:{},getElementById:id=>id==='base'?base:id==='overlay'?overlay:null,
  createElement(tag){
   if(tag==='a')return {click(){links.push(this.download)}}
   const c=canvas();output.push(c);return c
  }}
 t.after(()=>delete globalThis.document)
 return {base,overlay,output,links}
}
test('live bilingual selector, deploy, sector boss contract, debrief and PNG',t=>{
 const {base,overlay,output,links}=mockDOM(t)
 for(const lang of ['zh-Hans','en']){
  const tr=translate(lang),s={...fresh(),lang},lobby=new Base(s)
  lobby.render()
  assert.equal(base.innerHTML.match(/🔒/g).length,2)
  assert.ok(base.innerHTML.includes(tr('进度','Progress')+' 0 / 15'))
  lobby.act('act:4')
  lobby.act('map:vault')
  assert.deepEqual([lobby.actTab,lobby.map.id,s.map],[4,'dam','dam'])
  assert.equal(base.innerHTML.match(/🔒/g).length,3)
  lobby.act('settings')
  assert.ok(overlay.innerHTML.includes('data-pref="freeSelect"'))
  assert.ok(overlay.innerHTML.includes(tr('自由选图模式（解锁全部 15 张战区）','Free-select all 15 sectors')))
  lobby.act('close')
  const cleared=raid('dam',lang)
  cleared.finish(true);report(cleared)
  assert.ok(base.innerHTML.includes(tr('新战区已解锁','Sector unlocked')+' · S-02 '+tr(maps.rail.zh,maps.rail.en)))
  assert.ok(base.innerHTML.includes('data-act="next"'))
  const unlocked=new Base(cleared.save)
  unlocked.act('map:rail')
  assert.equal(unlocked.map.id,'rail')
  assert.ok(base.innerHTML.includes('1/3')&&base.innerHTML.includes('✓'))
  s.freeSelect=true
  for(const id of mapList){
   const before=s.map
   lobby.act('act:'+(maps[id].act-1))
   assert.equal(s.map,before)
   lobby.act('map:'+id)
   const html=base.innerHTML,m=maps[id]
   assert.equal(s.map,id)
   assert.equal(lobby.map.id,id)
   assert.deepEqual([...html.matchAll(/data-act="map:(\w+)"/g)].map(a=>a[1]),mapList.slice(lobby.actTab*3,lobby.actTab*3+3))
   assert.equal(html.match(/data-act="act:/g).length,5)
   assert.ok(html.includes('S-'+m.code)&&!html.includes('🔒'))
   assert.equal(html.match(/aria-pressed="true"/g).length,2)
   assert.ok(html.includes('data-act="map:'+id+'" aria-pressed="true"'))
   for(const str of [m.eyebrow,'<h1>'+tr(m.zh,m.en)+'</h1>',time(m.duration),tr(...m.risk),tr(...m.bossName),'// '+m.code+'</em>'])assert.ok(html.includes(str),str)
   const g=raid(id,lang)
   g.finish(false);report(g)
   const title='ZEROSECTOR // '+m.code+' · '+tr(m.zh,m.en)
   assert.ok(base.innerHTML.includes(title))
   download(g)
   assert.ok(links.at(-1).startsWith('ZeroSector-'+m.code+'-'))
   assert.ok(output.at(-1).labels.some(([v])=>v.startsWith(title)))
  }
  lobby.act('map:__proto__')
  assert.equal(lobby.map.id,'vault')
  lobby.act('ops')
  assert.ok(base.innerHTML.includes(tr('击败战区头目','Defeat a sector boss')))
 }
})
test('floor and radar atlas identities follow the sector across both lobby sizes and tactical view',t=>{
 mockDOM(t)
 globalThis.Path2D=class{rect(){}}
 globalThis.devicePixelRatio=1
 images.prop_safe={}
 t.after(()=>{delete globalThis.Path2D;delete globalThis.devicePixelRatio;delete images.prop_safe})
 const floors=new Map(),atlases=new Map()
 for(const id of [...mapList,'dam']){
  const g=raid(id),m=g.map,c=canvas()
  const f=floor(m)
  if(floors.has(id))assert.notEqual(f,floors.get(id),'old floor evicted')
  assert.equal(f,floor(m))
  floors.set(id,f)
  for(const [w,h,live] of [[870,366,false],[674,301,false],[900,525,true]]){
   c.clientWidth=w;c.clientHeight=h;c.labels=[];c.draws=[]
   chart(c,m,'en',live?g:null)
   const atlas=c.draws.at(-1)
   assert.ok(atlas.draws.includes(f))
   if(w===870&&atlases.has(id))assert.notEqual(atlas,atlases.get(id),'old atlas evicted')
   if(w!==870)assert.equal(atlas,atlases.get(id))
   atlases.set(id,atlas)
   const labels=c.labels.map(([s])=>s)
   for(const z of m.exits)assert.ok(labels.some(s=>s.startsWith(z.en)),z.en)
   for(const site of m.sites.slice(1))assert.ok(labels.includes(site.en),site.en)
   assert.ok(labels.includes(live?'Power lever':m.sites[0].en))
   assert.deepEqual([c.width,c.height],[w,h])
  }
 }
 assert.equal(new Set(floors.values()).size,15)
 assert.equal(new Set(atlases.values()).size,15)
})
test('TacticalView switches all sectors, disposes transient GPU resources and retains shared PBR channels',t=>{
 mockDOM(t)
 const hud=canvas(),mouse={x:886,y:360}
 const view=Object.assign(Object.create(TacticalView.prototype),{
  c:hud.getContext(),w:1280,h:720,d:1,eye:makeCamera(1280/720),focus:new T.Vector3(),
  ibl:{texture:new T.Texture()},renderer:{render(scene){scene.updateMatrixWorld()}}
 })
 const textures=m=>[m.map,m.roughnessMap,m.bumpMap]
 const shared=['earth','rib','road','slab','steel','fabric','wall','concrete','asphalt','sand','snow','leaves'].map(k=>finish(k))
 for(const m of Object.values(maps))shared.push(finish(m.theme.field,16,13))
 const snapshots=shared.map(m=>[m,m.color.getHex(),m.vertexColors,textures(m)])
 const counts=[],disposals=new Map()
 let releases=0,starts=0
 const watch=o=>o.addEventListener('dispose',()=>releases++)
 for(const id of [...mapList,'dam','port','outpost','frostline','lab','vault','dam','rail','port','outpost','frostline','silo','lab','vault','dam']){
  const g=raid(id,starts%2?'en':'zh-Hans'),m=g.map,theme=m.theme,tr=translate(g.save.lang)
  hud.labels=[]
  view.begin(g)
  assert.equal(releases,starts*3)
  for(const count of disposals.values())assert.equal(count,1)
  disposals.clear()
  starts++
  const scene=view.scene
  watch(scene.getObjectByName('field').material)
  watch(scene.getObjectByName('surfaceWear').material.map)
  watch(scene.getObjectByName('static').children[0])
  view.camera(g,mouse,.016);view.draw(g,mouse)
  const light=lighting[id]
  assert.equal(theme.lamp,light[4])
  assert.ok(scene.children.some(o=>o.isPointLight&&o.color.getHex()===theme.lamp))
  assert.deepEqual([scene.background.getHex(),scene.fog.color.getHex(),scene.fog.density,view.sun.color.getHex(),view.sun.intensity],
   [light[0],...light.slice(0,3),light[3]])
  const hemi=scene.children.find(o=>o.isHemisphereLight)
  assert.deepEqual([hemi.color.getHex(),hemi.groundColor.getHex(),hemi.intensity,scene.environmentIntensity,view.renderer.toneMappingExposure],
   [theme.hemiSky,theme.hemiGround,theme.hemiIntensity,theme.environmentIntensity,theme.toneMappingExposure])
  if(m.biome==='arctic'){
   assert.equal(theme.field,'snow')
   assert.equal(scene.getObjectByName('field').material.bumpMap,finish('snow',16,13).bumpMap)
  }
  const texts=hud.labels.map(a=>a[0])
  assert.ok(texts.includes(m.code+'   /   '+tr(m.zh,m.en)))
  assert.ok(texts.includes(time(m.duration)))
  for(const [i,z] of m.exits.entries()){
   const light=view.fx.beacons[i]
   assert.deepEqual([light.position.x*32,light.position.z*32],[z.x,z.y])
   assert.ok(texts.includes(z.id+'   '+tr(z.zh,z.en)))
  }
  const field=scene.getObjectByName('field')
  assert.equal(field.material.color.getHex(),theme.tint)
  assert.notEqual(field.material,finish(theme.field,16,13))
  let count=0
  scene.traverseVisible(o=>{
   if(!o.isInstancedMesh||!o.count)return
   count+=o.count
   assert.equal(o.instanceMatrix.array.subarray(0,o.count*16).every(Number.isFinite),true)
   assert.equal(o.instanceColor.array.subarray(0,o.count*3).every(Number.isFinite),true)
  })
  assert.ok(count>1200,id+' '+count)
  counts.push(count)
  scene.traverse(o=>{
   if(o.isInstancedMesh)disposals.set(o,0)
   if(o.material?.alphaTest)disposals.set(o.material.map,0)
  })
  for(const target of disposals.keys()){
   target.addEventListener('dispose',()=>disposals.set(target,disposals.get(target)+1))
  }
  assert.equal(scene.children.filter(o=>o.name.startsWith('roof:')).length,m.buildings.length)
  for(const site of m.buildings){
   const roof=scene.getObjectByName('roof:'+site.id),walls=scene.getObjectByName('upper:'+site.id)
   const center={x:site.x+site.w/2,y:site.y+site.h/2}
   for(const source of ['aim','operator']){
    Object.assign(g.p,source==='aim'?m.spawn:center)
    view.models(.55,source==='aim'?center:m.spawn)
    assert.deepEqual([roof.visible,walls.visible,roof.children[0].material.opacity],[false,false,0])
    Object.assign(g.p,m.spawn);view.models(.55,m.spawn)
    assert.deepEqual([roof.visible,walls.visible,roof.children[0].material.opacity],[true,true,1])
   }
  }
  for(const [mat,color,vertexColors,channels] of snapshots){
   assert.equal(mat.color.getHex(),color)
   assert.equal(mat.vertexColors,vertexColors)
   for(const [i,tex] of textures(mat).entries()){
    assert.equal(tex,channels[i])
    assert.deepEqual([tex.image.width,tex.image.height,tex.anisotropy],[512,512,8])
   }
  }
 }
 t.diagnostic(counts.length+' scenes, '+(starts-1)+' switches, '+releases+' sampled releases, '+Math.min(...counts)+'–'+Math.max(...counts)+' finite visible instances')
})

test('main click handler persists selection, reload restores the lobby, M and debrief use the raid sector',async t=>{
 let frame,now=0
 const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}
 const globals={localStorage:storage,Image:class{async decode(){}},innerWidth:1024,innerHeight:600,
  devicePixelRatio:1,requestAnimationFrame:f=>frame=f,window:null,document:null,Path2D:class{rect(){}}}
 const previous=new Map(Object.keys(globals).map(k=>[k,globalThis[k]]))
 Object.assign(globalThis,globals)
 t.after(()=>{
  for(const [k,v] of previous)if(v===undefined)delete globalThis[k];else globalThis[k]=v
  for(const k of Object.keys(images))delete images[k]
 })
 async function boot(round){
  const handlers={},nodes={}
  const addEventListener=(type,fn)=>handlers[type]=fn
  const getElementById=id=>{
   if(id==='bigmap'&&!nodes.overlay?.innerHTML?.includes('id="bigmap"'))return null
   if(!nodes[id]){
    const el=canvas(),ctx=el.getContext()
    nodes[id]=Object.assign(el,{addEventListener,firstElementChild:{},lastElementChild:{},
     getContext:type=>type==='webgl2'?null:ctx,classList:{toggle(){},remove(){}},style:{},replaceChildren(){this.innerHTML=''}})
   }
   return nodes[id]
  }
  globalThis.window={addEventListener}
  globalThis.document={getElementById,createElement:canvas,documentElement:{},addEventListener}
  await import('../src/main.js?boot='+round)
  await new Promise(resolve=>setImmediate(resolve))
  const click=act=>handlers.click({target:{closest:()=>({dataset:{act}})}})
  const read=()=>JSON.parse(window.render_game_to_text())
  return {read,click,handlers,nodes}
 }
 const first=await boot(1)
 assert.equal(first.read().mapId,'dam')
 assert.deepEqual([first.read().unlocked,first.read().mapStage,first.read().clearedCount],[1,1,0])
 first.click('act:1');first.click('map:port')
 assert.equal(first.read().mapId,'dam')
 assert.match(first.nodes.toast.textContent,/S-03/)
 first.click('settings')
 const toggle=checked=>first.handlers.input({target:{dataset:{pref:'freeSelect'},checked}})
 toggle(true);first.click('close');first.click('map:port')
 assert.equal(first.read().mapId,'port')
 first.click('settings');toggle(false)
 assert.equal(first.read().mapId,'dam')
 toggle(true);first.click('close')
 for(const id of mapList.slice(0,13)){
  first.click('act:'+(maps[id].act-1))
  first.click('map:'+id)
  assert.equal(first.read().mapCode,maps[id].code)
  assert.equal(JSON.parse(storage.getItem('zerosector.v1')).map,id)
 }
 const {read,click,handlers,nodes}=await boot(2)
 assert.ok(nodes.base.innerHTML.includes('data-act="map:lab" aria-pressed="true"'))
 assert.equal(Object.getOwnPropertyDescriptor(window,'render_game_to_text').writable,false)
 click('start')
 assert.deepEqual([read().phase,read().mapId,read().mapCode,read().enemiesAlive],['raid','lab','13',20])
 handlers.keydown({code:'KeyM',key:'m',preventDefault(){}})
 assert.ok(nodes.overlay.innerHTML.includes('战术地图 · 13 极夜地下生化所'))
 assert.ok(nodes.bigmap.labels.some(([v])=>v==='夜间起降坪'))
 handlers.pagehide()
 assert.equal(read().phase,'debrief')
 assert.ok(nodes.base.innerHTML.includes('ZEROSECTOR // 13 · 极夜地下生化所'))
 click('back')
 click('act:1')
 click('map:port')
 click('start')
 assert.deepEqual([read().phase,read().mapId,read().mapCode,read().enemiesAlive],['raid','port','04',14])
 handlers.pagehide();click('back');click('settings')
 handlers.input({target:{dataset:{pref:'freeSelect'},checked:false}})
 click('close');click('kit');click('start')
 assert.equal(read().mapId,'dam')
 now=performance.now()
 frame(now)
 function hold(code,n){
  handlers.keydown({code,key:code.at(-1).toLowerCase(),preventDefault(){}})
  for(let i=0;i<n;i++)frame(now+=1000/60)
  handlers.keyup({code})
 }
 hold('KeyA',17);hold('KeyW',324)
 assert.equal(read().extractProgress,0)
 hold('KeyF',188)
 assert.deepEqual([read().phase,read().unlocked,read().clearedCount],['debrief',2,1])
 assert.ok(nodes.base.innerHTML.includes('新战区已解锁 · S-02 旧铁路货运站'))
 click('next')
 assert.deepEqual([read().phase,read().mapId,read().mapStage],['lobby','rail',2])
 assert.equal(JSON.parse(storage.getItem('zerosector.v1')).map,'rail')
 click('start')
 assert.deepEqual([read().phase,read().mapId,read().enemiesAlive],['raid','rail',13])
})
