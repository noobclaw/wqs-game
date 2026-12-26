import {contracts,inspectorData} from './contracts.js'
import {languages} from './i18n.js'
const key='pocketrewind.v1'
export function defaults(now=Date.now()){
  return {schemaVersion:1,installedAt:now,reviewAt:null,completedContracts:[],discoveredParts:[],
    language:'en',isPro:false,retryAvailable:false,audio:true,haptics:true,mat:0,
    hideName:true,name:'',trained:false,reduced:false}
}
export function save(store,p){
  try{store.setItem(key,JSON.stringify(p));return true}catch{return false}
}
export function load(store,now=Date.now()){
  const base=defaults(now)
  try{
    const p=JSON.parse(store.getItem(key))
    if(p?.schemaVersion===1&&Object.keys(base).every(k=>typeof p[k]===typeof base[k]||k==='reviewAt')&&
       (p.reviewAt===null||Number.isFinite(p.reviewAt))&&Object.keys(languages).includes(p.language)&&
       [0,1,2].includes(p.mat)&&p.completedContracts.every(id=>contracts.some(c=>c.id===id))&&
       p.discoveredParts.every(id=>Object.keys(inspectorData).includes(id)))return p
  }catch{}
  save(store,base)
  return base
}
