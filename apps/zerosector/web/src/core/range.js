import {W,H} from './map.js'

export function rangeWorld(){
 const blocks=[]
 const cover=(x,y,w,h,s='wall')=>blocks.push({x,y,w,h,s,solid:true})
 for(const y of [616,1304])cover(1060,y,1216,32)
 for(const x of [468,1652])cover(x,960,32,656)
 for(const y of [810,1110])cover(704,y,166,26)
 for(const y of [756,960,1164])cover(1570,y,36,182,'trenchSandbag')
 const barrels=[[1140,690],[1300,1200],[1450,800],[850,1200]].map(([x,y])=>({x,y,hp:25,dead:false,respawnAt:0}))
 // CombatFX indexes both beacon slots even when extraction is disabled.
 const exits=['A','B'].map(id=>({id,x:-2048,y:-2048,hold:0,zh:'',en:''}))
 const slab=Object.assign(['range',452,600,1216,720],{id:'range',x:452,y:600,w:1216,h:720,stencil:'ZERO  //  RANGE'})
 return {
  W,H,id:'range',code:'RANGE',zh:'实战靶场',en:'Firing range',stage:0,act:0,duration:Infinity,
  biome:'indoor',spawn:{x:780,y:960},lever:{x:-2048,y:-2048},exits,blocks,structures:blocks,barrels,
  sites:[slab],roads:[],buildings:[],doors:[],decor:[],boxes:[],water:[],bridges:[],rails:[],trails:[],
  lootMult:0,tierBoost:0,theme:{
   sky:0x101b24,fog:0x182433,fogDensity:.0035,terrain:'#52616a',field:'concrete',tint:0xaabcce,
   sun:0xe1efff,sunIntensity:1.55,direction:[-10,36,-8],hemiSky:0xd1edff,hemiGround:0x435364,
   hemiIntensity:1.16,lamp:0x85eaff,environmentIntensity:.56,toneMappingExposure:1.12
  }
 }
}

export function rangeDummies(){
 return [
  [950,775,200,0,0,'无甲靶'],[1010,875,250,140,3,'中甲靶'],
  [1120,1060,300,140,3,'战术靶'],[1160,1180,400,360,6,'重甲靶'],
  ...[1300,1390,1480].map(x=>[x,960,260,200,4,'贯通靶'])
 ].map(([x,y,hp,armor,level,name],index)=>({
  x,y,hp,max:hp,armor,maxArmor:armor,level,name,index,a:Math.PI,team:1,isDummy:true,
  tierLabel:'Lv.'+level,respawnAt:0,firstHitAt:0,type:'guard',sprite:level>=4?'enemy_elite':'enemy_guard'
 }))
}

export const rangeStats=()=>({totalDmg:0,hits:0,crits:0,critRate:0,dps:0,peakDps:0,lastHit:0,lastTtk:0,samples:[]})

export function updateDps(stats,now){
 const samples=stats.samples
 while(samples.length&&samples[0].t<=now-3+1e-9)samples.shift()
 // Use a one-second floor for bursts and keep the full divisor once the window fills.
 if(!samples.length){stats.dps=0;delete stats.startedAt;return}
 stats.startedAt??=samples[0].t
 const span=Math.min(3,Math.max(1,now-stats.startedAt))
 stats.dps=Math.round(samples.reduce((sum,s)=>sum+s.dmg,0)/span)
 stats.peakDps=Math.max(stats.peakDps,stats.dps)
}

export function recordHit(stats,t,dmg,crit){
 stats.samples.push({t,dmg,crit})
 stats.hits++
 if(crit)stats.crits++
 stats.critRate=Math.round(stats.crits/stats.hits*100)
 stats.totalDmg+=dmg
 stats.lastHit=dmg
 updateDps(stats,t)
}
