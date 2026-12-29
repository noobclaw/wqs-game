import {tools} from './engine/sandEngine.js'
import {dailyLevel} from './engine/levels.js'
import {utcDay} from './engine/storage.js'

const codes=['LIUSHA2026','XHS2026']
const ids=['coast','sun']
export function dayKey(){
 const d=new Date()
 return [d.getFullYear(),d.getMonth()+1,d.getDate()].map(v=>String(v).padStart(2,'0')).join('-')
}
export function refresh(s){
 if(s.shareRewardDate!==dayKey()){
  s.shareRewardCount=0
  s.shareRewardDate=dayKey()
 }
}
export function challenge(r){
 if(!r||!Number.isInteger(r.level)||!Number.isSafeInteger(r.seed))return null
 if(r.mode==='daily'){
  if(r.seed<utcDay()-29||r.seed>utcDay()||dailyLevel(r.seed).id!==r.level)return null
 }else if(r.mode==='zen'){
  if(r.level!==0||r.seed<0||r.seed>4294967295)return null
 }else if(r.mode!=='puzzle'||r.level<1||r.level>100||r.seed!==1)return null
 return {mode:r.mode,seed:r.seed,level:r.level}
}
export function merge(all){
 const first=all[0]||{}
 const s={schemaVersion:3,language:'zh-Hans',track:first.track===0?0:1,theme:0,
  completed:[],dailyDone:[],gallery:[],redeemedCodes:[],shareRewardCount:0,
  followGiftClaimed:false,guideSeen:false,bestScore:0,completedRuns:0,chains:0,unlockedLevels:1}
 refresh(s)
 for(const k of ['music','sound','haptics'])s[k]=first[k]!==false
 for(const k of ['colorblind','reduced','taught'])s[k]=first[k]===true
 if([0,1,2,3,4].includes(first.theme))s.theme=first.theme
 const union=(k,ok)=>Array.from(new Set([].concat(...all.map(d=>d[k]||[])).filter(ok)))
 for(const r of all){
  if(r.schemaVersion===1&&r.unlockedLevels>1&&r.unlockedLevels<=101){
   const id=r.unlockedLevels-1
   r.completed=[id]
   if(id%20===0)r.gallery=[id/20]
  }
  for(const k of ['bestScore','completedRuns','chains','unlockedLevels']){
   if(Number.isSafeInteger(r[k]))s[k]=Math.max(s[k],r[k])
  }
  if(r.shareRewardDate===s.shareRewardDate&&Number.isInteger(r.shareRewardCount))
   s.shareRewardCount=Math.min(3,Math.max(s.shareRewardCount,r.shareRewardCount))
  if(r.guideSeen)s.guideSeen=true
  if(r.followGiftClaimed)s.followGiftClaimed=true
 }
 s.completed=union('completed',n=>n>=1&&n<=100)
 s.gallery=union('gallery',n=>n>=1&&n<=10)
 s.dailyDone=union('dailyDone',n=>n>0).sort((a,b)=>b-a).slice(0,1600)
 s.redeemedCodes=union('redeemedCodes',k=>ids.includes(k))
 // Never revive a spent charge from a stale save. Add only grants missing in the latest record.
 const grants=d=>Number(!!d.followGiftClaimed)+(d.redeemedCodes||[]).length+
  (d.shareRewardDate===s.shareRewardDate?d.shareRewardCount:0)
 for(const k of tools)s[k]=(first[k]||0)+2*Math.max(0,grants(s)-grants(first))
 s.star=!!(first.star||grants(s)||all.some(d=>d.star))
 const r=first.report
 if(challenge(r)&&[r.score,r.combo,r.clears,r.moves].every(n=>Number.isSafeInteger(n)&&n>=0)&&
   typeof r.grid==='string'&&/^[0-9ab]{13824}$/.test(r.grid)){
  s.report=Object.assign(challenge(r),{score:r.score,combo:r.combo,clears:r.clears,moves:r.moves,grid:r.grid,won:r.won===true})
 }
 return s
}
export function grant(s){
 for(const k of tools)s[k]+=2
 s.star=true
}
export function redeem(s,raw){
 const id=ids[codes.indexOf(raw.trim().toUpperCase())]
 if(!id)return '兑换码无效，请核对后再试'
 if(s.redeemedCodes.includes(id))return '此兑换码已领取'
 s.redeemedCodes.push(id)
 grant(s)
 return ''
}
