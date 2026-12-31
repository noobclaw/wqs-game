import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh,restore,settle} from '../src/core/save.js'
import {guns,effectiveGun} from '../src/core/combat.js'
import {stockCap} from '../src/core/equipment.js'
import {items} from '../src/core/items.js'
import {combatPower,masteryLevel,masteryCost,masteryBonus,forgeMastery,melees} from '../src/core/progression.js'
import {openCrate,crateTiers} from '../src/core/crates.js'
import * as T from '../vendor/three.module.min.js'
import {Raid} from '../src/game/engine.js'
import {CombatFX,profile} from '../src/game/vfx3d.js'
import {Base} from '../src/game/ui.js'
import {translate} from '../src/core/i18n.js'
import {AudioDesk} from '../src/game/audio.js'

const funded=()=>({...fresh(),credits:1000000})
test('V8-A migration, strict own firearm levels, bounded pity and KIA persistence',()=>{
 const old=restore('{"version":1}')
 assert.deepEqual([old.mastery,old.cratePity],[{},0])
 const s=restore('{"version":1,"mastery":{"__proto__":5,"constructor":5,"unknown":1,"m4":1,"m9":5,"barrett":6,"ak12":0,"scar":1.2,"val":"3","mp5":-1},"cratePity":4}')
 assert.deepEqual(s.mastery,{m4:1,m9:5})
 for(const v of [null,[],true,4.5,5,-1,'1',{},0,1,2,3,4]){
  const out=restore(JSON.stringify({version:1,mastery:v,cratePity:v}))
  assert.deepEqual(out.mastery,{})
  assert.equal(out.cratePity,[0,1,2,3,4].includes(v)?v:0)
 }
 settle(s,{success:false,secured:[],kills:0})
 const saved=restore(JSON.stringify(s))
 assert.deepEqual([saved.mastery,saved.cratePity,saved.gun],[{m4:1,m9:5},4,'m9'])
})

test('forging charges exact prices, requires ownership, caps at Mk.V and raises both slots’ CP',()=>{
 const s=funded()
 assert.equal(combatPower(s),1605)
 assert.deepEqual(masteryBonus(0),{dmgMul:1,reloadMul:1,tracerColor:null})
 assert.equal(masteryCost('m4',0),6000)
 assert.equal(masteryCost('barrett',0),21700)
 for(const id of ['constructor','__proto__','barrett','knife',null]){
  assert.equal(forgeMastery(s,id),false)
  assert.deepEqual(s,funded())
 }
 for(const id of ['m4','m9']){
  for(let lv=0;lv<5;lv++){
   const cost=Math.round((4500+guns[id].price*.22)*1.55**lv/100)*100
   assert.equal(masteryLevel(s,id),lv)
   const before=combatPower(s)
   s.credits=cost-1
   assert.equal(forgeMastery(s,id),false)
   assert.equal(s.credits,cost-1)
   s.credits++
   assert.equal(forgeMastery(s,id),true)
   assert.equal(s.credits,0)
   assert.ok(combatPower(s)>before)
  }
  s.credits=1000000
  assert.equal(forgeMastery(s,id),false)
  assert.equal(s.credits,1000000)
  assert.equal(s.mastery[id],5)
 }
 assert.deepEqual(masteryBonus(5),{dmgMul:1.5,reloadMul:.8,tracerColor:0xff3b7f})
})

