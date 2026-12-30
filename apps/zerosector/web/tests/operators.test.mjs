import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../vendor/three.module.min.js'
import {operators,opById} from '../src/core/operators.js'
import {fresh,restore} from '../src/core/save.js'
import {translate} from '../src/core/i18n.js'
import {damage,guns} from '../src/core/combat.js'
import {appraiseTime,items} from '../src/core/items.js'
import {Base} from '../src/game/ui.js'
import {Raid} from '../src/game/engine.js'
import {Renderer} from '../src/game/renderer.js'
import {soldier} from '../src/game/models3d.js'
import {CombatFX} from '../src/game/vfx3d.js'
import {makeCamera} from '../src/game/space3d.js'

const silent=new Proxy({},{get:()=>()=>{}})
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b)
function raid(op,options={}){
 const g=new Raid({...fresh(),op,...options},silent)
 Object.assign(g.map,{blocks:[],boxes:[],barrels:[],water:[],buildings:[]})
 Object.assign(g.p,{x:800,y:800})
 g.enemies=[]
 g.spatialEffects=true
 return g
}
function enemy(g,d,options={}){
 const x=g.p.x+d,y=g.p.y
 const u={x,y,team:1,hp:1000,max:1000,armor:0,level:2,type:'guard',weapon:'m4',
  a:Math.PI,stun:0,think:90,focus:0,cd:9,home:{x,y},diff:0,index:1,path:[],scavenged:[],...options}
 g.enemies.push(u)
 return u
}
function run(g,seconds){
 for(let t=0;t<seconds-1e-9;t+=1/60)g.tick(Math.min(1/60,seconds-t))
}
function shoot(g,target=g.enemies[0]){
 g.fire(g.p,g.gun,Math.atan2(target.y-g.p.y,target.x-g.p.x))
 assert.equal(g.bullets.length,1)
 assert.equal(g.travel(g.bullets.shift(),600),false)
}
test('six stable save indices, 18 unique skill names and guarded lookup',()=>{
 assert.deepEqual(operators.map(o=>o.id),['hawk','bastion','viper','pyro','medic','reaper'])
 assert.equal(opById.size,6)
 for(const o of operators)assert.equal(opById.get(o.id),o)
 for(const i of [0,1])assert.equal(new Set(operators.flatMap(o=>[o.passive,o.q,o.v].map(k=>k.name[i]))).size,18)
 for(const op of [-1,6,2.5,'3','__proto__',null,{}])assert.equal(restore(JSON.stringify({...fresh(),op})).op,0)
})
for(const lang of ['zh-Hans','en'])test(lang+' lobby selects each portrait and persists its complete kit',()=>{
 const s={...fresh(),lang},ui=new Base(s),tr=translate(lang)
 ui.render=()=>{}
 const html=()=>ui.deploy(tr)
 const buttons=[...html().matchAll(/data-act="(op[01]|op:\w+)"/g)]
 assert.equal(buttons.length,6)
 for(const [i,o] of operators.entries()){
  ui.act(buttons[i][1])
  assert.equal(restore(JSON.stringify(s)).op,i)
  const page=html()
  assert.equal(page.match(/class="portrait"/g).length,6)
  assert.equal(page.match(/class="selected"/g).length,1)
  assert.ok(page.includes('data-act="'+buttons[i][1]+'" class="selected"'))
  assert.ok(page.includes('pbr/portrait_'+o.id+'.png'))
  const kit=page.split('class="ability-kit"')[1].split('class="cap"')[0]
  assert.equal(kit.match(/<kbd>/g).length,3)
  for(const skill of [o.passive,o.q,o.v])assert.ok(kit.includes(tr(...skill.name)))
  for(const skill of [o.q,o.v])assert.ok(kit.includes('>'+skill.cd+'s</time>'))
  assert.ok(kit.includes(tr(...o.passive.summary)))
 }
 ui.act('op:__proto__');assert.equal(s.op,5)
})
test('Hawk ADS stacks with optics, scoped weapons have stronger crits, marks expire',t=>{
 const g=raid(0,{gun:'sr'}),u=enemy(g,200),edge=enemy(g,580),far=enemy(g,581)
 g.ads=1
 near(g.cameraZoom,1.26*1.15);near(g.sightScale,1.15)
 t.mock.method(Math,'random',()=>.01)
 shoot(g);assert.equal(u.hp,1000-Math.round(107*2.4))
 const box={x:1380,y:800,type:'safe'}
 g.map.boxes.push(box)
 g.key('KeyQ')
 assert.deepEqual([g.cool,g.buff,u.marked,edge.reveal,box.reveal,far.marked],[18,6,6,6,6,undefined])
 g.strike(edge,50,0,g.p);assert.equal(edge.hp,940)
 run(g,6);g.strike(edge,50,0,g.p);assert.equal(edge.hp,890)
})
test('Orbital Strike locks at 520, hits through a wall after 1.1s, pierces and chains',()=>{
 const g=raid(0),u=enemy(g,520,{armor:100}),out=enemy(g,731)
 g.map.blocks.push({solid:true,x:1080,y:800,w:30,h:200})
 g.map.barrels=[{x:1320,y:1000,hp:30},{x:1320,y:1090,hp:30}]
 g.aimPoint={x:1600,y:800};g.key('KeyV')
 assert.deepEqual([g.ultCool,g.strikes[0].x,g.fx.find(f=>f.type==='orbitalWarn').max],[40,1320,1.1])
 g.aimPoint={x:300,y:300}
 run(g,1.09);assert.equal(u.hp,1000)
 g.tick(.01)
 const expected=damage(1000,100,2,220,.55)
 assert.deepEqual([u.hp,u.armor,out.hp],[expected.hp,expected.armor,1000])
 assert.ok(g.map.barrels.every(b=>b.dead))
 assert.ok(g.shake>0&&g.fx.some(f=>f.type==='orbitalHit'))
})
test('Bastion heavy ADS, frontal shield, brace after break and instant fortress resupply',()=>{
 for(const gun of ['m249','m870','saiga']){
  const g=raid(1,{gun})
  g.aiming=true;g.ads=1;g.key('KeyD');run(g,.5);near(g.mx,240*(1-Math.exp(-.5/.06)))
 }
 const g=raid(1,{ap:1}),u=enemy(g,260),outside=enemy(g,261)
 g.strike(g.p,10,0,u);assert.equal(g.brace,3)
 g.strike(g.p,20,0,u);assert.equal(g.p.hp,76)
 g.mag.ammo=0;g.key('KeyR');g.key('KeyQ');g.key('KeyV')
 assert.deepEqual([g.cool,g.buff,g.ultCool,g.p.armor,g.mag.ammo,g.reload],[20,5,38,60,30,0])
 assert.deepEqual([u.stun,u.x,u.hp,outside.stun],[2.2,1132,955,0])
 run(g,3);assert.equal(g.brace,0)
 const naked=raid(1,{level:0,ap:0})
 naked.key('KeyV');assert.deepEqual([naked.p.level,naked.p.armor],[2,60])
 naked.finish(true);assert.deepEqual([naked.save.level,naked.save.ap],[0,0])
 const full=raid(1);full.key('KeyV');assert.equal(full.p.armor,90)
})
test('Ghost Step scales shot and footstep noise, appraisal stacks with gym, EMP strips odd AP',()=>{
 const g=raid(2,{hideout:{gym:2}})
 const a=enemy(g,370),b=enemy(g,372,{armor:55})
 g.fire(g.p,'m4',Math.PI)
 assert.deepEqual([a.focus,b.heard],[5,undefined])
 const c=enemy(g,124),d=enemy(g,130)
 g.key('KeyD');g.tick(.01)
 assert.ok(c.heard);assert.equal(d.heard,undefined)
 g.key('KeyQ');assert.deepEqual([g.cool,g.buff,b.armor,b.stun],[22,0,27,3.5])
 const i={id:'bolt',known:false}
 g.open({g:{list:[i]}});run(g,.1)
 near(i.progress,.1*1.3*1.25/appraiseTime(items.bolt.tier))
})
test('Cloak drops targets, prevents reacquisition, moves 25% faster and doubles exactly one shot',t=>{
 const g=raid(2),u=enemy(g,220,{target:g.p,cd:0,think:0})
 g.key('KeyV');assert.deepEqual([u.target,g.cloak,g.ultCool],[null,6,38])
 run(g,1);assert.equal(u.target,null);assert.equal(g.bullets.length,0)
 t.mock.method(Math,'random',()=>.99)
 shoot(g);assert.deepEqual([g.cloak,u.hp],[0,938])
 assert.ok(g.fx.some(f=>f.str==='暗杀暴击'))
 shoot(g);assert.equal(u.hp,907)
 run(g,.4);assert.equal(u.target,g.p)
 const fast=raid(2),base=raid(2)
 fast.key('KeyV')
 for(const r of [fast,base]){r.key('KeyD');run(r,.4)}
 near(fast.mx,base.mx*1.25)
 run(fast,5.6);assert.equal(fast.cloak,0)
})
test('Pyro spends the raid frag first, ignores own splash and boosts frag and barrel damage by 30%',()=>{
 const g=raid(3,{frag:0}),u=enemy(g,0)
 assert.deepEqual([g.save.frag,g.stockCount('frag'),g.raidFragBonus],[0,1,1])
 g.aimDistance=0;g.key('KeyG');run(g,.43)
 assert.deepEqual([g.raidFragBonus,g.save.frag,u.hp,g.p.hp,g.p.armor],[0,0,766,100,90])
 g.explode({x:u.x,y:u.y},g.p);assert.equal(u.hp,532);assert.equal(g.p.armor,90)
 g.explode({x:g.p.x,y:g.p.y},u);assert.ok(g.p.hp<100)
})
test('Thermite arcs 380px, burns six seconds, strips armor and ignites barrels',()=>{
 const g=raid(3),u=enemy(g,380,{stun:10}),armored=enemy(g,395,{armor:100,stun:10}),out=enemy(g,496)
 g.aimDistance=600;g.key('KeyQ');run(g,.4)
 assert.equal(g.fireZones.length,0);run(g,.02)
 const z=g.fireZones[0]
 assert.deepEqual([g.cool>15,z.x,z.t,z.radius],[true,1180,6,115])
 run(g,1);assert.equal(u.hp,964);assert.equal(armored.armor,72)
 run(g,5);assert.deepEqual([u.hp,out.hp,g.fireZones.length],[782,1000,0])
 const close=raid(3)
 close.map.barrels=[{x:820,y:800,hp:30}]
 close.aimDistance=0;close.key('KeyQ');run(close,1)
 assert.ok(close.map.barrels[0].dead)
 assert.deepEqual([close.p.hp,close.p.armor],[100,90])
})
test('Barrage telegraphs each impact and resolves all five within two seconds',()=>{
 const g=raid(3),u=enemy(g,520,{stun:5})
 g.aimDistance=770;g.key('KeyV')
 assert.deepEqual([g.ultCool,g.strikes.length,g.strikes[0].x],[42,5,1320])
 const warnings=new Set(),hits=new Set(),times=[]
 for(let i=0;i<=120;i++){
  for(const f of g.fx){
   if(f.type==='mortarWarn')warnings.add(f)
   if(f.type==='mortar'&&!hits.has(f)){hits.add(f);times.push(g.clock)}
  }
  if(i<120)g.tick(1/60)
 }
 assert.deepEqual([warnings.size,hits.size,g.strikes.length,u.hp],[5,5,0,55])
 near(times[0],.45);near(times[4],2)
 times.forEach((v,i)=>{if(i)assert.ok(v-times[i-1]>.37)})
})
test('Triage blocks stage 2 bleeding and accelerates healing and extraction without shortening gate power',()=>{
 const g=raid(4,{map:'rail',level:0,ap:0})
 g.strike(g.p,45,0);assert.deepEqual([g.p.hp,g.bleed],[55,0])
 g.key('Digit3');near(g.heal,1.5*.65)
 run(g,.98);assert.equal(g.p.hp,100)
 Object.assign(g.p,{x:g.map.exits[1].x,y:g.map.exits[1].y})
 g.ex.gate=50;run(g,1);near(g.ex.progress,1.2);near(g.ex.gate,49)
 run(g,2.34);assert.equal(g.result.success,true)
})
test('Beacon renews HP and AP, stops storm only inside 135px, expires and respects caps',()=>{
 const g=raid(4,{map:'port',ap:20})
 g.p.hp=52;g.bleed=3;g.key('KeyQ')
 assert.deepEqual([g.cool,g.beacons[0].t,g.bleed],[18,7,0])
 g.p.x+=135;run(g,1);near(g.p.hp,66);near(g.p.armor,28)
 g.clock=127;g.triggerStorm();near(g.p.hp,66)
 g.p.x++;g.clock=128.5;g.triggerStorm();near(g.p.hp,62)
 run(g,1);near(g.p.armor,28)
 g.p.x--;run(g,4.99);near(g.p.hp,100)
 run(g,.01);assert.equal(g.beacons.length,0);near(g.p.hp,96)
 const full=raid(4);full.key('KeyQ');run(full,1)
 assert.deepEqual([full.p.hp,full.p.armor],[100,90])
})
test('Overdrive heals to upgraded cap, absorbs damage, accelerates shooting and reload, expires after 10s',()=>{
 const g=raid(4,{hideout:{medbay:3}})
 g.p.hp=20;g.stamina=1;g.key('KeyV')
 assert.deepEqual([g.ultCool,g.overdrive,g.p.hp,g.overheal],[42,10,140,40])
 g.strike(g.p,20,0);assert.deepEqual([g.p.hp,g.p.armor,g.overheal],[140,90,20])
 g.tap=true;g.tick(.01);near(g.coolShot,guns.m4.rate/1.25)
 g.key('KeyR');near(g.reload,guns.m4.reload*.78*.6)
 g.key('ShiftLeft');g.key('KeyD');run(g,2);assert.equal(g.stamina,100)
 g.release();run(g,7.99);assert.deepEqual([g.overdrive,g.overheal],[0,0])
})
test('Execution refunds ceil(35%) and stamina once per kill, caps both and grants 2.5s rush',()=>{
 const g=raid(5),u=enemy(g,180)
 g.stamina=40;g.mag.ammo=2
 g.strike(u,1000,0,g.p);g.strike(u,1000,0,g.p)
 assert.deepEqual([g.kills,g.stamina,g.mag.ammo,g.rush],[1,70,13,2.5])
 g.key('KeyD');run(g,.5);near(g.mx,240*1.18*(1-Math.exp(-.5/.06)))
 g.mag.ammo=29;g.strike(enemy(g,140),1000,0,g.p)
 assert.deepEqual([g.stamina,g.mag.ammo],[100,30])
 run(g,2.5);assert.equal(g.rush,0)
})
test('Flashbang stuns through 220px, adds 50 percentage points for five seconds only',t=>{
 const g=raid(5),u=enemy(g,170),edge=enemy(g,600),out=enemy(g,601)
 g.aimDistance=900;g.key('KeyQ');run(g,.42)
 assert.deepEqual([u.stun,edge.stun,out.stun],[4,4,0])
 near(u.exposedUntil,5.42)
 t.mock.method(Math,'random',()=>.64)
 shoot(g);assert.equal(u.hp,938)
 run(g,4);assert.equal(u.stun,0)
 run(g,1.01);shoot(g);assert.equal(u.hp,907)
})
test('Deadeye slows hostile movement, firing and bullets to 30%, keeps player speed, reload and crit penetration',t=>{
 const g=raid(5),u=enemy(g,300,{goal:{x:900,y:800},target:g.p,cd:1})
 g.fire(u,'m4',Math.PI)
 const b=g.bullets[0],x=b.x
 g.key('KeyV');g.key('KeyS');g.mag.ammo=0;g.key('KeyR')
 run(g,.1);near(u.cd,.97);near(u.x,1100-42*.03);near(x-b.x,guns.m4.speed*.03)
 near(g.my,240*(1-Math.exp(-.1/.06)));near(g.reload,guns.m4.reload-.1)
 const r=raid(5),target=enemy(r,160,{armor:90})
 t.mock.method(Math,'random',()=>.99)
 r.key('KeyV');shoot(r)
 const expected=damage(1000,90,2,62,.62)
 assert.deepEqual([target.hp,target.armor],[expected.hp,expected.armor])
 run(r,6);assert.equal(r.bulletTime,0)
})

