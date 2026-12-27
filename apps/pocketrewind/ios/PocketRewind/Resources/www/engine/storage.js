import {contracts,inspectorData} from './contracts.js'
import {languages} from './i18n.js'
import {validDate} from './repairEngine.js'

// Keep the installed key. Migration and future saves use a single atomic write.
const key='pocketrewind.v1'
export function defaults(now=Date.now()){
  return {schemaVersion:2,installedAt:now,reviewAt:null,completedContracts:[],discoveredParts:[],
    language:'en',isPro:false,retryAvailable:false,audio:true,music:true,haptics:true,mat:0,
    mode:'cozy',dailyDone:[],lettersRead:[],hideName:true,name:'',trained:false,reduced:false}
}
export function save(store,p){
  try{store.setItem(key,JSON.stringify(p));return true}catch{return false}
}
export function load(store,now=Date.now()){
  const base=defaults(now)
  try{
    const p=JSON.parse(store.getItem(key))
    if([1,2].includes(p?.schemaVersion)&&Array.isArray(p.completedContracts)){
      const unique=(a,test)=>Array.isArray(a)?[...new Set(a.filter(test))]:[]
      const ticket=id=>contracts.some(c=>c.id===id)
      for(const k of ['isPro','trained','retryAvailable','audio','music','haptics','hideName','reduced','name']){
        if(typeof p[k]===typeof base[k])base[k]=p[k]
      }
      for(const k of ['installedAt','reviewAt'])if(Number.isFinite(p[k]))base[k]=p[k]
      if(Object.keys(languages).includes(p.language))base.language=p.language
      if([0,1,2].includes(p.mat))base.mat=p.mat
      if(p.mode==='master')base.mode=p.mode
      base.completedContracts=unique(p.completedContracts,ticket)
      base.discoveredParts=unique(p.discoveredParts,id=>Object.keys(inspectorData).includes(id))
      base.dailyDone=unique(p.dailyDone,validDate)
      base.lettersRead=unique(p.lettersRead,id=>ticket(id)||id==='epilogue')
      if(p.schemaVersion===2)return base
    }
  }catch{}
  save(store,base)
  return base
}
