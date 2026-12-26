import {contracts,devices} from './contracts.js'
export const product='com.wqs.pocketrewind.full_unlock'
const fail=reason=>({ok:false,reason})
const add=(list,id)=>{if(!list.includes(id))list.push(id)}
export function start(profile,id,sandbox=false){
  const c=contracts.find(t=>t.id===id)
  if(!c)return fail('unknown')
  if((!c.free||sandbox)&&!profile.isPro)return fail('paywall_required')
  const faults=sandbox?[]:c.faults
  return {ok:true,job:{id,profile,device:c.device,sandbox,faults,stage:'diagnostic',powerOk:false,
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
      if(!j.sandbox)add(profile.completedContracts,j.id)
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
      j.coverRemoved=false
      j.stage='reassemble'
    }else return fail('test_first')
  }else if(type==='part'){
    if(stage!=='repair')return fail('unavailable')
    const f=pending(j).find(f=>f.id===target)
    if(!f)return fail('intact')
    if(f.tools[j.progress[target]]!==tool)return fail('wrong_tool')
    j.progress[target]++
    if(!pending(j).length)j.stage='reassemble'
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
  if(!p.isPro)p.mat=0
}
export function eligible(p,now){
  const day=86400000
  return now-p.installedAt>=3*day && new Set(p.completedContracts.map(id=>id.split('-')[0])).size>=3 &&
    (p.reviewAt===null||now-p.reviewAt>=30*day)
}
