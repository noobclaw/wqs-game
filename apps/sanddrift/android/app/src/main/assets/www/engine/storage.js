import {names} from './i18n.js'
export const PRODUCT='com.wqs.sanddrift.full_unlock'
export const PRIVACY='https://bigpump.cc/privacy/'
// Keep the original key for both the web store and the native save bridge.
const key='sanddrift.v1',day=86400000
const integer=n=>Number.isSafeInteger(n)&&n>=0
const ids=(a,max)=>Array.isArray(a)&&a.every(i=>integer(i)&&i>0&&i<=max)&&new Set(a).size===a.length
export function load(store,now=Date.now()){
 const base={schemaVersion:2,installed:now,completedRuns:0,lastReview:null,bestScore:0,unlockedLevels:1,
  language:'en',isPro:false,sound:true,haptics:true,theme:0,taught:false,showName:false,name:''}
 const d={...base,music:true,track:0,colorblind:false,reduced:false,gallery:[],dailyDone:[],completed:[],chains:0}
 try{
  const s=JSON.parse(store.getItem(key))
  if(![1,2].includes(s?.schemaVersion)||Object.keys(base).some(k=>k==='lastReview'?
    s[k]!==null&&!Number.isFinite(s[k]):typeof s[k]!==typeof base[k])||
    !Object.prototype.hasOwnProperty.call(names,s.language)||
    ![s.installed,s.completedRuns,s.bestScore,s.unlockedLevels,s.theme].every(integer)||
    s.unlockedLevels<1||s.unlockedLevels>(s.schemaVersion===1?61:101)||s.theme>(s.isPro?4:1))return d
  if(s.schemaVersion===1){
   // v1 stored the highest win plus one. Do not mark skipped puzzles as solved.
   const migrated={...d,...s,schemaVersion:2,completed:s.unlockedLevels>1?[s.unlockedLevels-1]:[]}
   if(migrated.completed[0]%20===0)migrated.gallery.push(migrated.completed[0]/20)
   return migrated
  }
  if(!ids(s.gallery,10)||!ids(s.completed,100)||!ids(s.dailyDone,Number.MAX_SAFE_INTEGER)||
    !integer(s.chains)||![0,1].includes(s.track)||[s.music,s.colorblind,s.reduced].some(v=>typeof v!=='boolean'))return d
  return s
 }catch{return d}
}
export function save(store,s){try{store.setItem(key,JSON.stringify(s));return true}catch{return false}}
export function reviewAllowed(s,now=Date.now()){
 return now-s.installed>=3*day&&s.completedRuns>=5&&(s.lastReview===null||now-s.lastReview>=30*day)
}
export const hasLevel=(s,id)=>integer(id)&&id>=1&&id<=100&&(id<=20||s.isPro)
export const hasTheme=(s,id)=>integer(id)&&id<5&&(id<=1||s.isPro)
export function entitlement(s,message){
 const ok=message.product===PRODUCT&&message.verified===true&&!message.revoked
 if(ok)s.isPro=true
 else if(message.product===PRODUCT&&message.revoked===true){s.isPro=false;if(s.theme>1)s.theme=0}
 return {isPro:s.isPro,retryAvailable:!!message.error}
}
export const utcDay=()=>Math.floor(Date.now()/day)
export function streak(s,today=utcDay()){
 const days=new Set(s.dailyDone)
 let end=days.has(today)?today:today-1,count=0
 while(days.has(end-count))count++
 return count
}
function add(list,id){if(!list.includes(id))list.push(id)}
export function record(s,g,date=null){
 const before=s.gallery.length
 if(g.state==='won'){
  if(date!==null){
   add(s.dailyDone,date)
   // Retain over four years in the native bridge's 16 KiB save budget.
   s.dailyDone.sort((a,b)=>b-a).splice(1600)
  }else{
   const id=g.level.id
   add(s.completed,id)
   s.unlockedLevels=Math.max(s.unlockedLevels,id+1)
   if(id%20===0)add(s.gallery,id/20)
  }
 }
 if(g.maxCombo>=2)s.chains++
 for(let n=2;n<=4;n++)if(g.maxCombo>=n)add(s.gallery,n+4)
 if(s.chains>=5)add(s.gallery,9)
 if(s.chains>=12)add(s.gallery,10)
 return s.gallery.slice(before)
}
