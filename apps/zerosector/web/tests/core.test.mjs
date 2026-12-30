import test from 'node:test'
import assert from 'node:assert/strict'
import {blocked,world,lever,spawn} from '../src/core/map.js'
import {advance,exits,newExit,pull} from '../src/core/extraction.js'
test('all objectives and container centers accessible from spawn',()=>{
 const map=world(),points=[lever,...exits,...map.boxes]
 const q=[spawn],seen=new Set()
 for(let i=0;i<q.length;i++){
  const {x,y}=q[i]
  for(const [a,b] of [[x+16,y],[x-16,y],[x,y+16],[x,y-16]]){
   const k=a+b*2560
   if(!seen.has(k)&&!blocked(map,a,b)){q.push({x:a,y:b});seen.add(k)}
  }
 }
 for(const {x,y} of points){
  assert.equal(blocked(map,x,y),false,'blocked '+x+','+y)
  assert.equal(q.some(p=>Math.hypot(x-p.x,y-p.y)<24),true,'unreachable '+x+','+y)
 }
})

import {auto,grid,move,fits,size,value,secure} from '../src/core/inventory.js'
import {items,loot,times} from '../src/core/items.js'
import {guns,damage,blast,detonate} from '../src/core/combat.js'
import {fresh,restore,checkIn,settle,claim,target} from '../src/core/save.js'
import {Raid} from '../src/game/engine.js'
import {ray,circle,clear} from '../src/game/vision.js'
import {Renderer} from '../src/game/renderer.js'
const item=id=>({id,known:true})
const silent=new Proxy({},{get:()=>()=>{}})
const simulate=(g,frames)=>{for(let i=0;i<frames;i++)g.update(1/60)}
test('camera keeps the drop zone playable and the reticle aligned',()=>{
 const r=new Renderer({getContext(){}})
 for(const [w,h] of [[1024,600],[1280,720],[1440,900]]){
  Object.assign(r,{w,h,scale:h/805})
  const [x,y]=r.anchor(spawn)
  assert.ok(x>=270&&x<=w/2)
  assert.ok(y>=h/2&&y<=h-160)
  assert.deepEqual(r.anchor({x:1280,y:960}),[w/2,h/2])
 }
})
test('grid rejects collisions, bounds, fractional and concealed transfers without removing the source',()=>{
 const a=grid(2,2),b=grid(2,1),scope=item('scope'),tag=item('tag')
 assert.equal(auto(null,a,scope),true)
 assert.equal(move(null,a,tag,1,1),true)
 assert.equal(fits(a,scope,1,0,true),false)
 assert.equal(fits(a,scope,0,-1),false)
 assert.equal(fits(a,scope,.5,0),false)
 assert.equal(fits(a,scope,0,1,true),false)
 assert.equal(move(a,a,scope,0,0,true),true)
 assert.deepEqual(size(scope),[1,2])
 assert.equal(move(a,b,scope,0,0),false)
 assert.equal(a.list.length,2)
 assert.equal(auto(a,b,scope),true)
 assert.deepEqual(size(scope),[2,1])
 assert.equal(value(b),9600)
 assert.equal(auto(a,b,tag),false)
 tag.known=false
 assert.equal(move(a,null,tag),false)
 assert.equal(value(a),5600)
 assert.equal(fits(null,tag,0,0),false)
})
test('KIA and exit C retain every safe item, success keeps both grids',()=>{
 const a=grid(4,4),b=grid(2,2)
 auto(null,a,item('tag'));auto(null,b,item('black'))
 assert.deepEqual(secure(a,b,false),['black'])
 assert.deepEqual(secure(a,b,true,true),['black'])
 assert.deepEqual(secure(a,b,true),['black','tag'])
 const s=fresh()
 settle(s,{success:false,secured:secure(a,b,false),kills:2})
 assert.deepEqual(s.stash,['black'])
 assert.equal(s.last.value,68000)
 assert.equal(s.ap,0)
 assert.equal(s.gun,'m9')
})
test('damage rounds absorption once and clamps both health and armor',()=>{
 assert.deepEqual(damage(100,50,1,0),{hp:100,armor:50,broken:false})
 assert.deepEqual(damage(100,50,1,20),{hp:89,armor:41,broken:false})
 assert.deepEqual(damage(100,90,2,guns.m4.damage),{hp:86,armor:73,broken:false})
 assert.deepEqual(damage(100,140,3,100),{hp:65,armor:75,broken:false})
 assert.deepEqual(damage(100,10,2,40),{hp:70,armor:0,broken:true})
 assert.deepEqual(damage(50,0,0,120),{hp:0,armor:0,broken:false})
 assert.deepEqual(damage(100,90,2,107,guns.sr.penetration),{hp:11,armor:72,broken:false})
 assert.equal(guns.m870.pellets,8)
})
test('blast falloff and chained explosions remain bounded and unique',()=>{
 assert.deepEqual([0,86,172,500].map(blast),[180,90,0,0])
 const barrels=[0,110,220,390].map(x=>({x,y:0,hp:25})),hits=[]
 detonate(barrels,barrels[0],b=>hits.push(b.x))
 detonate(barrels,barrels[1],b=>hits.push(b.x))
 assert.deepEqual(hits,[0,110,220])
})
test('normal extraction resets on interruption and alerts in final three seconds',()=>{
 const s=newExit()
 advance(s,'A',2.9);assert.equal(s.alarm,false)
 advance(s,'A',.1);assert.equal(s.alarm,true)
 advance(s,null,.1);assert.equal(s.progress,0);assert.equal(s.alarm,false)
 advance(s,'A',5.99);assert.equal(s.done,false)
 advance(s,'A',.01);assert.equal(s.done,true)
})
test('gate timer expiration, reactivation and exact completion at closing',()=>{
 const s=newExit()
 advance(s,'B',6);assert.equal(s.progress,0)
 pull(s);assert.equal(s.gate,50)
 advance(s,null,47);advance(s,'B',4)
 assert.equal(s.done,false);assert.equal(s.progress,0)
 pull(s);advance(s,null,46);advance(s,'B',4)
 assert.equal(s.done,true);assert.equal(s.leverPulled,true)
})
test('emergency exit requires explicit confirmation, one drop survives interruptions',()=>{
 const s=newExit()
 advance(s,'C',5);assert.equal(s.done,false);assert.equal(s.dropped,false)
 advance(s,'C',1,true);assert.equal(s.dropped,true)
 advance(s,null,1);advance(s,'C',2.9);assert.equal(s.done,false)
 advance(s,'C',.1);assert.equal(s.done,true)
})
test('save is resilient to malformed JSON, invalid tiers, inventory and historical records',()=>{
 for(const input of ['not-json','{}','null','{"version":2}',undefined])assert.deepEqual(restore(input),fresh())
 const s=restore(JSON.stringify({...fresh(),credits:-1,gun:'__proto__',stash:['watch','missing','toString'],pack:9,days:['a',null],ap:999,lang:'xx',daily:{'2026-1-1':[2,-10,null]}}))
 assert.deepEqual(s,{...fresh(),stash:['watch'],daily:{'2026-1-1':[2,0,0]}})
})
test('seven distinct check-ins survive reloads and missed days, claims are idempotent',()=>{
 let s=fresh()
 for(let i=1;i<=7;i++){
  const day='2026-1-'+(i*3)
  assert.equal(checkIn(s,day),i===7?15000:1000+i*500)
  s=restore(JSON.stringify(s));assert.equal(checkIn(s,day),0)
 }
 assert.equal(checkIn(s,'2026-3-3'),0)
 assert.equal(s.days.length,7)
 const day='2026-1-21'
 assert.ok([20000,25000,30000].includes(target(day)))
 const result={success:true,secured:['chip'],exit:'B',boss:true,kills:1}
 settle(s,result,day);assert.deepEqual(s.daily[day],[1,1,1])
 assert.equal(claim(s,1,day),12000)
 settle(s,result,day);assert.equal(claim(restore(JSON.stringify(s)),1,day),0)
})
test('raycast works for parallels and smoke intersections; sonar never restores AI sight',()=>{
 const p={x:0,y:0},t={x:100,y:0},wall={x:50,y:0,w:20,h:40,solid:true}
 assert.equal(ray(p,1,0,wall),40)
 assert.equal(ray(p,0,1,wall),Infinity)
 assert.equal(circle(p,1,0,wall,20),30)
 const g={map:{blocks:[wall]},smoke:[]}
 assert.equal(clear(g,p,t),false)
 g.map.blocks=[];g.smoke.push({...wall,radius:20})
 assert.equal(clear(g,p,t),false);assert.equal(clear(g,p,t,false),true)
})
test('a fresh raid appraises sequentially during combat and retains safe loot on KIA',()=>{
 const s=fresh(),g=new Raid(s,silent)
 g.key('KeyF')
 const b=g.loot.g
 assert.equal(b.list[0].known,false)
 simulate(g,20);assert.equal(b.list[0].known,false)
 simulate(g,2);assert.equal(b.list[0].known,true)
 assert.equal(b.list[1].known,false)
 assert.equal(auto(b,g.safe,b.list[0]),true)
 simulate(g,95);assert.equal(g.guide,2)
 assert.equal(g.clock>1.9,true)
 g.finish(false);assert.equal(g.result.success,false)
 assert.deepEqual(s.stash,['aid'])
 assert.deepEqual(times,[.35,.55,.65,.8,1.15])
 assert.equal(items.chip.value,52000);assert.equal(items.crest.value,38000)
 for(const n of [0,.5,.999])assert.equal(items[loot('boss',()=>n)[0]].tier,4)
})
test('live input route to C preserves armor and safe and discards the main pack',()=>{
 const s=fresh(),g=new Raid(s,silent)
 g.key('KeyF');simulate(g,60)
 const from=g.loot.g
 assert.equal(auto(from,g.safe,from.list[0]),true)
 assert.equal(auto(from,g.pack,from.list[0]),true)
 g.key('KeyF')
 g.key('KeyA');simulate(g,17);g.release()
 g.key('KeyW');for(let i=0;i<540&&g.p.y>245;i++)simulate(g,1)
 g.release()
 assert.equal(g.zone?.id,'C')
 assert.equal(g.ex.progress,0)
 g.key('KeyF');simulate(g,220)
 assert.equal(g.result?.success,true)
 assert.deepEqual(s.stash,['aid'])
 assert.equal(s.gun,'m4')
 assert.equal(s.ap,g.p.armor)
})
test('lower frame rates still advance one second per second',()=>{
 const g=new Raid(fresh(),silent)
 for(let i=0;i<10;i++)g.tick(.1)
 assert.equal(Math.round(g.clock*1000),1000)
})
test('malformed objects cannot impersonate a weapon ID or break restore',()=>{
 const s=restore('{"version":1,"gun":{"toString":1}}')
 assert.equal(s.gun,'m4')
 assert.equal(restore('{"version":1,"gun":["sr"]}').gun,'m4')
})
test('post-loot rival patrols cover distinct flanks',async()=>{
 const {patrol}=await import('../src/game/ai.js')
 const g=new Raid(fresh(),silent)
 const [a,b]=g.enemies.filter(u=>u.type==='rival')
 const first=patrol(a)
 assert.notDeepEqual(first,patrol(b))
 for(const u of [a,b])for(let i=0;i<4;i++){
  const p=patrol(u)
  assert.equal(blocked(g.map,p.x,p.y),false,'blocked patrol point '+p.x+','+p.y)
  Object.assign(u,p)
 }
})
test('shield protects the front only and dodge grants immunity',()=>{
 const s=fresh();s.op=1
 const g=new Raid(s,silent)
 g.key('KeyQ');assert.equal(g.cool,20);assert.equal(g.buff,5)
 g.strike(g.p,50,Math.PI,g.enemies[0])
 assert.deepEqual([g.p.hp,g.p.armor],[91,79])
 g.strike(g.p,50,0,g.enemies[0])
 assert.deepEqual([g.p.hp,g.p.armor],[69,51])
 g.key('Space');g.strike(g.p,80,0,g.enemies[0])
 assert.deepEqual([g.p.hp,g.p.armor],[69,51])
})
test('boss smoke, kill slow motion and legendary loot occur once',()=>{
 const g=new Raid(fresh(),silent)
 const boss=g.enemies.find(u=>u.type==='boss')
 assert.deepEqual([boss.hp,boss.armor],[260,120])
 g.strike(boss,255,0,g.p);simulate(g,12)
 assert.equal(boss.smoked,true)
 assert.equal(g.smoke.length,1)
 g.strike(boss,250,0,g.p)
 assert.equal(g.slow,.28)
 assert.equal(g.freeze,0)
 const box=g.map.boxes.find(b=>b.type==='boss')
 assert.equal(items[box.g.list[0].id].tier,4)
 assert.equal(g.boss,true)
})

