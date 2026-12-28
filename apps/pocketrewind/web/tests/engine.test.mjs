import test from 'node:test'
import assert from 'node:assert/strict'
import {contracts, inspectorData, devices} from '../engine/contracts.js'
import {start, act, startReplay, eligible, entitlement, product, practice} from '../engine/repairEngine.js'
import {defaults, load, save} from '../engine/storage.js'
import {languages, messages} from '../engine/i18n.js'

const workshop = () => defaults(100)
const begin = (id='cassette-1', profile=workshop()) => start(profile,id).job
function step(j,type,target,tool) {
  assert.deepEqual(act(j,{type,target,tool}),{ok:true},[j.id,type,target,tool].join(' '))
}
function reject(j,reason,type,target,tool) {
  const before=JSON.stringify(j)
  assert.deepEqual(act(j,{type,target,tool}),{ok:false,reason})
  assert.equal(JSON.stringify(j),before)
}
function screws(j,n=4) {
  for(let i=0;i<n;i++) step(j,'screw',i,'screwdriver')
}
function open(j) {
  step(j,'power')
  screws(j)
  step(j,'cover')
}
function finish(j) {
  open(j)
  for(const fault of j.faults)
    for(const tool of fault.tools) step(j,'part',fault.id,tool)
  if(j.calibration) step(j,'calibrate',j.calibration)
  step(j,'cover')
  screws(j)
  step(j,'power')
}
function memory(){
  let raw=null
  return {getItem:()=>raw,setItem:(_,v)=>{raw=v}}
}
test('TC-G25-01 ordered drive belt repair',()=>{
  const j=begin()
  assert.equal(j.stage,'diagnostic')
  step(j,'power')
  assert.equal(j.powerOk,false)
  assert.equal(j.stage,'teardown')
  reject(j,'wrong_tool','screw',0,'solder')
  screws(j)
  assert.deepEqual(j.out,[true,true,true,true])
  step(j,'cover')
  assert.equal(j.coverRemoved,true)
  assert.equal(j.stage,'repair')
  reject(j,'wrong_tool','part','belt','parts')
  step(j,'part','belt','tweezers')
  assert.equal(j.progress.belt,1)
  step(j,'part','belt','parts')
  assert.equal(j.stage,'reassemble')
  step(j,'cover')
  assert.equal(j.coverRemoved,false)
  screws(j)
  step(j,'power')
  assert.equal(j.stage,'resurrected')
  assert.equal(j.powerOk,true)
  assert.equal(j.steps,14)
  reject(j,'complete','power')
})
test('TC-G25-02 interlocks and repeated input',()=>{
  const j=begin()
  step(j,'power')
  screws(j,3)
  reject(j,'screws_locked','cover')
  reject(j,'already_done','screw',2,'screwdriver')
  step(j,'screw',3,'screwdriver')
  step(j,'cover')
  reject(j,'cover_open','screw',2,'screwdriver')
  reject(j,'unresolved','power')
  reject(j,'unresolved','cover')
  step(j,'part','belt','tweezers')
  step(j,'part','belt','parts')
  reject(j,'cover_open','screw',0,'screwdriver')
  step(j,'cover')
  reject(j,'screws_locked','power')
})
test('TC-G25-03 solve all 30 distinct tickets',()=>{
  assert.equal(contracts.length,30)
  assert.equal(contracts.filter(c=>c.free).length,9)
  assert.equal(contracts.filter(c=>!c.free).length,21)
  const p=workshop()
  entitlement(p,'verified',product)
  for(const [i,d] of ['cassette','torch','clock','camera','radio','fan','handheld','turntable','musicbox','pager'].entries()){
    const list=contracts.filter(c=>c.device===d)
    assert.deepEqual(list.map(c=>c.id),[1,2,3].map(n=>d+'-'+n))
    assert.equal(new Set(list.map(c=>JSON.stringify(c.faults))).size,3)
    for(const c of list){
      assert.equal(c.free,i<3)
      assert.equal(c.faults.length,Number(c.id.slice(-1)))
      const j=begin(c.id,p)
      finish(j)
      assert.equal(j.powerOk,true)
      assert.equal(j.stage,'resurrected')
      assert.deepEqual(j.out,[false,false,false,false])
      for(const f of c.faults)assert.equal(j.progress[f.id],f.tools.length)
    }
  }
  assert.equal(p.completedContracts.length,30)
})
test('TC-G25-04 localized inspection does not repair',()=>{
  const p={...workshop(),isPro:true}
  for(const c of contracts){
    const j=begin(c.id,p)
    open(j)
    const before={...j.progress}
    for(const f of c.faults) assert.equal(devices[c.device].includes(f.id),true)
    for(const id of devices[c.device]){
      assert.equal(Object.keys(inspectorData[id]).length,10)
      for(const lang in languages){
        const {title,description}=inspectorData[id][lang]
        assert.match(title,/\S/)
        assert.match(description,/\S/)
      }
      step(j,'inspect',id)
      assert.equal(p.discoveredParts.includes(id),true)
      assert.deepEqual(j.progress,before)
    }
  }
  assert.deepEqual(p.discoveredParts.sort(),Object.keys(inspectorData).sort())
})
test('TC-G25-05 replay retains badges, practice is isolated',()=>{
  const p=workshop()
  finish(begin('cassette-1',p))
  assert.deepEqual(p.completedContracts,['cassette-1'])
  const j=startReplay(p,'cassette-1').job
  assert.equal(j.stage,'diagnostic')
  assert.deepEqual(j.progress,{belt:0})
  assert.deepEqual(p.completedContracts,['cassette-1'])
  finish(j)
  assert.deepEqual(p.completedContracts,['cassette-1'])
  const before=JSON.stringify(p)
  assert.equal(practice(0,'power'),0)
  assert.equal(['screw','fuse','power'].reduce(practice,0),3)
  assert.equal(JSON.stringify(p),before)
})
test('TC-G25-06 one atomic write and corruption recovery',()=>{
  const db=memory(),p=workshop()
  p.language='ja'
  p.discoveredParts=['belt']
  finish(begin('cassette-1',p))
  save(db,p)
  assert.deepEqual(load(db,200),p)
  for(const broken of ['{oops','null','{"schemaVersion":1,"isPro":true}']){
    db.setItem('',broken)
    const r=load(db,222)
    assert.deepEqual(r,defaults(222))
    assert.equal(r.schemaVersion,2)
    assert.equal(r.isPro,false)
    assert.deepEqual(JSON.parse(db.getItem()),r)
  }
})
test('TC-G25-07 only verified full unlock grants access',()=>{
  assert.equal(product,'com.wqs.pocketrewind.full_unlock')
  for(const status of ['verified','restored']){
    const p=workshop(),db=memory()
    assert.deepEqual(start(p,'camera-1'),{ok:false,reason:'paywall_required'})
    entitlement(p,'offline',product)
    assert.equal(p.retryAvailable,true)
    assert.equal(p.isPro,false)
    entitlement(p,status,'wrong')
    assert.equal(p.isPro,false)
    entitlement(p,status,product)
    assert.equal(p.isPro,true)
    assert.equal(p.retryAvailable,false)
    save(db,p)
    const q=load(db)
    assert.equal(begin('camera-1',q).stage,'diagnostic')
    entitlement(q,'revoked',product)
    assert.equal(q.isPro,false)
  }
})
test('TC-G25-08 age, distinct devices and cooldown',()=>{
  const day=86400000,p=defaults(0)
  p.completedContracts=['cassette-1','cassette-2','torch-1']
  assert.equal(eligible(p,3*day),false)
  p.completedContracts.push('clock-1')
  assert.equal(eligible(p,3*day-1),false)
  assert.equal(eligible(p,3*day),true)
  p.reviewAt=3*day
  assert.equal(eligible(p,33*day-1),false)
  assert.equal(eligible(p,33*day),true)
})
test('TC-G25-09 complete native language matrix',()=>{
  assert.deepEqual(Object.keys(languages),'en zh-Hans zh-Hant ja ko de fr es pt-BR it'.split(' '))
  assert.deepEqual(Object.values(languages),'English|简体中文|繁體中文|日本語|한국어|Deutsch|Français|Español|Português (Brasil)|Italiano'.split('|'))
  assert.deepEqual(Object.keys(messages),Object.keys(languages))
  for(const lang in languages){
    assert.deepEqual(Object.keys(messages[lang]),Object.keys(messages.en))
    for(const v of Object.values(messages[lang])){
      assert.match(v,/\S/)
      assert.doesNotMatch(v,/\b(TODO|TBD)\b/i)
    }
  }
})

