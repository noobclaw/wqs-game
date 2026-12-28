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
 assert.equal(levels.length,100);assert.equal(solutions.length,100)
 for(let c=1;c<=5;c++)assert.equal(levels.filter(l=>l.chapter===c).length,20)
 levels.forEach((l,i)=>{
  assert.deepEqual([l.id,l.free,l.width,l.height],[i+1,i<20,96,144])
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
 assert.equal(reset.schemaVersion,2);assert.equal(reset.isPro,false);assert.equal(reset.bestScore,0)
 assert.equal(reset.unlockedLevels,1);assert.equal(reset.language,'en')
 for(const bad of [{unlockedLevels:3.5},{language:'bad'},{completedRuns:-1},{installed:null}]){
  m.raw=JSON.stringify({...s,isPro:true,...bad})
  assert.equal(load(m).isPro,false)
 }
})
test('TC-G24-08 local store errors, restore and revocation',()=>{
 const m=memory(),s=load(m)
 assert.equal(hasLevel(s,21),false);assert.equal(hasTheme(s,2),false)
 assert.equal(new SandEngine({pro:s.isPro}).undoRemaining,3)
 assert.deepEqual(entitlement(s,{error:'offline'}),{isPro:false,retryAvailable:true})
 assert.equal(entitlement(s,{product:'other',verified:true}).isPro,false)
 entitlement(s,{product:PRODUCT,verified:true});save(m,s)
 assert.equal(load(m).isPro,true);assert.equal(hasLevel(s,21),true);assert.equal(hasTheme(s,4),true)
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
test('v2 keeps the first twenty free, with store-supplied price only',async()=>{
 const s=load(memory())
 assert.equal(hasLevel(s,20),true)
 assert.equal(hasLevel(s,21),false)
 const {readFile}=await import('node:fs/promises')
 assert.doesNotMatch(await readFile(new URL('../app.js',import.meta.url),'utf8'),/\$\d+\.\d\d/)
})
test('foreground refreshes purchases',async()=>{
 const {readFile}=await import('node:fs/promises')
 const activity=await readFile(new URL('../../android/app/src/main/java/com/wqs/sanddrift/MainActivity.kt',import.meta.url),'utf8')
 assert.match(activity.split('override fun onResume()')[1].split('override fun')[0],/store.request\("sync"\)/)
})

import {dailyLevel} from '../engine/levels.js'
import {record,streak} from '../engine/storage.js'
import {replay} from './solutions.mjs'
import {mark,palettes,painter,effects} from '../engine/paint.js'
import {scenes} from '../engine/gallery.js'

test('stone peak divides the same drop into two streams and preserves mass',()=>{
 const g=new SandEngine({level:levels[20]})
 const before=g.grains,rock=g.grid.slice()
 assert.equal(g.drop(0,48),true)
 g.advance(25*STEP)
 const at=(a,b)=>g.grid.some((v,i)=>v>0&&v<6&&i%W>=a&&i%W<b&&i>=70*W&&i<104*W)
 assert.equal(at(0,38),true)
 assert.equal(at(59,96),true)
 assert.equal(at(38,59),false)
 assert.equal(g.grains,before+256)
 rock.forEach((c,i)=>{if(c===STONE)assert.equal(g.grid[i],STONE)})
})
test('gate narrows a wide pour through the eight-cell throat',()=>{
 const g=new SandEngine({level:levels[60]})
 g.tray[0]='I2'
 assert.ok(g.drop(0,48))
 const exits=new Set()
 for(let i=0;i<140;i++){
  g.gravity()
  for(let x=0;x<W;x++)if(g.grid[86*W+x]===2)exits.add(x)
 }
 assert.deepEqual([...exits].sort((a,b)=>a-b),[44,45,46,47,48,49,50,51])
})
test('ice is inert and fractures only on matching contact, without wrapping rows',()=>{
 const g=new SandEngine()
 g.grid.fill(2,floor)
 g.grid[floor-W]=STONE+2
 g.grid[floor-2*W]=STONE+2
 g.grid[floor-W+1]=STONE+1
 g.grid[floor-3*W-1]=STONE+2
 g.grid[57*W]=STONE+2
 assert.equal(g.gravity(),0)
 assert.equal(bridges(g.grid)[0].length,W)
 g.settle();g.advance(13*STEP)
 assert.equal(g.grid[floor-W],STONE+2)
 g.tick()
 assert.deepEqual(g.events.at(-1),{type:'ice',cells:[floor-W,floor-2*W]})
 assert.equal(g.grid[floor-W+1],STONE+1)
 assert.equal(g.grid[floor-3*W-1],STONE+2)
 settle(g)
 assert.equal(g.grid[57*W],STONE+2)
 assert.equal(g.grains,5)
 const frozen=new Uint8Array(W*H).fill(STONE+4,floor)
 assert.equal(bridges(frozen).length,0)
})
test('prism converts on entry, not outside, and survives a second pass',()=>{
 const g=new SandEngine({level:levels[80]})
 const [x,y,r,c]=g.level.prisms[0],cell=(y-r)*W+x
 for(let i=0;i<2;i++){
  g.place(cell-W,5);g.place(cell-W+1,5)
  g.tone[cell-W]=g.tone[cell-W+1]=0
  for(let n=0;n<8&&!g.grid[cell];n++)g.gravity()
  assert.equal(g.grid[cell+1],5);assert.equal(g.grid[cell],c);assert.equal(g.prism[cell],c)
  assert.equal(g.events[0].type,'spark')
  assert.ok(g.events[0].cells.includes(cell))
  g.events.length=0
  for(let n=0;n<45;n++)g.gravity()
  g.events.length=0
 }
})
test('only clears charge tools, chains cap at 100 and undo restores the charge',()=>{
 const g=new SandEngine({level:levels[51]})
 assert.equal(g.use('vortex'),false)
 for(const x of [36,19,71]){
  assert.equal(g.drop(0,x),true);assert.equal(g.use('magnet'),false);settle(g)
 }
 assert.deepEqual([g.energy,g.maxCombo,g.grains],[100,4,0])
 assert.equal(g.use('leveler'),false)
 assert.equal(g.drop(0,48),true);settle(g)
 const snap=g.snapshot()
 assert.equal(g.use('invalid'),false)
 assert.equal(g.use('vortex'),true);assert.equal(g.use('vortex'),false)
 assert.equal(g.energy,60)
 settle(g)
 assert.equal(g.undo(),true);assert.deepEqual(g.snapshot(),snap)
})
test('magnet packs the most common color, respecting solid dividers and grain counts',()=>{
 const g=new SandEngine()
 g.energy=40
 g.grid[floor]=2;g.grid[floor-W]=1;g.grid[floor-2*W]=1
 g.grid[floor+1]=2;g.grid[floor-W+1]=STONE;g.grid[floor-2*W+1]=1
 assert.equal(g.use('magnet'),true)
 assert.deepEqual([g.grid[floor],g.grid[floor-2*W],g.grid[floor+1],g.grid[floor-2*W+1]],[1,2,2,1])
 assert.equal(g.grains,5);assert.equal(g.energy,0)
})
test('vortex erases only sand within radius fourteen of the highest grain',()=>{
 const g=new SandEngine(),peak=25*W+30
 g.energy=40
 for(const i of [peak,peak+14,peak+15,peak+14*W,peak+11*W+10])g.grid[i]=1
 g.grid[peak+1]=STONE;g.grid[peak+2]=STONE+1
 assert.equal(g.use('vortex'),true)
 assert.deepEqual(g.events.at(-1).cells,[peak,peak+14,peak+14*W])
 assert.deepEqual(Array.from(g.grid.slice(peak,peak+3)),[0,STONE,STONE+1])
 assert.equal(g.grains,3)
})
test('leveler reduces peak height without removing grains or charging for a flat board',()=>{
 const g=new SandEngine()
 g.energy=40
 g.grid[floor+8]=1
 assert.equal(g.use('leveler'),false)
 assert.equal(g.energy,40)
 g.tray[0]='O3';g.drop(0,45);settle(g)
 const top=g.grid.findIndex(Boolean)
 assert.ok(g.use('leveler'))
 assert.ok(g.grid.findIndex(Boolean)>top+W)
 assert.equal(g.grains,257)
 settle(g)
 assert.deepEqual([g.clears,g.score,g.grains],[1,256,1])
})
test('pattern tiles have distinct geometry and change rendered pixels on all five minerals',()=>{
 const masks=new Set(),g=new SandEngine()
 for(let c=1;c<=5;c++){
  const mask=Array.from({length:256},(_,i)=>+mark(c,i%16,i>>4))
  assert.ok(mask.includes(1)&&mask.includes(0))
  masks.add(mask.join(''))
  for(let j=0;j<4;j++)g.grid.fill(c,(100+j)*W+c*4,(100+j)*W+c*4+4)
 }
 assert.equal(masks.size,5)
 function render(on){
  const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(img){this.bytes=img.data}},
   {get:(t,k)=>t[k]??(()=>{})})
  painter({style:{},getContext:()=>ctx},palettes[0],on)(g)
  return ctx.bytes
 }
 const plain=render(false),pattern=render(true)
 for(let c=1;c<=5;c++){
  const first=(400*384+c*16)*4
  for(let y=0;y<16;y++)for(let x=0;x<16;x++){
   const pos=first+4*(y*384+x)
   assert.equal(plain[pos]!==pattern[pos],mark(c,x,y))
  }
 }
})
test('original v1 save migrates in place with entitlement and exact high-water mark',()=>{
 const m=memory()
 const legacy={schemaVersion:1,installed:15,completedRuns:80,lastReview:61,bestScore:9001,unlockedLevels:61,
  language:'zh-Hant',isPro:true,sound:false,haptics:false,theme:4,taught:true,showName:true,name:'海'}
 m.raw=JSON.stringify(legacy)
 const s=load(m)
 assert.deepEqual(s,{...legacy,schemaVersion:2,music:true,track:0,colorblind:false,reduced:false,
  dailyDone:[],completed:[60],gallery:[3],chains:0})
 assert.ok(save(m,s));assert.deepEqual(load(m),s)
 for(const id of [0,-1,1.2,101])assert.equal(hasLevel(s,id),false)
 assert.equal(hasLevel(s,100),true)
})
test('gallery milestones persist independently from UTC daily wins and streaks',()=>{
 const s=load(memory()),m=memory()
 assert.equal(new Set(scenes.map(s=>JSON.stringify(s))).size,10)
 for(let id=20;id<=100;id+=20)record(s,{state:'won',level:{id},maxCombo:1})
 assert.deepEqual(s.gallery,[1,2,3,4,5])
 const game=replay(levels[51])
 assert.deepEqual(record(s,game),[6,7,8])
 for(let i=1;i<12;i++)record(s,game)
 assert.deepEqual(s.gallery,[1,2,3,4,5,6,7,8,9,10])
 const d=20242
 const daily=dailyLevel(d)
 assert.deepEqual(daily,dailyLevel(d))
 assert.notDeepEqual(daily,dailyLevel(d+1))
 const win=replay(daily)
 const old=s.completed.slice()
 for(const day of [d-2,d,d-1,d])record(s,win,day)
 assert.deepEqual(s.completed,old);assert.deepEqual(s.dailyDone,[d,d-1,d-2])
 assert.equal(streak(s,d),3);assert.equal(streak(s,d+1),3);assert.equal(streak(s,d+2),0)
 save(m,s);assert.deepEqual(load(m),s)
})
async function audioFixture(t,initial='running'){
 const api=await import('../engine/audio.js?'+t.name)
 const sources=[],buses=[],pending=[]
 const param=()=>({value:0,cancelScheduledValues(){},setValueAtTime(v){this.value=v},linearRampToValueAtTime(v){this.value=v},setTargetAtTime(v){this.value=v}})
 function node(){
  return {connect(n){this.output=n;return n},disconnect(){this.disconnected=true},frequency:param(),gain:param(),
   start(time){assert.ok(!this.started);this.started=true;this.time=time},stop(){this.stopped=true}}
 }
 let ctx
 class Context{
  constructor(){ctx=this;this.state=initial;this.currentTime=0;this.sampleRate=48000}
  createBuffer(numberOfChannels,length,sampleRate){
   const data=Array.from({length:numberOfChannels},()=>new Float32Array(length))
   return {numberOfChannels,length,sampleRate,duration:length/sampleRate,getChannelData:i=>data[i]}
  }
  createBufferSource(){const n=node();sources.push(n);return n}
  createBiquadFilter(){return node()}
  createGain(){const n=node();buses.push(n);return n}
  resume(){
   if(initial==='suspended')return new Promise(resolve=>pending.push(resolve))
   this.state='running';return Promise.resolve()
  }
  async suspend(){this.state='suspended'}
 }
 globalThis.window={AudioContext:Context}
 const prefs={sound:false,music:true,track:0}
 t.after(()=>{api.audio({sound:false,music:false,track:0});delete globalThis.window})
 const music=()=>sources.filter(n=>n.loop&&n.started&&n.buffer.numberOfChannels===2)
 return {...api,prefs,sources,buses,pending,music,context:()=>ctx}
}
for(const signal of ['resume','statechange']){
 test('suspended BGM starts immediately and only once on '+signal,async t=>{
  const {audio,prefs,music,buses,pending,context}=await audioFixture(t,'suspended')
  prefs.sound=true
  const ready=audio(prefs)
  const ctx=context()
  assert.equal(pending.length,1)
  audio(prefs) // First touch while the startup request is still pending.
  assert.equal(pending.length,2)
  await ready
  assert.equal(music().length,0)
  ctx.currentTime=1
  ctx.state='running'
  if(signal==='resume'){pending.shift()();await Promise.resolve()}
  else ctx.onstatechange()
  assert.equal(music().length,1)
  const loop=music()[0]
  assert.equal(loop.time,1)
  ctx.onstatechange()
  pending.splice(0).forEach(resolve=>resolve())
  await audio(prefs)
  assert.equal(music().length,1)

  audio(prefs,false)
  assert.equal(ctx.state,'suspended')
  assert.equal(buses[0].gain.value,0)
  assert.equal(loop.output.gain.value,0)
  ctx.onstatechange()
  audio(prefs)
  ctx.currentTime=1.01
  ctx.state='running'
  ctx.onstatechange()
  assert.equal(music().length,1)
  assert.ok(!loop.stopped&&loop.output.gain.value>0,'resume from the paused sample')
  audio(prefs,false)
  ctx.state='running' // Late notification after backgrounding.
  pending.splice(0).forEach(resolve=>resolve())
  await Promise.resolve()
  ctx.onstatechange()
  assert.equal(music().length,1)
  assert.equal(loop.output.gain.value,0)
  assert.equal(ctx.state,'suspended')
 })
}
function measure(data){
 let power=0,peak=0
 for(const v of data){power+=v*v;peak=Math.max(peak,Math.abs(v))}
 return {rms:Math.sqrt(power/data.length),peak,seam:Math.abs(data[0]-data.at(-1))}
}
test('offline stereo masters autoplay, yield, loop cleanly and switch without stacking',async t=>{
 const {audio,prefs,music,buses,context,tap,sources}=await audioFixture(t)
 audio(prefs,false);assert.equal(context(),undefined)
 prefs.sound=true
 const ready=audio(prefs)
 assert.equal(music().length,0)
 tap()
 assert.ok(sources.some(n=>!n.loop&&n.started),'tap before music is ready')
 await ready
 const ctx=context()
 assert.equal(music().length,1)
 await audio(prefs)
 assert.equal(music().length,1)
 audio(prefs,false)
 assert.equal(ctx.state,'suspended');assert.equal(music()[0].output.gain.value,0)
 await audio(prefs,true);assert.equal(ctx.state,'running');assert.equal(music().length,1)
 prefs.track=1;await audio(prefs)
 assert.equal(music().length,2)
 assert.equal(music()[0].stopped,true)
 assert.ok(music()[1].output.gain.value>0)
 const masters=music().map(n=>n.buffer)
 assert.notDeepEqual(masters[0].getChannelData(0).slice(0,2048),masters[1].getChannelData(0).slice(0,2048))
 for(const [track,b] of masters.entries()){
  assert.equal(b.numberOfChannels,2)
  assert.ok(b.duration>=48&&b.duration<=52)
  const l=b.getChannelData(0),r=b.getChannelData(1)
  let diff=0
  for(let i=0;i<l.length;i++)diff+=(l[i]-r[i])**2
  const spread=Math.sqrt(diff/l.length),channels=[measure(l),measure(r)]
  const rms=Math.hypot(...channels.map(c=>c.rms))/Math.SQRT2,peak=Math.max(...channels.map(c=>c.peak))
  t.diagnostic(JSON.stringify({track,duration:b.duration,rms,peak,spread,channels}))
  for(const c of channels){
   assert.ok(c.rms>=.04&&c.rms<=.14)
   assert.ok(c.peak>=.35&&c.peak<=.60)
   assert.ok(c.seam<.02)
  }
  assert.ok(spread>.005)
  assert.ok(rms>=.055&&rms<=.095&&peak>=.42&&peak<=.48)
 }
 prefs.music=false;audio(prefs)
 assert.equal(music()[1].stopped,true);assert.ok(buses[0].gain.value>0)
 prefs.sound=false;audio(prefs);assert.equal(ctx.state,'suspended')
})
test('stale bake cannot start a disabled or background loop',async t=>{
 const {audio,prefs,music}=await audioFixture(t)
 const first=audio(prefs)
 prefs.track=1
 const second=audio(prefs)
 audio(prefs,false)
 await Promise.all([first,second])
 assert.equal(music().length,0)
 await audio(prefs)
 assert.equal(music().length,1)
 prefs.music=false;audio(prefs)
 assert.ok(music()[0].stopped)
})
test('mechanical cues and four bloom tiers have distinct audible waveforms, with spark cooldown',async t=>{
 const {audio,prefs,sfx,tap,chord,context,sources,flow}=await audioFixture(t)
 prefs.music=false;prefs.sound=true;audio(prefs)
 const ctx=context(),signatures=new Set(),tails=[]
 flow(180)
 assert.ok(sources[0].output.output.gain.value>0)
 flow(0);assert.equal(sources[0].output.output.gain.value,0)
 for(const type of ['ice','magnet','vortex','leveler','tap',1,2,3,4,'spark']){
  const count=sources.length
  if(type==='tap')tap()
  else if(typeof type==='number')chord(type)
  else sfx(type)
  assert.equal(sources.length,count+1)
  const n=sources.at(-1)
  assert.ok(n.started&&!n.loop&&n.output.gain.value>0)
  for(let i=0;i<n.buffer.numberOfChannels;i++){
   const {rms,peak}=measure(n.buffer.getChannelData(i))
   assert.ok(rms>.002&&peak<=1,String(type))
  }
  const data=n.buffer.getChannelData(0)
  signatures.add(Array.from(data.slice(0,1200),x=>Math.round(x*1000)).join())
  if(typeof type==='number')tails.push(n.buffer.duration)
 }
 assert.equal(signatures.size,10)
 assert.ok(tails.every((v,i)=>!i||v>tails[i-1]))
 const count=sources.length
 ctx.currentTime=.03;sfx('spark');assert.equal(sources.length,count)
 ctx.currentTime=.3;sfx('spark');assert.equal(sources.length,count+1)
 prefs.sound=false;audio(prefs);tap();sfx('ice');chord(4)
 assert.equal(sources.length,count+1)
})

