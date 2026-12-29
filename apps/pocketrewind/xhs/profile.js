import {load} from './engine/storage.js'
import {contracts} from './engine/contracts.js'
import {validDate} from './engine/repairEngine.js'

export function day(){
  const d=new Date()
  return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)
}
export function validTicket(id){
  return contracts.some(c=>c.id===id)||typeof id==='string'&&id.startsWith('daily-')&&validDate(id.slice(6))
}
export function resetDay(p){
  if(p.shareRewardDate!==day()){p.shareRewardDate=day();p.shareRewardCount=0}
}
const count=n=>Number.isSafeInteger(n)&&n>=0?n:0
// Merge permanent claims by ID. Compute spendable hints from grants minus consumption.
export function merge(all){
  const profiles=(all.length?all:[{}]).map(raw=>load({getItem:()=>JSON.stringify(raw),setItem:()=>{}}))
  const p=profiles[0]
  for(const k of ['completedContracts','dailyDone','discoveredParts','lettersRead']){
    p[k]=Array.from(new Set([].concat(...profiles.map(d=>d[k]))))
  }
  p.name=''
  p.trained=profiles.some(d=>d.trained)
  p.followGiftClaimed=all.some(d=>d.followGiftClaimed===true)
  p.followShown=p.followGiftClaimed||all.some(d=>d.followShown===true)
  p.redeemedCodes=['brass','rose'].filter(id=>all.some(d=>Array.isArray(d.redeemedCodes)&&d.redeemedCodes.includes(id)))
  p.shareRewardDate=day()
  p.shareRewardCount=Math.min(3,Math.max(0,...all.filter(d=>d.shareRewardDate===day()).map(d=>count(d.shareRewardCount))))
  p.shared=Math.max(p.shareRewardCount,...all.map(d=>count(d.shared)))
  p.spent=Math.max(0,...all.map(d=>count(d.spent)))
  p.best=Math.max(0,...all.map(d=>count(d.best)))
  p.latest=all.map(d=>d.latest).find(r=>r&&validTicket(r.id)&&!(r.sandbox&&r.id.startsWith('daily-'))&&['steps','seconds','score','combo','accuracy','fixed'].every(k=>count(r[k])===r[k]))||null
  balance(p)
  return p
}
export function balance(p){
  p.stamps=Number(p.followGiftClaimed)+p.redeemedCodes.length+p.shared
  p.hints=Math.max(0,p.stamps*3-p.spent)
}