function draw(s,tier,roll,pick=0){
 let first=true
 const r=openCrate(s,tier,()=>{if(first){first=false;return roll}return pick})
 assert.equal(r.ok,true)
 assert.equal(r.tier,tier)
 assert.equal(r.reel.length,24)
 assert.equal(r.reel[r.winIndex],r.prize)
 assert.ok(r.reel.every(p=>crateTiers[tier].prizes.some(def=>def.id===p.id)))
 assert.equal(r.pity,s.cratePity)
 return r
}
test('invalid tiers and underfunded rolls are atomic and never use randomness',()=>{
 for(const tier of ['__proto__','constructor','bronze',null,['standard'],'standard','blackgold']){
  const s={...fresh(),cratePity:3,credits:tier==='standard'?11999:tier==='blackgold'?44999:100000}
  const before=structuredClone(s)
  assert.equal(openCrate(s,tier,assert.fail).ok,false)
  assert.deepEqual(s,before)
 }
 for(const [tier,price] of [['standard',12000],['blackgold',45000]]){
  assert.equal(crateTiers[tier].price,price)
  assert.equal(crateTiers[tier].prizes.reduce((a,p)=>a+p.weight,0),100)
  const s={...fresh(),credits:price}
  draw(s,tier,.99)
  assert.equal(s.credits,0)
 }
})
test('standard unlocks both slots, handles duplicate protection and preserves black-gold pity',()=>{
 const s={...funded(),cratePity:4}
 for(let i=0;i<10;i++)assert.equal(draw(s,'standard',0).prize.id,'unownedGun')
 assert.deepEqual(s.ownedGuns,['m4','m9','mp5','m870','sr','deagle','p90','vector','ak12','glock18','revolver','mp7'])
 draw(s,'standard',0)
 assert.deepEqual([s.credits,s.parts,s.gun,s.sidearm,s.cratePity],[877000,28,'m4','m9',4])
})
test('standard talent grants vitality armor, skips max, and rebates at full talent cap',()=>{
 const s=funded()
 assert.equal(draw(s,'standard',.25,.55).prize.id,'talent')
 assert.deepEqual([s.talents.vitality,s.ap],[1,105])
 for(const id in s.talents)s.talents[id]=15
 s.talents.agility=14
 draw(s,'standard',.25)
 assert.equal(s.talents.agility,15)
 draw(s,'standard',.25)
 assert.deepEqual([s.parts,s.credits],[25,982000])
})
test('standard materials respect caps and stash only the rolled relics',()=>{
 const s=funded()
 assert.equal(draw(s,'standard',.5).prize.id,'parts')
 assert.equal(s.parts,24)
 s.parts=99995
 assert.equal(draw(s,'standard',.5).prize.parts,4)
 assert.equal(s.parts,99999)
 for(const [i,id] of ['bar','sat','nvg','chip','crest'].entries()){
  assert.equal(draw(s,'standard',.74,(i+.5)/5).prize.id,'goldItem')
  assert.equal(s.stash.pop(),id)
 }
 s.keycard=stockCap(s,'keycard')-1
 for(const n of [1,0]){
  const {prize}=draw(s,'standard',.9)
  assert.equal(prize.id,'purpleBundle')
  assert.equal(prize.keycard,n)
  assert.equal(s.keycard,stockCap(s,'keycard'))
 }
 assert.deepEqual(s.stash.map(id=>items[id].tier),[3,3,3,3])
})
test('black-gold guarantees either jackpot on draw five, natural wins also reset',()=>{
 for(const forced of [0,.999]){
  const s=funded()
  for(let i=1;i<=4;i++){
   const r=draw(s,'blackgold',.999)
   assert.deepEqual([r.prize.id,r.jackpot,r.pity],['goldCache',false,i])
  }
  assert.deepEqual([s.stash.length,s.parts],[8,160])
  assert.ok(s.stash.every(id=>items[id].tier===4))
  const r=draw(s,'blackgold',forced)
  assert.deepEqual([r.jackpot,r.pity,r.prize.id,s.credits],[true,0,forced?'epicWeapon':'crimsonRelic',775000])
  for(const [i,id] of ['heart','protocol','serum'].entries()){
   draw(s,'blackgold',.9)
   const win=draw(s,'blackgold',0,(i+.5)/3)
   assert.deepEqual([win.jackpot,win.pity,s.stash.at(-1)],[true,0,id])
  }
 }
})
test('each percentile follows the configured weights, with the jackpot weights renormalized at pity',()=>{
 for(const [tier,pity,expected] of [
  ['standard',0,{unownedGun:20,talent:20,parts:30,goldItem:10,purpleBundle:20}],
  ['blackgold',0,{crimsonRelic:8,epicWeapon:12,talentSurge:35,goldCache:45}],
  ['blackgold',4,{crimsonRelic:40,epicWeapon:60}]
 ]){
  const counts={}
  for(let i=0;i<100;i++){
   const {prize}=draw({...funded(),cratePity:pity},tier,(i+.5)/100)
   counts[prize.id]=(counts[prize.id]??0)+1
  }
  assert.deepEqual(counts,expected)
 }
})
test('epic arsenal grants permanent guns and melee, then a free star and credits',()=>{
 const s=funded()
 for(let i=0;i<13;i++){
  const r=draw(s,'blackgold',.12)
  assert.deepEqual([r.prize.id,r.jackpot,r.pity],['epicWeapon',true,0])
 }
 assert.deepEqual(s.ownedGuns,['m4','m9','scar','saiga','m249','awm','hk416','val','aa12','pkp','vss','barrett'])
 assert.deepEqual(s.ownedMelees,Object.keys(melees))
 s.mastery.m4=5
 draw(s,'blackgold',.12)
 assert.deepEqual([s.mastery,s.credits],[{m4:5,m9:1},400000])
 for(const id of s.ownedGuns)s.mastery[id]=5
 draw(s,'blackgold',.12)
 assert.deepEqual([s.parts,s.credits,Math.max(...Object.values(s.mastery))],[40,385000,5])
})
test('surge rechecks the talent cap between rolls and compensates each unavailable level',()=>{
 const s=funded()
 for(const id in s.talents)s.talents[id]=15
 s.talents.tempo=14
 s.talents.agility=13
 assert.equal(draw(s,'blackgold',.4).prize.id,'talentSurge')
 assert.deepEqual([s.talents.tempo,s.talents.agility],[15,14])
 draw(s,'blackgold',.4)
 assert.deepEqual([s.talents.agility,s.parts,s.credits],[15,25,928000])
 draw(s,'blackgold',.4)
 assert.deepEqual([s.parts,s.credits,s.cratePity],[75,919000,3])
})