function surface(){
 const rings=[],pulses=[],classes=new Set()
 const ctx=new Proxy({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  putImageData(img){this.bytes=new Uint32Array(img.data.buffer).slice()},
  ellipse(x,y,r){rings.push([x,y,r])},
  createLinearGradient(){pulses.push(this.shadowBlur);return {addColorStop(){}}}
 },{get:(t,k)=>k in t?t[k]:(()=>{})})
 const classList={add:k=>classes.add(k),remove:k=>classes.delete(k)}
 return {ctx,rings,pulses,classes,closest:()=>({classList}),style:{},parentNode:{style:{}},getContext:()=>ctx}
}
test('hover paints mineral grains in the clamped footprint, preserving palette, pattern and RNG',()=>{
 const g=new SandEngine({seed:42}),snap=g.snapshot()
 function render(piece,x,patterns=false,p=palettes[0]){
  const canvas=surface()
  painter(canvas,p,patterns)(g,piece,x,0)
  return canvas.ctx.bytes.slice(0,384*80)
 }
 const empty=render(),plain=render('T1',48),marked=render('T1',48,true)
 assert.ok(!empty.some(Boolean))
 assert.equal(plain.filter(Boolean).length,4*32*32)
 assert.ok(new Set(plain).size>20)
 assert.ok(plain[24*384+150]&&plain[55*384+192]&&!plain[55*384+150])
 assert.notDeepEqual(plain,render('T1',48,false,palettes[2]))
 assert.equal(marked.filter(v=>v===0xff2b2014).length,4*4*Array.from({length:256},(_,i)=>mark(1,i%16,i>>4)).filter(Boolean).length)
 const shifted=render('T1',49,true)
 for(let y=8;y<72;y++){
  const row=y*384+144
  assert.deepEqual(shifted.slice(row+4,row+100),marked.slice(row,row+96),'marks must move with the piece')
 }
 assert.deepEqual(render('I3',-100),render('I3',0))
 assert.ok(render('I3',120)[24*384+383])
 assert.deepEqual(g.snapshot(),snap)
})
test('sun glints and prism facets move only with motion enabled, without advancing the game',()=>{
 const g=new SandEngine({level:levels[80]}),snap=g.snapshot()
 for(const reduced of [false,true]){
  const canvas=surface(),paint=painter(canvas,palettes[0],false,reduced)
  paint(g,null,48,0)
  const pixels=canvas.ctx.bytes,first=canvas.pulses.slice()
  canvas.pulses.length=0
  paint(g,null,48,800)
  assert.ok(first.length)
  assert.equal(first.some((v,i)=>v!==canvas.pulses[i]),!reduced)
  assert.equal(pixels.some((v,i)=>v!==canvas.ctx.bytes[i]),!reduced)
 }
 assert.deepEqual(g.snapshot(),snap)
})
test('golden band expands after a 44ms chain hold and reduced motion skips both',()=>{
 for(const reduced of [false,true])for(const combo of [1,2]){
  const canvas=surface(),fx=effects(canvas,reduced)
  fx.emit({type:'bridge',combo,y:120,groups:[Array.from({length:W},(_,i)=>120*W+i)]})
  const hold=combo===2&&!reduced
  assert.equal(fx.step(20),hold?0:20)
  assert.equal(fx.step(30),hold?6:30)
  assert.equal(fx.step(40),40)
  fx.render(.02);fx.render(.15)
  if(reduced)assert.deepEqual(canvas.rings,[])
  else{
   const [[x,y,r],last]=[canvas.rings[0],canvas.rings.at(-1)]
   assert.ok(Math.abs(x-192)<3&&Math.abs(y-480)<4&&last[2]>r)
   const count=canvas.rings.length
   fx.render(1);assert.equal(canvas.rings.length,count)
  }
 }
})
test('presentation timing preserves the complete level 52 replay and Aurora state',()=>{
 const level=levels[51],solved=replay(level)
 for(const reduced of [false,true]){
  const canvas=surface(),fx=effects(canvas,reduced),g=new SandEngine({level})
  let pauses=0,chains=0,aurora=false
  for(const move of solutions[51]){
   assert.ok(g.drop(Math.floor(move/100),move%100))
   for(let frame=0;frame<600&&g.phase!=='idle';frame++){
    const ms=[9,17,25,16][frame%4],dt=fx.step(ms)
    pauses+=ms-dt
    g.advance(dt)
    for(const event of g.events.splice(0)){
     if(event.type==='bridge'&&event.combo>=2)chains++
     fx.emit(event)
    }
    fx.render(dt/1000)
    aurora||=canvas.classes.has('aurora')
   }
   assert.equal(g.phase,'idle')
  }
  assert.equal(g.state,'won')
  assert.equal(g.maxCombo,4)
  assert.ok(chains>=3)
  assert.equal(pauses,reduced?0:44*chains)
  assert.equal(aurora,!reduced)
  fx.render(2)
  assert.equal(canvas.classes.size,0)
  assert.deepEqual(g.snapshot(),solved.snapshot())
 }
})
test('free puzzle 17 earns usable energy and a chain adds a real bonus over separate clears',()=>{
 const game=new SandEngine({level:levels[16]})
 for(const x of [48,32,48]){assert.ok(game.drop(0,x));settle(game)}
 assert.equal(game.state,'playing')
 assert.equal(game.clears,1)
 assert.equal(game.energy,40)
 assert.ok(game.drop(0,48));settle(game)
 assert.ok(game.use('vortex'))
 assert.equal(game.energy,0)
 const chain=new SandEngine()
 chain.grid.fill(1,floor-W/2)
 for(let i=0;i<W;i++)chain.grid[floor+i-(i<W/2?1:2)*W]=2
 chain.phase='fall';settle(chain)
 assert.deepEqual([chain.maxCombo,chain.energy],[2,100])
})
