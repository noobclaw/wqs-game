import {items,stockLimits,takeMaterials,hasMaterials} from './items.js'
import {quests} from './quests.js'

export const stations={
 bench:[[6000,{bolt:2,tape:1}],[18000,{wire:2,blueprint:1}],[45000,{blueprint:2,drive:1}]],
 medbay:[[6500,{aid:2,shot:1}],[19000,{shot:2,cell:1}],[48000,{medbox:1,shot:2}]],
 gym:[[5500,{tape:2,cell:1}],[17000,{fuel:2,radio:1}],[42000,{watch:1,fuel:2}]],
 rig:[[8000,{wire:2,cell:2}],[24000,{drive:2,cell:2}],[60000,{chip:1,drive:2}]]
}
export const recipes={
 med:{cost:3,level:1,count:2},frag:{cost:3,level:1,count:1},stim:{cost:4,level:1,count:1},
 plate:{cost:5,level:2,count:1},keycard:{cost:12,level:3,count:1}
}
export function buffs({hideout={}}){
 const {bench=0,medbay=0,gym=0,rig=0}=hideout
 return {maxHp:[100,112,125,140][medbay],healMul:[1,.9,.8,.7][medbay],
  maxStamina:100+15*gym,sprintMul:[1,1.05,1.1,1.15][gym],appraiseMul:[1,1.15,1.3,1.45][gym],
  modDiscount:[1,.9,.82,.75][bench],passiveIncome:[0,3000,7500,15000][rig]}
}
export function canBuild(s,key){
 const next=Object.hasOwn(stations,key)&&stations[key][s.hideout[key]]
 return !!next&&s.credits>=next[0]&&hasMaterials(s,next[1])
}
export function build(s,key){
 if(!canBuild(s,key))return false
 const [cost,materials]=stations[key][s.hideout[key]]
 takeMaterials(s,materials)
 s.credits-=cost
 s.hideout[key]++
 return true
}
export function canCraft(s,id){
 if(!Object.hasOwn(recipes,id))return false
 const {cost,level,count}=recipes[id]
 return s.hideout.bench>=level&&s.parts>=cost&&s[id]+count<=stockLimits[id]
}
export function craft(s,id){
 if(!canCraft(s,id))return false
 s.parts-=recipes[id].cost
 s[id]+=recipes[id].count
 return true
}
export function neededItems(s){
 const need=new Set(quests[s.quest]?.materials)
 for(const [key,levels] of Object.entries(stations)){
  const next=levels[s.hideout?.[key]??0]
  if(next)for(const id of Object.keys(next[1]))need.add(id)
 }
 return need
}
export const partsValue=id=>Math.max(1,items[id].tier*2+1)
export function dismantleSurplus(s,onlyIndex=null){
 const needed=neededItems(s),before=s.parts
 s.stash=s.stash.filter((id,i)=>{
  if(onlyIndex!==null&&i!==onlyIndex||items[id].tier>3||needed.has(id))return true
  const n=partsValue(id)
  if(s.parts+n>99999)return true
  s.parts+=n
  return false
 })
 return s.parts-before
}
export function sellSafe(s){
 const need=neededItems(s)
 let payout=0
 s.stash=s.stash.filter(id=>{
  if(need.has(id))return true
  payout+=items[id].value
  return false
 })
 s.credits+=payout
 return payout
}