function rangeTest(wall=false){
 const g=new Raid(fresh(),silent),target=g.enemies[0]
 g.enemies=[target]
 Object.assign(target,{x:g.p.x+200,y:g.p.y,hp:300,think:2,path:[],cd:2})
 g.map.blocks=wall?[{x:g.p.x+101,y:g.p.y,w:1,h:80,solid:true}]:[]
 g.fire(g.p,'sr',0)
 return {g,target}
}
test('projectiles take time, sweep targets and stop at one pixel cover',()=>{
 for(const wall of [false,true]){
  const {g,target}=rangeTest(wall)
  g.tick(.015)
  assert.equal(target.hp,300)
  assert.equal(g.bullets.length,1)
  assert.ok(g.bullets[0].x>g.p.x+60)
  g.tick(.1)
  assert.equal(g.bullets.length,0)
  if(wall){assert.equal(target.hp,300);assert.equal(g.marks[0].x,g.p.x+100.5)}
  else assert.ok([193,86].includes(target.hp))
 }
})
test('full auto and repeated damage never freeze movement or clock',()=>{
 const g=new Raid(fresh(),silent)
 g.enemies=[];g.key('KeyD');g.firing=true
 for(let i=0;i<60;i++){
  const x=g.p.x
  if(i%5===0)g.strike(g.p,2,Math.PI,{team:1})
  g.tick(1/60)
  assert.equal(g.freeze,0)
  assert.ok(g.p.x>x)
 }
 assert.equal(g.mag.ammo,18)
 assert.equal(Math.round(g.clock*1000),1000)
})
test('look ahead and shake use exactly the rendered player center',()=>{
 const r=new Renderer({getContext(){}}),g=new Raid(fresh(),silent),m={x:930,y:140}
 Object.assign(r,{w:1280,h:720,scale:.9})
 Object.assign(g.p,{x:1200,y:900})
 g.shake=6
 for(let i=0;i<30;i++)r.camera(g,m,1/60)
 const [x,y]=r.screen
 assert.ok(x<610&&y>380)
 assert.ok(Math.abs(x+Math.cos(g.p.a)*g.aimDistance*r.scale-m.x)<1e-7)
 assert.ok(Math.abs(y+Math.sin(g.p.a)*g.aimDistance*r.scale-m.y)<1e-7)
})
test('quick transfer and loot all preserve concealed items and grid integrity',async()=>{
 const {quickTransfer,lootAll}=await import('../src/core/inventory.js')
 const box=grid(5,4),pack=grid(2,2),safe=grid(2,1),bins={box,pack,safe}
 const list=['tag','black','scope','aid','bolt','chip'].map(item)
 list.forEach(i=>auto(null,box,i));list[5].known=false
 assert.equal(quickTransfer(bins,list[0]),true)
 assert.equal(quickTransfer(bins,list[0]),true)
 assert.deepEqual(safe.list,[list[0]])
 assert.equal(lootAll(bins),1)
 assert.deepEqual(pack.list,[list[1]])
 assert.equal(quickTransfer(bins,list[1]),false)
 assert.equal(lootAll(bins),0)
 assert.deepEqual(box.list,list.slice(2))
 for(const g of Object.values(bins))for(const i of g.list)assert.ok(fits(g,i,i.x,i.y))
})

