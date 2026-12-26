import {names} from './i18n.js'
export const PRODUCT='com.wqs.sanddrift.full_unlock'
export const PRIVACY='https://bigpump.cc/privacy/'
const key='sanddrift.v1',day=86400000
export function load(store,now=Date.now()){
 const d={schemaVersion:1,installed:now,completedRuns:0,lastReview:null,bestScore:0,unlockedLevels:1,
  language:'en',isPro:false,sound:true,haptics:true,theme:0,taught:false,showName:false,name:''}
 try{
  const s=JSON.parse(store.getItem(key))
  if(s?.schemaVersion!==1||Object.keys(d).some(k=>k==='lastReview'?
    s[k]!==null&&!Number.isFinite(s[k]):typeof s[k]!==typeof d[k])||
    !Object.prototype.hasOwnProperty.call(names,s.language)||
    ![s.installed,s.completedRuns,s.bestScore,s.unlockedLevels,s.theme].every(n=>Number.isSafeInteger(n)&&n>=0)||
    s.unlockedLevels<1||s.unlockedLevels>61||s.theme>(s.isPro?4:1))return d
  return s
 }catch{return d}
}
export function save(store,s){try{store.setItem(key,JSON.stringify(s));return true}catch{return false}}
export function reviewAllowed(s,now=Date.now()){
 return now-s.installed>=3*day&&s.completedRuns>=5&&(s.lastReview===null||now-s.lastReview>=30*day)
}
export const hasLevel=(s,id)=>id>=1&&id<=60&&(id<=12||s.isPro)
export const hasTheme=(s,id)=>id>=0&&id<5&&(id<=1||s.isPro)
export function entitlement(s,message){
 const ok=message.product===PRODUCT&&message.verified===true
 if(ok)s.isPro=true
 else if(message.product===PRODUCT&&message.revoked===true){s.isPro=false;if(s.theme>1)s.theme=0}
 return {isPro:s.isPro,retryAvailable:!!message.error}
}
