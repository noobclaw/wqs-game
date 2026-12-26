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
  for(const fault of contracts.find(c=>c.id===j.id).faults)
    for(const tool of fault.tools) step(j,'part',fault.id,tool)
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
test('TC-G25-03 solve all 18 distinct tickets',()=>{
  assert.equal(contracts.length,18)
  assert.equal(contracts.filter(c=>c.free).length,6)
  assert.equal(contracts.filter(c=>!c.free).length,12)
  const p=workshop()
  entitlement(p,'verified',product)
  for(const [i,d] of ['cassette','torch','clock','camera','radio','fan'].entries()){
    const list=contracts.filter(c=>c.device===d)
    assert.deepEqual(list.map(c=>c.id),[1,2,3].map(n=>d+'-'+n))
    assert.equal(new Set(list.map(c=>JSON.stringify(c.faults))).size,3)
    for(const c of list){
      assert.equal(c.free,i<2)
      assert.equal(c.faults.length,Number(c.id.slice(-1)))
      const j=begin(c.id,p)
      finish(j)
      assert.equal(j.powerOk,true)
      assert.equal(j.stage,'resurrected')
      assert.deepEqual(j.out,[false,false,false,false])
      for(const f of c.faults)assert.equal(j.progress[f.id],f.tools.length)
    }
  }
  assert.equal(p.completedContracts.length,18)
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
    assert.equal(r.schemaVersion,1)
    assert.equal(r.isPro,false)
    assert.deepEqual(JSON.parse(db.getItem()),r)
  }
})
test('TC-G25-07 only verified full unlock grants access',()=>{
  assert.equal(product,'com.wqs.pocketrewind.full_unlock')
  for(const status of ['verified','restored']){
    const p=workshop(),db=memory()
    assert.deepEqual(start(p,'clock-1'),{ok:false,reason:'paywall_required'})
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
    assert.equal(begin('clock-1',q).stage,'diagnostic')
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