import {dailyContract,streak,guided,epilogueUnlocked} from '../engine/repairEngine.js'
import {stories,epilogues} from '../engine/stories.js'

test('v1 progress survives the upgrade, including previously paid clocks',()=>{
  const db=memory()
  const legacy={schemaVersion:1,installedAt:200,reviewAt:1234,completedContracts:['clock-3','radio-1'],
    discoveredParts:['belt','gear'],language:'fr',isPro:true,retryAvailable:false,audio:false,haptics:false,
    mat:2,hideName:false,name:'Mia',trained:true,reduced:true}
  save(db,legacy)
  const p=load(db,999)
  assert.deepEqual(p,{...legacy,schemaVersion:2,mode:'cozy',music:true,dailyDone:[],lettersRead:[]})
  assert.deepEqual(JSON.parse(db.getItem()),p)
  save(db,{...p,mode:'master',lettersRead:['clock-3'],dailyDone:['2026-07-16'],music:false})
  assert.deepEqual(load(db),JSON.parse(db.getItem()))
  save(db,{...legacy,mat:-4,language:'?',completedContracts:['clock-3','no-such-job']})
  assert.deepEqual(load(db).completedContracts,['clock-3'])
  assert.equal(load(db).isPro,true)
})
test('every language has a complete neighborhood and 30 distinct letters and replies',()=>{
  const all=new Set()
  assert.deepEqual(Object.keys(stories).sort(),Object.keys(languages).sort())
  for(const lang in languages){
    const customers=stories[lang]
    assert.deepEqual(Object.keys(customers).sort(),Object.keys(devices).sort())
    assert.equal(new Set(Object.values(customers).map(n=>n.name)).size,10)
    assert.ok(epilogues[lang].length>35)
    all.add(epilogues[lang])
    for(const [id,n] of Object.entries(customers)){
      assert.ok(messages[lang][id+'Fail'].trim())
      for(const field of [n.name,n.memory,n.role])assert.match(field,/\S/)
      assert.equal(n.letters.length,3)
      for(const pair of n.letters){
        assert.equal(pair.length,2)
        for(const body of pair){
          assert.ok(body.trim().length>=10)
          assert.doesNotMatch(body,/\b(TODO|TBD)\b|[<>]/i)
          all.add(body)
        }
      }
    }
  }
  assert.equal(all.size,610)
})
test('master requires a power test, then diagnosis and in-band tuning before closure',()=>{
  const p={...workshop(),mode:'master',isPro:true}
  const tuned=[]
  for(const c of contracts){
    const j=begin(c.id,p)
    assert.equal(guided(j),false)
    reject(j,'test_first','screw',0,'screwdriver')
    reject(j,'unavailable','calibrate',1)
    open(j)
    for(const f of j.faults)for(const tool of f.tools)step(j,'part',f.id,tool)
    if(j.stage==='calibration'){
      tuned.push(j.id)
      reject(j,'untuned','cover')
      for(const value of [null,NaN,0,100,j.calibration-6,j.calibration+6])reject(j,'untuned','calibrate',value)
      step(j,'calibrate',j.calibration+5)
      reject(j,'unavailable','calibrate',j.calibration)
    }
    assert.equal(j.stage,'reassemble')
    assert.equal(epilogueUnlocked(p),false)
    step(j,'cover');screws(j);step(j,'power')
  }
  assert.deepEqual(tuned,['clock-3','camera-3','radio-3','turntable-3','musicbox-3'])
  assert.equal(epilogueUnlocked(p),true)
})
test('daily combinations are deterministic, paid, solvable and independent of the book',()=>{
  const p=workshop(),seen=new Set()
  for(const bad of ['2026-02-29','today','',null])assert.throws(()=>dailyContract(bad),RangeError)
  assert.deepEqual(start(p,'daily-2026-12-27'),{ok:false,reason:'paywall_required'})
  entitlement(p,'restored',product)
  for(let i=0;i<366;i++){
    const date=new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10)
    const c=dailyContract(date)
    assert.deepEqual(c,dailyContract(date))
    assert.ok([2,3].includes(c.faults.length))
    assert.equal(new Set(c.faults.map(f=>f.id)).size,c.faults.length)
    for(const f of c.faults)assert.ok(devices[c.device].includes(f.id))
    seen.add(c.device)
    finish(begin(c.id,p))
    assert.equal(p.dailyDone.at(-1),date)
  }
  assert.equal(seen.size,10)
  finish(begin('daily-2024-12-31',p))
  assert.equal(p.dailyDone.length,366)
  assert.deepEqual(p.completedContracts,[])
  assert.equal(streak(p.dailyDone,'2025-01-01'),366)
  assert.equal(streak(p.dailyDone,'2025-01-02'),0)
  assert.equal(streak(['2026-12-25','2026-12-27'],'2026-12-27'),1)
})

