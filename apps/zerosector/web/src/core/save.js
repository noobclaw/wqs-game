import {modeOrder} from './modes.js'
import {operators} from "./operators.js"
import {maps,mapList} from './maps.js'
import {items,total,stockLimits} from './items.js'
import {guns,armor} from './combat.js'
import {packs,safes} from './inventory.js'
import {blocked,W,H,world} from './map.js'
import {buffs} from './hideout.js'
import {helmets,rigs,stockCap,maxArmor,validChip} from './equipment.js'
import {talentDefs,melees} from './progression.js'
export {stockLimits}
export const fresh=()=>({version:1,mode:'extract',bestWave:0,bestBossRush:0,xp:0,talents:Object.fromEntries(Object.keys(talentDefs).map(id=>[id,0])),
 mastery:{},cratePity:0,
 ownedGuns:['m4','m9'],melee:'knife',ownedMelees:['knife'],helmet:0,rig:0,chip:'none',chips:[],hideout:{bench:0,medbay:0,gym:0,rig:0},parts:0,quest:0,corpse:null,map:'dam',cleared:[],unlocked:1,freeSelect:false,lang:'zh-Hans',credits:18000,raids:0,stash:[],op:0,gun:'m4',sidearm:'m9',mods:{muzzle:0,mag:0,optic:0,ammo:0},frag:1,stim:1,plate:1,keycard:0,level:2,ap:90,pack:0,safe:0,med:2,smoke:2,
 touchControls:'auto',tutorial:true,music:.45,sfx:.65,muted:false,reduce:false,days:[],daily:{},last:null})
