import {items,total,loot} from './items.js'
export const packs=[[4,4],[5,4],[6,5],[7,5],[8,6]]
export const safes=[[2,1],[2,2],[3,2],[3,3]]
export const packCost=[14000,42000,95000,185000]
export const safeCost=[36000,110000,240000]
export const grid=(w,h)=>({w,h,list:[]})
export const value=g=>total(g.list.map(i=>i.id))
export const size=(i,rot=i.rot)=>rot?[items[i.id].h,items[i.id].w]:[items[i.id].w,items[i.id].h]
export function fits(g,i,x,y,rot=i.rot){
 if(!g||!i||!items[i.id]||!Number.isInteger(x)||!Number.isInteger(y))return false
 const [w,h]=size(i,rot)
 return x>=0&&y>=0&&x+w<=g.w&&y+h<=g.h&&!g.list.some(j=>{
  const [a,b]=size(j)
  return i!==j&&x<j.x+a&&x+w>j.x&&y<j.y+b&&y+h>j.y
 })
}
export function move(from,to,i,x,y,rot=i.rot){
 if(from&&(!from.list.includes(i)||!i.known))return false
 if(to&&!fits(to,i,x,y,rot))return false
 if(from)from.list.splice(from.list.indexOf(i),1)
 if(to)to.list.push(Object.assign(i,{x,y,rot}))
 return true
}
export function auto(from,to,i){
 for(const rot of [!!i.rot,!i.rot])
  for(let y=0;y<to.h;y++)for(let x=0;x<to.w;x++)
   if(move(from,to,i,x,y,rot))return true
 return false
}
export function container(type,x,y,tierBoost=0,r=Math.random){
 // V3 also accepted a seeded RNG as the fourth argument.
 if(typeof tierBoost==='function'){r=tierBoost;tierBoost=0}
 const g=grid(5,4)
 for(const id of loot(type,r,tierBoost))auto(null,g,{id,known:type==='rival'})
 return {type,x,y,g,opened:false}
}
export function secure(pack,safe,success,dropped=false){
 return [...safe.list,...(success&&!dropped?pack.list:[])].map(i=>i.id)
}

export function quickTransfer({box,pack,safe},i){
 const from=[box,pack,safe].find(g=>g.list.includes(i))
 return !!from&&auto(from,from===pack?safe:pack,i)
}
export function lootAll(bins){
 let count=0
 for(const i of [...bins.box.list])if(i.known&&quickTransfer(bins,i))count++
 return count
}