test('cold start draws and syncs with all images pending and retries audio on touch',async t=>{
  const main={dataset:{},querySelectorAll:()=>[]},calls=[],images=[],listeners={}
  let attempts=0
  class BlockedAudio {
    state='suspended'
    createGain(){return {connect(){},gain:{}}}
    createBuffer(channels,n){const data=new Float32Array(n);return {getChannelData:()=>data}}
    resume(){attempts++;return Promise.reject(Error('gesture required'))}
  }
  globalThis.Image=class {
    constructor(){images.push(this)}
    decode(){return new Promise(()=>{})}
  }
  globalThis.document={
    documentElement:{},querySelector:()=>main,
    addEventListener(type,fn,options){listeners[type]={fn,capture:options===true||options?.capture}}
  }
  globalThis.window={AudioContext:BlockedAudio,navigator:{userActivation:{hasBeenActive:false}},
    addEventListener(){},Workshop:{postMessage:value=>calls.push(JSON.parse(value))}}
  globalThis.matchMedia=()=>({matches:false})
  globalThis.requestAnimationFrame=()=>1
  t.after(()=>{for(const k of ['Image','document','window','matchMedia','requestAnimationFrame'])delete globalThis[k]})
  await import('../app.js')
  assert.equal(main.dataset.screen,'shelf')
  assert.equal(main.innerHTML.match(/data-action="device:/g).length,10)
  assert.deepEqual(calls,[{action:'sync',value:product}])
  assert.deepEqual(images.map(i=>i.src).sort(),[...Object.keys(devices),'walnut','mat','lock','emblem'].map(id=>'assets/'+id+'.png').sort())
  assert.equal(attempts,1)
  for(const type of ['pointerdown','touchstart']){
    assert.equal(listeners[type].capture,true)
    listeners[type].fn()
  }
  assert.equal(attempts,3)
})

test('shelf PNGs stay below 10 MB of decoded RGBA',async()=>{
  const {readFile}=await import('node:fs/promises')
  let bytes=0
  for(const id of [...Object.keys(devices),'walnut','mat','lock','emblem']){
    const png=await readFile(new URL('../assets/'+id+'.png',import.meta.url))
    bytes+=png.readUInt32BE(16)*png.readUInt32BE(20)*4
  }
  assert.ok(bytes<10_000_000,bytes+' bytes')
})