test('maximum balances survive a capped talent rebate and restore',()=>{
 const s={...fresh(),credits:1e10,parts:99999}
 for(const id in s.talents)s.talents[id]=15
 const {prize}=draw(s,'standard',.25)
 assert.deepEqual([prize.credits,prize.parts],[12000,0])
 assert.equal(restore(JSON.stringify(s)).credits,1e10)
})

const silent=new Proxy({},{get:()=>()=>{}})
function surface(){
 const gradient=()=>({addColorStop(){}})
 const pixels=(w,h)=>({data:new Uint8ClampedArray(w*h*4)})
 const canvas={getContext:type=>type==='webgl2'?null:ctx}
 const ctx=new Proxy({canvas,createImageData:pixels,getImageData:(x,y,w,h)=>pixels(w,h),
  createRadialGradient:gradient,createLinearGradient:gradient,createConicGradient:gradient,
  measureText:v=>({width:String(v).length*8})},{get:(o,k)=>o[k]??(()=>{})})
 return canvas
}

test('Raid keeps stock gun identity at zero and combines mods, talents and mastery once per slot',()=>{
 const s=fresh()
 const base=new Raid(s,silent)
 assert.equal(base.stats,guns.m4)
 assert.equal(base.weapons.m9.stats,guns.m9)
 s.mods.ammo=2;s.mods.mag=2;s.talents.tempo=2;s.talents.firepower=1
 for(const lv of [0,1,5]){
  s.mastery={m4:lv,m9:5-lv}
  const g=new Raid(s,silent)
  for(const id of ['m4','m9']){
   const w=effectiveGun(id,s.mods),rank=s.mastery[id]
   assert.equal(g.weapons[id].stats.damage,w.damage*(1+.1*rank)*1.08)
   assert.equal(g.weapons[id].stats.reload,w.reload*(1-.04*rank)*(1-.035*2))
  }
 }
 assert.deepEqual([guns.m4.damage,guns.m4.reload],[31,1.75])
})
test('mastery follows player rounds after swapping, never enemy fire with the same gun',()=>{
 const g=new Raid({...fresh(),mastery:{m4:5,m9:3}},silent,{range:true})
 g.fire(g.p,'m4',0)
 g.key('Digit2')
 assert.equal(g.gun,'m9')
 g.fire(g.p,'m9',0)
 g.fire(g.enemies[4],'m4',Math.PI)
 assert.deepEqual(g.bullets.map(b=>b.masteryColor),[0xff3b7f,0xffdf54,undefined])
 assert.equal(g.bullets[2].stats,guns.m4)
 assert.equal(g.bullets[0].stats.damage,46.5)
})
test('fired rounds hit a range target, reload and tint actual CombatFX bolts, flash and lights',t=>{
 globalThis.document={createElement:surface}
 t.after(()=>delete globalThis.document)
 t.mock.method(Math,'random',()=>.9)
 const fx=new CombatFX(new T.Scene()),camera=new T.PerspectiveCamera()
 const original=profile('m4')
 for(const [lv,tint] of [null,null,null,0xffdf54,0x45faff,0xff3b7f].entries()){
  const g=new Raid({...fresh(),mastery:{m4:lv}},silent,{range:true})
  g.fire(g.p,'m4',0)
  const b=g.bullets[0]
  assert.equal(b.masteryColor??null,tint)
  assert.equal(g.travel(b,60),true)
  fx.draw(g,camera,.01)
  const firstColor=pool=>fx.pool[pool].list[0].material.color.getHex()
  assert.equal(firstColor('boltenergy'),tint??original.bolt)
  assert.equal(firstColor('quadflare'),tint??0xffe0b6)
  assert.equal(fx.lights[0].color.getHex(),tint??0xff8424)
  assert.equal(g.travel(b,500),false)
  assert.equal(g.rangeStats.totalDmg,Math.round(31*(1+.1*lv)))
  g.mag.ammo=0
  g.key('KeyR')
  assert.equal(g.reload,1.75*(1-.04*lv))
  assert.deepEqual(profile('m4'),original)
 }
})
test('market keeps 55 actions, five tabs, separate forge controls, and compact deploy structure',()=>{
 const s=funded(),base=new Base(s)
 s.mastery={m4:3,m9:5,mp5:1}
 s.ownedGuns.push('mp5')
 for(const lang of ['zh-Hans','en']){
  const tr=translate(lang),buy=[]
  assert.equal(base.header(tr).split('<nav>')[1].split('</nav>')[0].match(/<button /g).length,4)
  for(const tab of ['guns','mods','gear','rigs','supplies']){
   base.marketTab=tab
   const html=base.store(tr)
   assert.equal(html.match(/data-act="mtab:/g).length,5)
   assert.match(html,/class="market"><div class="cap">.*data-act="range".*data-act="crate-modal"/)
   assert.doesNotMatch(html,/<button\b(?:(?!<\/button>)[\s\S])*<button\b/)
   if(tab==='guns'){
    const card=act=>html.split('data-act="'+act+'"')[1].split('</button>')[0]
    assert.match(card('forge:m4'),/★★★☆☆/)
    assert.match(html,/data-act="forge:m9"[^>]*disabled/)
    assert.match(card('buy1'),/★☆☆☆☆/)
   }else assert.doesNotMatch(html,/data-act="forge:/)
   buy.push(...[...html.matchAll(/data-act="buy(\d+)"/g)].map(m=>Number(m[1])))
  }
  assert.deepEqual(buy.sort((a,b)=>a-b),Array.from({length:55},(_,i)=>i))
  const html=base.deploy(tr)
  for(const [re,n] of [[/class="art"/g,8],[/class="firearm"/g,2],[/aria-pressed="true"/g,2]])assert.equal(html.match(re).length,n)
  const slots=html.split('class="weapons"')[1].split('class="blade-slot"')[0]
  assert.match(slots,/M4A1 SOPMOD[^]*?★★★[^]*?M9A3[^]*?★★★★★/)
  // Both star groups stay inline with their own weapon title. No new grid rows.
  assert.equal(slots.match(/<strong><span>[^<]+<\/span><span class="stars rank-\d">★+<\/span><\/strong>/g).length,2)
 }
})

async function lobby(t,save){
 const nodes={},events={},frames=[]
 const listen=(key,f)=>events[key]=f
 const node=id=>id==='chart'?null:nodes[id]??=Object.assign(surface(),{
  style:{setProperty(k,v){this[k]=v}},classList:{toggle(){},add(){},remove(){}},addEventListener(){},
  replaceChildren(){this.innerHTML=''},firstElementChild:{},lastElementChild:{}
 })
 let raw=JSON.stringify(save)
 const env={window:{addEventListener:listen},document:{documentElement:{},getElementById:node,
  querySelector:node,addEventListener:listen,createElement:surface},
  innerWidth:1024,innerHeight:600,devicePixelRatio:1,Image:class{width=192;async decode(){}},
  Path2D:class{rect(){}},requestAnimationFrame:f=>frames.push(f),localStorage:{getItem:()=>raw,setItem:(k,v)=>raw=v}}
 const old=new Map(Object.keys(env).map(k=>[k,globalThis[k]]))
 Object.assign(globalThis,env)
 t.after(()=>{for(const [k,v] of old)if(v===undefined)delete globalThis[k];else globalThis[k]=v})
 await import('../src/main.js?v8b='+encodeURIComponent(t.name))
 await new Promise(resolve=>setImmediate(resolve))
 const read=()=>JSON.parse(window.render_game_to_text())
 const click=act=>events.click({target:{closest:()=>({dataset:{act}})}})
 const frame=ms=>frames.splice(0).forEach(f=>f(ms))
 return {node,click,read,frame,saved:()=>restore(raw),escape:()=>events.keydown({code:'Escape'})}
}
test('1024×600 lobby forges live, persists immediately, locks the animated spin and reveals on center',async t=>{
 const {node,read,click,frame,saved,escape}=await lobby(t,funded())
 const overlay=()=>node('overlay').innerHTML
 assert.equal(Object.getOwnPropertyDescriptor(window,'render_game_to_text').writable,false)
 assert.deepEqual([read().mastery,read().cratePity],[{},0])
 click('store')
 click('forge:m4')
 assert.equal(read().combatPower,combatPower({...fresh(),mastery:{m4:1}}))
 assert.deepEqual(saved().mastery,{m4:1})
 assert.match(node('base').innerHTML,/★☆☆☆☆/)
 read().mastery.m4=5
 assert.equal(read().mastery.m4,1)
 click('spin:standard')
 assert.equal(read().credits,994000)
 click('crate-modal')
 assert.equal(node('overlay').hidden,false)
 assert.match(overlay(),/黑金保底进度: 0 \/ 5/)
 assert.match(overlay(),/抽取标准军火箱 · ₡12,000/)
 assert.match(overlay(),/抽取黑金传说箱 · ₡45,000/)
 const ticks=t.mock.method(AudioDesk.prototype,'tick')
 const gold=t.mock.method(AudioDesk.prototype,'gold')
 t.mock.method(Math,'random',()=>.99)
 const start=performance.now()
 t.mock.method(performance,'now',()=>start)
 click('spin:blackgold')
 click('spin:standard')
 assert.equal(saved().credits,949000)
 assert.equal(read().cratePity,1)
 assert.equal(overlay().match(/class="prize/g).length,24)
 assert.match(overlay(),/data-act="spin:standard"[^>]*disabled/)
 assert.doesNotMatch(overlay(),/winner/)
 const track=node('crate-track')
 for(let ms=40;ms<1399;ms+=40)frame(start+ms)
 assert.doesNotMatch(overlay(),/winner/)
 assert.ok(track.style['--offset']< -20)
 frame(start+1450)
 assert.equal(track.style['--offset'],-20.5)
 assert.equal(overlay().split('class="prize winner')[0].match(/class="prize"/g).length,20)
 assert.match(overlay(),/金质军官勋章 · 金质军官勋章 · 精密零件 \+40！/)
 assert.equal(gold.mock.callCount(),0)
 const pitches=ticks.mock.calls.map(call=>call.arguments[0])
 assert.ok(pitches.length>10)
 assert.ok(pitches.every((v,i)=>!i||v>pitches[i-1]))
 assert.equal(pitches.at(-1),1)
 Math.random.mock.mockImplementation(()=>0)
 click('spin:blackgold')
 assert.equal(read().cratePity,0)
 frame(performance.now()+1500)
 assert.equal(gold.mock.callCount(),1)
 assert.match(overlay(),/JACKPOT · 非洲之心 · 量子晶核！/)
 click('spin:blackgold')
 escape()
 assert.equal(node('overlay').hidden,true)
 assert.equal(node('base').inert,false)
 frame(performance.now()+1500)
 assert.equal(gold.mock.callCount(),1)
 assert.equal(saved().credits,859000)
 click('deploy')
 assert.match(node('base').innerHTML,/class="stars rank-1">★<\/span>/)
})
test('reduced motion reveals without any frames or ticks, disables unaffordable draws and saves actual unlocks',async t=>{
 const {click,read,node,saved}=await lobby(t,{...fresh(),credits:57000,cratePity:4,reduce:true})
 const ticks=t.mock.method(AudioDesk.prototype,'tick')
 const gold=t.mock.method(AudioDesk.prototype,'gold')
 t.mock.method(Math,'random',()=>.9)
 click('store')
 click('crate-modal')
 click('spin:blackgold')
 const overlay=()=>node('overlay').innerHTML
 assert.match(overlay(),/获得 钛合金武士刀（永久解锁）！/)
 assert.deepEqual(saved().ownedMelees,['knife','katana'])
 assert.equal(read().cratePity,0)
 assert.equal(gold.mock.callCount(),1)
 assert.match(overlay(),/data-act="spin:blackgold"[^>]*disabled/)
 Math.random.mock.mockImplementationOnce(()=>.25)
 Math.random.mock.mockImplementation(()=>0)
 click('spin:standard')
 assert.match(overlay(),/火力增幅 免费 \+1 级！/)
 assert.equal(saved().talents.firepower,1)
 assert.equal(read().credits,0)
 assert.equal(ticks.mock.callCount(),0)
 assert.match(overlay(),/data-act="spin:standard"[^>]*disabled/)
 click('spin:standard')
 assert.equal(saved().talents.firepower,1)
 click('close')
 assert.equal(node('overlay').hidden,true)
})
