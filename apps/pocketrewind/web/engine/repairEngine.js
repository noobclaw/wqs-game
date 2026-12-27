import {contracts,devices,tuning} from './contracts.js'
export const product='com.wqs.pocketrewind.full_unlock'
const fail=reason=>({ok:false,reason})
const add=(list,id)=>{if(!list.includes(id))list.push(id)}
export function validDate(date){
  return typeof date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&
    Number.isFinite(Date.parse(date))&&new Date(date).toISOString().startsWith(date)
}
// Use the calendar day as a seed. Timezones do not change a given ticket.
export function dailyContract(dateStr){
  if(!validDate(dateStr))throw new RangeError('Expected YYYY-MM-DD')
  let seed=Date.parse(dateStr)/86400000
  const pick=n=>{
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    return Math.floor(((seed^(seed>>>16))>>>0) / 4294967296 * n)
  }
  const names=Object.keys(devices)
  pick(1)
  const device=names[pick(names.length)]
  const pool=contracts.filter(c=>c.device===device).flatMap(c=>c.faults)
  const faults=[],count=2+pick(2)
  while(faults.length<count&&pool.length){
    const f=pool[pick(pool.length)]
    faults.push({...f,tools:[...f.tools]})
    for(let i=pool.length-1;i>=0;i--)if(pool[i].id===f.id)pool.splice(i,1)
  }
  return {id:'daily-'+dateStr,date:dateStr,device,free:false,faults,calibration:tuning[device]}
}
export function streak(days,today){
  const done=new Set(days)
  let count=0,ms=Date.parse(today)
  if(!done.has(today))ms-=86400000
  while(done.has(new Date(ms).toISOString().slice(0,10))){count++;ms-=86400000}
  return count
}
export function start(profile,id,sandbox=false){
  const c=typeof id==='string'&&id.startsWith('daily-')&&validDate(id.slice(6))
    ?dailyContract(id.slice(6)):contracts.find(t=>t.id===id)
  if(!c||(sandbox&&c.date))return fail('unknown')
  if((!c.free||sandbox)&&!profile.isPro)return fail('paywall_required')
  const faults=sandbox?[]:c.faults
  return {ok:true,job:{id,daily:c.date,calibration:sandbox?undefined:c.calibration,profile,device:c.device,sandbox,faults,stage:'diagnostic',powerOk:false,
    coverRemoved:false,out:[false,false,false,false],steps:0,learned:[],
    progress:Object.fromEntries(faults.map(f=>[f.id,0]))}}
}
export function startReplay(profile,id){
  return profile.completedContracts.includes(id)?start(profile,id):fail('incomplete')
}
export function pending(j){
  return j.faults.filter(f=>j.progress[f.id]<f.tools.length)
}
export function act(j,{type,target,tool}){
  const {stage,profile,coverRemoved,out}=j
  if(stage==='resurrected')return fail('complete')
  if(type==='inspect'){
    if(!coverRemoved||!devices[j.device].includes(target))return fail('unavailable')
    add(j.learned,target)
    if(!j.sandbox)add(profile.discoveredParts,target)
    return {ok:true}
  }
  if(type==='power'){
    if(stage==='diagnostic')j.stage='teardown'
    else{
      if(pending(j).length)return fail('unresolved')
      if(coverRemoved)return fail('cover_open')
      if(stage!=='reassemble'||out.some(Boolean))return fail('screws_locked')
      j.powerOk=true
      j.stage='resurrected'
      if(j.daily)add(profile.dailyDone,j.daily)
      else if(!j.sandbox)add(profile.completedContracts,j.id)
    }
  }else if(type==='screw'){
    if(coverRemoved)return fail('cover_open')
    if(stage==='diagnostic')return fail('test_first')
    if(tool!=='screwdriver')return fail('wrong_tool')
    if(!Number.isInteger(target)||target<0||target>3)return fail('invalid_screw')
    const removing=stage==='teardown'
    if(out[target]===removing)return fail('already_done')
    out[target]=removing
  }else if(type==='cover'){
    if(stage==='teardown'){
      if(!out.every(Boolean))return fail('screws_locked')
      j.coverRemoved=true
      j.stage='repair'
    }else if(coverRemoved){
      if(pending(j).length)return fail('unresolved')
      if(stage==='calibration')return fail('untuned')
      j.coverRemoved=false
      j.stage='reassemble'
    }else return fail('test_first')
  }else if(type==='part'){
    if(stage!=='repair')return fail('unavailable')
    const f=pending(j).find(f=>f.id===target)
    if(!f)return fail('intact')
    if(f.tools[j.progress[target]]!==tool)return fail('wrong_tool')
    j.progress[target]++
    if(!pending(j).length)j.stage=j.calibration?'calibration':'reassemble'
  }else if(type==='calibrate'){
    if(stage!=='calibration')return fail('unavailable')
    if(!inTune(j,target))return fail('untuned')
    j.stage='reassemble'
  }else return fail('unknown')
  j.steps++
  return {ok:true}
}
export function practice(index,action){
  return index<3&&['screw','fuse','power'][index]===action?index+1:index
}
export function entitlement(p,status,id){
  if(id!==product)return
  p.retryAvailable=['offline','error'].includes(status)
  if(['verified','restored'].includes(status))p.isPro=true
  if(status==='revoked')p.isPro=false
}
export function eligible(p,now){
  const day=86400000
  return now-p.installedAt>=3*day && new Set(p.completedContracts.map(id=>id.split('-')[0])).size>=3 &&
    (p.reviewAt===null||now-p.reviewAt>=30*day)
}

export const inTune=(j,value)=>Number.isFinite(value)&&Math.abs(value-j.calibration)<=5
export const guided=j=>j.profile.mode!=='master'
export const epilogueUnlocked=p=>contracts.every(c=>p.completedContracts.includes(c.id))