test('tactical reload is 22% faster and only an empty magazine racks the bolt',()=>{
 for(const id in guns)for(const empty of [true,false]){
  const audio=[],g=new Raid({...fresh(),gun:id},{play:name=>audio.push(name)})
  g.enemies=[];g.mag.ammo=empty?0:1
  g.key('KeyR')
  const duration=guns[id].reload*(empty?1:.78)
  assert.equal(g.reloadTime,duration)
  if(id==='m9'&&!empty)assert.ok(Math.abs(duration-1.05)<1e-8)
  simulate(g,Math.floor(duration*60)-1)
  assert.ok(g.reload>0)
  assert.deepEqual(audio,['clipload1','clipload2'])
  simulate(g,3)
  assert.equal(g.mag.ammo,guns[id].mag)
  assert.deepEqual(audio,empty?['clipload1','clipload2','singlebullet1']:['clipload1','clipload2'])
 }
})
test('model muzzle, shot origin, casing and pump timing match the selected weapon',()=>{
 for(const [id,w] of Object.entries(guns)){
  const g=new Raid({...fresh(),gun:id},silent)
  g.enemies=[]
  g.fire(g.p,id,0)
  assert.equal(g.bullets.length,w.pellets||1)
  const flash=g.fx.find(f=>f.type==='flash')
  assert.equal(flash.x,g.p.x+w.muzzleOffset)
  for(const b of g.bullets)assert.deepEqual([b.x,b.y],[flash.x,flash.y])
  const shell=()=>g.fx.find(f=>f.type==='shell')
  if(id==='m870'){
   simulate(g,40);assert.equal(shell(),undefined)
   simulate(g,1);assert.ok(shell().hull)
  }
  assert.equal(shell().x,g.p.x+w.port)
 }
})
test('starter remains on watch during appraisal, then engages eastward movement',()=>{
 const g=new Raid(fresh(),silent)
 const guard=g.enemies[0]
 g.key('KeyF');simulate(g,350)
 assert.deepEqual([guard.x,guard.y,g.p.hp,g.p.armor],[820,1510,100,90])
 assert.ok(g.loot.g.list.every(i=>i.known))
 g.key('KeyD');simulate(g,30)
 assert.equal(guard.target,g.p)
})
test('single blasts run in real time, chains slow for 280ms without stalling controls',()=>{
 const g=new Raid(fresh(),silent)
 g.enemies=[]
 g.explode(g.map.barrels[3],g.p)
 assert.equal(g.slow,0)
 g.explode(g.map.barrels[0],g.p)
 assert.equal(g.slow,.28);assert.equal(g.freeze,0)
 g.key('KeyD');g.tick(.2);g.tick(.08)
 assert.ok(g.p.x>spawn.x)
 assert.ok(Math.abs(g.clock-.07)<1e-8)
 g.tick(.1)
 assert.ok(Math.abs(g.clock-.17)<1e-8)
})
test('MP5 fire cadence stays at 900 RPM at 120Hz and 30Hz',()=>{
 for(const hz of [120,30]){
  const g=new Raid({...fresh(),gun:'mp5'},silent)
  g.enemies=[];g.firing=true
  for(let i=0;i<hz;i++)g.tick(1/hz)
  assert.equal(g.mag.ammo,15)
 }
})

test('single click selects, Take transfers only once, full safe keeps items in pack',async()=>{
 const {LootPanel}=await import('../src/game/loot.js')
 const g=new Raid(fresh(),silent)
 g.key('KeyF');simulate(g,150)
 const panel=Object.create(LootPanel.prototype)
 const {list}=g.loot.g
 const bins=panel.grids={box:g.loot.g,pack:g.pack,safe:g.safe}
 const [aid,cell,tag]=list
 Object.assign(panel,{game:g,paint(){},describe(i){this.shown=i}})
 panel.down({button:0,clientX:20,clientY:30},aid)
 panel.up({})
 assert.equal(panel.selected,aid);assert.equal(panel.shown,aid)
 assert.equal(list.length,4);assert.equal(value(g.pack),0)
 panel.quick();assert.equal(value(g.pack),850)
 panel.quick(aid);assert.equal(value(g.safe),850)
 const {lootAll,quickTransfer}=await import('../src/core/inventory.js')
 assert.ok(quickTransfer(bins,cell));panel.quick(cell)
 assert.equal(value(g.safe),3550)
 assert.equal(lootAll(bins),2)
 assert.equal(quickTransfer(bins,tag),false)
 assert.equal(value(g.pack),8800)
 assert.equal(list.length,0)
})