// Stub only the raster surface. Three.js geometries, materials, rigs and pools are real.
function canvas(){
 const gradient=()=>({addColorStop(){}})
 const pixels=(w,h)=>({data:new Uint8ClampedArray(4*w*h)})
 const canvas={getContext:()=>ctx}
 const labels=[],fills=[]
 const ctx=new Proxy({canvas,labels,fills,createImageData:pixels,getImageData:(x,y,w,h)=>pixels(w,h),
  createRadialGradient:gradient,createLinearGradient:gradient,createConicGradient:gradient,
  measureText:v=>({width:String(v).length*8}),
  fillText(text,x,y){labels.push({text,x,y})},
  fillRect(x,y,w,h){fills.push({x,y,w,h,color:this.fillStyle})}},
  {get:(o,k)=>o[k]??(()=>{})})
 return canvas
}
function finite(root){
 root.updateMatrixWorld(true)
 let count=0
 root.traverseVisible(o=>{
  assert.ok(o.matrixWorld.elements.every(Number.isFinite))
  if(!o.isMesh)return
  count++
  assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))
  for(const color of [o.material.color,o.tint])if(color)assert.ok(color.toArray().every(Number.isFinite))
  assert.ok(Number.isFinite(o.material.opacity))
 })
 assert.ok(count>0)
}
test('six distinct finite Three.js rigs, paired tanks, cross, rangefinder and reversible cloak materials',t=>{
 globalThis.document={createElement:canvas}
 t.after(()=>delete globalThis.document)
 const names=['reconLens','shieldSlit','viperVisor','incendiaryTank','medPackCross','rangefinder']
 const roots=[]
 for(const {index} of operators){
  const g=raid(index),root=new T.Group(),animate=soldier(root,g.p,g)
  roots.push(root);animate(.01);finite(root)
  const parts=root.getObjectsByProperty('name',names[index])
  assert.equal(parts.length,[2,1,2,2,2,4][index])
  assert.deepEqual(names.filter(key=>root.getObjectByName(key)),[names[index]])
  if(index===2){
   g.key('KeyV');animate(.01)
   const mat=parts[0].material
   assert.ok(mat.transparent&&mat.opacity<.5&&!mat.depthWrite)
   assert.equal(roots[0].getObjectByName('reconLens').material.opacity,1)
   g.fire(g.p,'m4',0);animate(.01)
   assert.ok(!mat.transparent&&mat.opacity===1&&mat.depthWrite)
  }
 }
})
test('real pooled WebGL effects animate warnings, impacts, fields, auras and decay',t=>{
 globalThis.document={createElement:canvas}
 t.after(()=>delete globalThis.document)
 const eye=makeCamera(1.6)
 for(const {index} of operators){
  const g=raid(index),scene=new T.Scene(),fx=new CombatFX(scene)
  const draw=dt=>{run(g,dt);fx.draw(g,eye,dt);finite(scene)}
  const used=k=>fx.pool[k]?.used??0
  g.key('KeyQ');g.key('KeyV');draw(.12)
  if(index===0){
   assert.ok(used('ringthrough')&&used('domeenergy')&&used('lineenergy'))
   draw(1);assert.ok(used('domeenergy')&&fx.particles.length>0)
  }
  if(index===1)assert.ok(used('shieldshield')&&used('domeenergy'))
  if(index===2)assert.ok(used('domeenergy')&&used('hexenergy')>=2)
  if(index===3){
   assert.ok(used('ringthrough'));draw(.38)
   assert.equal(used('boltenergy'),31); // 30 flames and the next descending mortar
   assert.ok(used('domeenergy'))
   draw(6);assert.equal(used('boltenergy'),0)
  }
  if(index===4){
   assert.equal(used('columnenergy'),1);assert.equal(used('cubeenergy'),18)
   draw(7);assert.equal(used('columnenergy'),0)
  }
  if(index===5){
   assert.ok(used('hexenergy'));draw(.35)
   assert.ok(used('domeenergy')&&used('quadglow')>=9)
  }
 }
})
for(const [w,h] of [[1024,600],[1280,720]])test(w+'×'+h+' six dock slots stay clear of both panels, show cooldown and active bar',()=>{
 for(const {index,en,code,v} of operators)for(const lang of ['zh-Hans','en']){
  const g=raid(index,{lang}),tr=translate(lang)
  const draw=()=>{
   const c=canvas().getContext()
   Renderer.prototype.hud.call({c,w,h},g,{x:w/2,y:h/2},tr)
   const slots=c.labels.filter(l=>l.y===h-59)
   assert.deepEqual(slots.map(l=>l.text),['Q','V','E','3','SHIFT','SPACE'])
   assert.ok(slots[0].x-36>260&&slots[5].x+36<w-251)
   for(let i=1;i<6;i++)assert.equal(slots[i].x-slots[i-1].x,78)
   assert.ok(c.labels.some(l=>l.text===code+'   '+en))
   const ult=c.labels.find(l=>l.x===slots[1].x&&l.y===h-36)
   return {label:ult.text,bar:c.fills.find(f=>f.color==='#ffdb7c'&&f.y===h-23)}
  }
  assert.equal(draw().label,tr(...v.short))
  g.key('KeyV');run(g,.5)
  const {label,bar}=draw()
  assert.equal(label,v.cd+'s')
  if([2,4,5].includes(index))near(bar.w,60*(1-.5/(index===4?10:6)))
  else assert.equal(bar,undefined)
 }
})
test('all cooldowns are independent, bilingual KeyV rejection includes a sound and remaining seconds',()=>{
 for(const [op,q,v] of [[0,18,40],[1,20,38],[2,22,38],[3,16,42],[4,18,42],[5,15,40]]){
  const g=raid(op)
  g.key('KeyQ');g.key('KeyV')
  assert.deepEqual([g.cool,g.ultCool],[q,v])
  run(g,1.2)
  let tones=0
  g.sound={tone(){tones++}}
  g.key('KeyV')
  assert.equal(tones,1);assert.ok(g.noticeTime>0)
  assert.deepEqual(g.message,['终极技能冷却中 · '+(v-1)+'s','Ultimate on cooldown · '+(v-1)+'s'])
  near(g.ultCool,v-1.2);near(g.cool,q-1.2)
 }
})
test('main input routes KeyV once and exposes read-only raid timers across deployments',async t=>{
 const nodes={},listeners={},data=new Map()
 const listen=(k,fn)=>listeners[k]=fn
 const getElementById=id=>{
  if(id==='chart')return null
  const c=canvas()
  return nodes[id]??={classList:{toggle(){},remove(){}},style:{},firstElementChild:{},lastElementChild:{},
   addEventListener:listen,getContext:k=>k==='webgl2'?null:c.getContext(),replaceChildren(){}}
 }
 const env={document:{documentElement:{},createElement:canvas,getElementById,addEventListener:listen},
  window:{addEventListener:listen},Image:class{async decode(){}},innerWidth:1024,innerHeight:600,devicePixelRatio:1,
  requestAnimationFrame(){},localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}}
 const old=new Map(Object.keys(env).map(k=>[k,globalThis[k]]))
 Object.assign(globalThis,env)
 t.after(()=>{for(const [k,v] of old)if(v===undefined)delete globalThis[k];else globalThis[k]=v})
 await import('../src/main.js?operators')
 await new Promise(resolve=>setImmediate(resolve))
 const click=act=>listeners.click({target:{closest:()=>({dataset:{act}})}})
 const key=repeat=>listeners.keydown({key:'v',code:'KeyV',repeat,preventDefault(){}})
 const read=()=>JSON.parse(window.render_game_to_text())
 assert.equal(Object.getOwnPropertyDescriptor(window,'render_game_to_text').writable,false)
 for(const [id,field,duration,cd] of [['viper','cloak',6,38],['medic','overdrive',10,42],['reaper','bulletTime',6,40]]){
  click('op:'+id);click('start')
  assert.equal(read().phase,'raid')
  key(true);assert.equal(read().ultCool,0)
  key(false)
  const state=read()
  assert.deepEqual([state[field],state.ultCool],[duration,cd])
  state.ultCool=0;assert.equal(read().ultCool,cd)
  listeners.pagehide();click('back')
 }
})
test('Flashbang stun keeps its four-second duration during Deadeye',()=>{
 const g=raid(5),u=enemy(g,200)
 g.key('KeyV');g.key('KeyQ');run(g,.42)
 assert.equal(u.stun,4)
 run(g,4);assert.equal(u.stun,0)
})
test('Beacon grants whole AP for the HUD and save, Overdrive buffers an exposed storm pulse',()=>{
 const g=raid(4,{map:'port',ap:5})
 g.key('KeyQ');run(g,.125);assert.equal(g.p.armor,6)
 g.p.x+=140;g.key('KeyV');g.clock=127;g.triggerStorm()
 assert.deepEqual([g.overheal,g.p.hp],[36,100])
 g.finish(true);assert.equal(restore(JSON.stringify(g.save)).ap,6)
})
