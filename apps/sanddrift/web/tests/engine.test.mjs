import test from 'node:test'
import assert from 'node:assert/strict'
import {SandEngine,bridges,W,H,STONE,STEP,DANGER_ROW,shapes} from '../engine/sandEngine.js'
import {levels} from '../engine/levels.js'
import {solutions} from './solutions.mjs'
import {names,locales} from '../engine/i18n.js'
import {load,save,hasLevel,hasTheme,entitlement,reviewAllowed,PRODUCT} from '../engine/storage.js'

const memory=()=>({getItem(){return this.raw},setItem(k,v){this.raw=v}})
const floor=(H-1)*W
function settle(g){
 for(let i=0;i<500&&g.phase!=='idle';i++)g.tick()
 assert.equal(g.phase,'idle')
}
test('TC-G24-01 mass, support and lateral spread',()=>{
 const g=new SandEngine({seed:1})
 g.tray[0]='B1'
 assert.equal(g.drop(0,48),true)
 assert.equal(g.grains,64)
 g.advance(250)
 const fallingRows=new Set()
 g.grid.forEach((v,i)=>{if(v)fallingRows.add(Math.floor(i/W))})
 assert.ok(fallingRows.size>8,'a rigid block should have broken up')
 assert.equal(g.grains,64)
 settle(g)
 assert.equal(g.grains,64)
 assert.equal(Math.floor(g.grid.lastIndexOf(1)/W),143)
 assert.equal(g.grid.some((c,i)=>c&&i<floor&&!g.grid[i+W]),false)
 assert.equal(g.grid.some((c,i)=>c&&(i%W<44||i%W>=52)),true)
})
test('TC-G24-02 only the wall-spanning component clears',()=>{
 const g=new SandEngine()
 g.grid.fill(1,floor)
 g.grid[20*W]=1;g.grid[20*W+1]=1;g.grid[70]=2
 assert.deepEqual(bridges(g.grid).map(a=>Array.from(a)),[Array.from({length:96},(_,k)=>floor+k)])
 g.settle();g.advance(25*STEP)
 assert.equal(g.grid[20*W],1);assert.equal(g.grid[20*W+1],1);assert.equal(g.grid[70],2)
 assert.equal(g.grains,3);assert.equal(g.score,96)
})
test('TC-G24-03 staggered second layer falls and reconnects',()=>{
 const g=new SandEngine()
 g.grid.fill(1,floor-W/2)
 for(let i=0;i<W;i++)g.grid[floor+i-(i<W/2?1:2)*W]=2
 assert.equal(bridges(g.grid).length,1)
 g.phase='fall';settle(g)
 assert.deepEqual(g.events.map(e=>[e.amount,e.combo]),[[144,1],[96,2]])
 assert.equal(g.score,336);assert.equal(g.maxCombo,2);assert.equal(g.grains,0)
 const h=new SandEngine({level:levels[0]})
 const initial=h.snapshot()
 h.drop(0,48);h.advance(900)
 assert.equal(h.score,1344);assert.equal(h.phase,'clear')
 assert.equal(h.undo(),true);assert.deepEqual(h.snapshot(),initial)
 assert.equal(h.wave,null);assert.deepEqual(h.events,[])
})
test('TC-G24-04 undo restores all bytes, queue and RNG',()=>{
 for(const pro of [false,true]){
  const g=new SandEngine({pro})
  for(let i=0;i<4;i++){
   const before=g.snapshot()
   assert.equal(g.drop(0,30),true);settle(g)
   const after=g.snapshot(),allowed=pro||i<3
   assert.equal(g.undo(),allowed)
   assert.deepEqual(g.snapshot(),allowed?before:after)
   assert.equal(g.undoRemaining,pro?Infinity:Math.max(0,2-i))
  }
 }
})
test('TC-G24-05 idle for ten minutes, horizon grace after settle',()=>{
 for(const level of [null,levels[0],levels[59]]){
  const g=new SandEngine({level})
  g.advance(600000)
  assert.equal(g.state,'playing');assert.equal(g.timerMs,undefined);assert.equal(g.moves,0)
  g.grid.fill(STONE,W*DANGER_ROW);g.grid[W*15]=1
  g.advance(1200);assert.equal(g.state,'playing')
  g.advance(STEP);assert.equal(g.state,'gameover')
 }
})
test('TC-G24-06 every puzzle has a replayable solution without undo',()=>{
 assert.equal(levels.length,60);assert.equal(solutions.length,60)
 for(let c=1;c<=5;c++)assert.equal(levels.filter(l=>l.chapter===c).length,12)
 levels.forEach((l,i)=>{
  assert.deepEqual([l.id,l.free,l.width,l.height],[i+1,i<12,96,144])
  assert.ok(l.stones.length&&l.targetBridges>=1&&l.queue.length>=3)
  for(const p of l.queue)assert.ok(shapes[p[0]]&&/^[A-Z][1-5]$/.test(p))
  for(const [x,y,w,h] of l.stones)assert.ok(x>=0&&y>=16&&w>0&&h>0&&x+w<=96&&y+h<=144)
  const g=new SandEngine({level:l})
  assert.equal(bridges(g.grid).length,0)
  for(const move of solutions[i]){
   assert.equal(g.drop(Math.floor(move/100),move%100),true,'drop '+l.id);settle(g)
  }
  assert.equal(g.state,'won','level '+l.id)
  assert.ok(g.clears>=l.targetBridges)
 })
})
test('TC-G24-07 save round trip, corrupt data fails closed',()=>{
 const m=memory(),s={...load(m,100),language:'ja',bestScore:1234,unlockedLevels:7}
 save(m,s);assert.deepEqual(load(m),s)
 m.raw='{"isPro":true,'
 const reset=load(m,200)
 assert.equal(reset.schemaVersion,1);assert.equal(reset.isPro,false);assert.equal(reset.bestScore,0)
 assert.equal(reset.unlockedLevels,1);assert.equal(reset.language,'en')
 for(const bad of [{unlockedLevels:3.5},{language:'bad'},{completedRuns:-1},{installed:null}]){
  m.raw=JSON.stringify({...s,isPro:true,...bad})
  assert.equal(load(m).isPro,false)
 }
})
test('TC-G24-08 local store errors, restore and revocation',()=>{
 const m=memory(),s=load(m)
 assert.equal(hasLevel(s,13),false);assert.equal(hasTheme(s,2),false)
 assert.equal(new SandEngine({pro:s.isPro}).undoRemaining,3)
 assert.deepEqual(entitlement(s,{error:'offline'}),{isPro:false,retryAvailable:true})
 assert.equal(entitlement(s,{product:'other',verified:true}).isPro,false)
 entitlement(s,{product:PRODUCT,verified:true});save(m,s)
 assert.equal(load(m).isPro,true);assert.equal(hasLevel(s,13),true);assert.equal(hasTheme(s,4),true)
 assert.equal(new SandEngine({pro:s.isPro}).undoRemaining,Infinity)
 entitlement(s,{product:PRODUCT,revoked:true});assert.equal(s.isPro,false)
})
test('TC-G24-09 review thresholds inclusive',()=>{
 const s=load(memory(),0),d=86400000
 s.completedRuns=4;assert.equal(reviewAllowed(s,3*d),false)
 s.completedRuns++;assert.equal(reviewAllowed(s,3*d-1),false);assert.equal(reviewAllowed(s,3*d),true)
 s.lastReview=3*d;assert.equal(reviewAllowed(s,33*d-1),false);assert.equal(reviewAllowed(s,33*d),true)
})
test('TC-G24-10 all native language labels and complete dictionaries',()=>{
 assert.deepEqual(Object.keys(locales),'en zh-Hans zh-Hant ja ko de fr es pt-BR it'.split(' '))
 assert.deepEqual(Object.values(names),['English','简体中文','繁體中文','日本語','한국어','Deutsch','Français','Español','Português (BR)','Italiano'])
 for(const dict of Object.values(locales)){
  assert.deepEqual(Object.keys(dict),Object.keys(locales.en))
  for(const value of Object.values(dict)){assert.ok(value.trim());assert.doesNotMatch(value,/TODO|TBD|placeholder/i)}
 }
})