const int=(n,max=1e10)=>Number.isSafeInteger(n)&&n>=0&&n<=max
export const dateKey=(date=new Date())=>[date.getFullYear(),date.getMonth()+1,date.getDate()].join('-')
const validMap=id=>typeof id==='string'&&Object.hasOwn(maps,id)
export const accessible=(s,id)=>validMap(id)&&(s.freeSelect||maps[id].stage<=s.unlocked)
export function clearSector(s,id){
 if(!validMap(id))return
 if(!s.cleared.includes(id))s.cleared.push(id)
 const next=Math.min(mapList.length,maps[id].stage+1)
 if(next<=s.unlocked)return
 s.unlocked=next
 if(next>maps[id].stage)return mapList[next-1]
}
// Search outward on the pixel grid, keeping legal sub-pixel death positions intact.
export function openPoint(map,x,y,valid=(a,b)=>!blocked(map,a,b)){
 if(valid(x,y))return {x,y}
 x=Math.round(x);y=Math.round(y)
 let best,distance=Infinity
 const consider=(a,b)=>{
  const d=(a-x)**2+(b-y)**2
  if(d<distance&&valid(a,b)){best={x:a,y:b};distance=d}
 }
 for(let r=0;r*r<distance&&r<=W;r++){
  for(let i=-r;i<=r;i++){
   consider(x+i,y-r);consider(x+i,y+r)
   if(Math.abs(i)<r){consider(x-r,y+i);consider(x+r,y+i)}
  }
 }
 return best
}
function restoreCorpse(c){
 if(!c||!validMap(c.map)||!Number.isFinite(c.x)||!Number.isFinite(c.y)||
    c.x<0||c.x>W||c.y<0||c.y>H||!int(c.level,armor.length-1)||!int(c.ap,armor[c.level])||
    typeof c.gun!=='string'||!Object.hasOwn(guns,c.gun)||c.gun!=='m9'&&guns[c.gun].slot!=='primary'||
    typeof c.sidearm!=='string'||!Object.hasOwn(guns,c.sidearm)||guns[c.sidearm].slot!=='secondary'||
    !Array.isArray(c.items)||c.items.length>12||!c.items.every(id=>typeof id==='string'&&Object.hasOwn(items,id)))return null
 const {map,gun,sidearm,level,ap}=c
 if(!c.items.length&&gun==='m9'&&sidearm==='m9'&&!level)return null
 return {map,...openPoint(world(map),c.x,c.y),gun,sidearm,level,ap,items:c.items}
}
export function restore(raw){
 const s=fresh()
 let t
 try{t=JSON.parse(raw)}catch{return s}
 if(t?.version!==1)return s
 if(modeOrder.includes(t.mode))s.mode=t.mode
 if(int(t.bestWave))s.bestWave=t.bestWave
 if(Number.isFinite(t.bestBossRush)&&t.bestBossRush>0&&t.bestBossRush<=1e10)s.bestBossRush=t.bestBossRush
 if(int(t.xp))s.xp=t.xp
 if(int(t.cratePity,4))s.cratePity=t.cratePity
 if(t.mastery&&typeof t.mastery==='object'&&!Array.isArray(t.mastery))
  for(const [id,lv] of Object.entries(t.mastery))
   if(Object.hasOwn(guns,id)&&int(lv,5)&&lv>0)s.mastery[id]=lv
 for(const id of Object.keys(s.talents))if(int(t.talents?.[id],15))s.talents[id]=t.talents[id]
 for(const [key,defs] of [['ownedGuns',guns],['ownedMelees',melees]]){
  if(Array.isArray(t[key]))s[key]=[...new Set([...s[key],...t[key].filter(id=>typeof id==='string'&&Object.hasOwn(defs,id))])]
 }
 if(s.ownedMelees.includes(t.melee))s.melee=t.melee
 s.corpse=restoreCorpse(t.corpse)
 if(t.hideout&&typeof t.hideout==='object'&&!Array.isArray(t.hideout))
  for(const key of Object.keys(s.hideout))if(int(t.hideout[key],3))s.hideout[key]=t.hideout[key]
 if(int(t.helmet,helmets.length-1))s.helmet=t.helmet
 if(int(t.rig,rigs.length-1))s.rig=t.rig
 if(Array.isArray(t.chips))s.chips=[...new Set(t.chips.filter(validChip))]
 if(s.chips.includes(t.chip))s.chip=t.chip
 const limits={parts:99999,quest:15,op:operators.length-1,pack:packs.length-1,safe:safes.length-1,level:armor.length-1,credits:1e10,raids:1e10}
 for(const id of Object.keys(stockLimits))limits[id]=stockCap(s,id)
 for(const [k,max] of Object.entries(limits))if(int(t[k],max))s[k]=t[k]
 if(t.mods&&typeof t.mods==='object'&&!Array.isArray(t.mods))
  for(const k of Object.keys(s.mods))if(Object.hasOwn(t.mods,k)&&int(t.mods[k],3))s.mods[k]=t.mods[k]
 if(int(t.ap,maxArmor(s)))s.ap=t.ap
 else s.ap=maxArmor(s)
 if(typeof t.freeSelect==='boolean')s.freeSelect=t.freeSelect
 if(int(t.unlocked,mapList.length)&&t.unlocked>0)s.unlocked=t.unlocked
 // V4 stored a selected sector but had no campaign gate.
 if(t.unlocked===undefined&&validMap(t.map))s.unlocked=maps[t.map].stage
 if(Array.isArray(t.cleared))for(const id of t.cleared)clearSector(s,id)
 if(accessible(s,t.map))s.map=t.map
 if(['auto','on','off'].includes(t.touchControls))s.touchControls=t.touchControls
 if(t.lang==='en')s.lang='en'
 if(typeof t.gun==='string'&&Object.hasOwn(guns,t.gun)&&(t.gun==='m9'||guns[t.gun].slot==='primary'))s.gun=t.gun
 if(typeof t.sidearm==='string'&&Object.hasOwn(guns,t.sidearm)&&guns[t.sidearm].slot==='secondary')s.sidearm=t.sidearm
 for(const k of ['muted','tutorial','reduce'])if(typeof t[k]==='boolean')s[k]=t[k]
 for(const k of ['music','sfx'])if(Number.isFinite(t[k])&&t[k]>=0&&t[k]<=1)s[k]=t[k]
 if(Array.isArray(t.stash))s.stash=t.stash.filter(id=>typeof id==='string'&&Object.hasOwn(items,id))
 if(Array.isArray(t.days))s.days=[...new Set(t.days.filter(d=>typeof d==='string'&&/^\d{4}-\d{1,2}-\d{1,2}$/.test(d)))].slice(0,7)
 if(t.daily&&typeof t.daily==='object')for(const [key,v] of Object.entries(t.daily))
  if(/^\d{4}-\d{1,2}-\d{1,2}$/.test(key)&&Array.isArray(v))s.daily[key]=[0,1,2].map(i=>int(v[i],2)?v[i]:0)
 if(int(t.last?.kills)&&int(t.last.value)&&typeof t.last.success==='boolean')s.last=t.last
 return s
}
export function checkIn(s,date=dateKey()){
 if(s.days.includes(date)||s.days.length>=7)return 0
 s.days.push(date)
 const reward=s.days.length===7?15000:1000+s.days.length*500
 s.credits+=reward
 return reward
}
export function target(day=dateKey()){
 return 20000+([...day].reduce((a,c)=>a*31+c.charCodeAt(0)>>>0,0)%3)*5000
}
export function settle(s,result,day=dateKey()){
 const {success,kills,secured,boss,exit}=result
 const value=total(secured)
 const income=buffs(s).passiveIncome
 if(income)s.credits=Math.min(1e10,s.credits+income)
 s.stash.push(...secured)
 s.last={success,kills,value}
 const ops=s.daily[day]??=[0,0,0]
 ;[success&&value>=target(day),boss,success&&exit==='B'].forEach((ok,i)=>{if(ok&&!ops[i])ops[i]=1})
 if(!success)Object.assign(s,{gun:'m9',sidearm:'m9',ap:0,level:0,helmet:0,rig:0,med:0,smoke:0,frag:0,stim:0,plate:0})
}
export const rewards=[5000,12000,8000]
export function claim(s,i,day=dateKey()){
 if(s.daily[day]?.[i]!==1)return 0
 s.daily[day][i]=2
 s.credits+=rewards[i]
 return rewards[i]
}
