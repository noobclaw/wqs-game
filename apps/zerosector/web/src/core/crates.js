import {guns} from './combat.js'
import {crimsonRelics} from './bosses.js'
import {stockCap} from './equipment.js'
import {items} from './items.js'
import {grantTalent,masteryLevel,melees,talentDefs} from './progression.js'

export const crateTiers={
 standard:{name:['标准军火箱','Standard Crate'],price:12000,prizes:[
  {id:'unownedGun',weight:20},
  {id:'talent',weight:20},
  {id:'parts',weight:30},
  {id:'goldItem',weight:10},
  {id:'purpleBundle',weight:20}
 ]},
 blackgold:{name:['黑金传说箱','Black-Gold Jackpot'],price:45000,prizes:[
  {id:'crimsonRelic',weight:8,jackpot:true},
  {id:'epicWeapon',weight:12,jackpot:true},
  {id:'talentSurge',weight:35},
  {id:'goldCache',weight:45}
 ]}
}
const epic=['scar','saiga','m249','awm','hk416','val','aa12','pkp','vss','barrett','machete','katana','plasma']
const standard=Object.keys(guns).filter(id=>id!=='m9'&&id!=='m4'&&!epic.includes(id))
const gold=['bar','sat','nvg','chip','crest']
const purple=Object.keys(items).filter(id=>items[id].tier===3)

function roll(pool,rng){
 let n=rng()*pool.reduce((sum,p)=>sum+p.weight,0)
 for(const p of pool)if((n-=p.weight)<0)return p
 return pool.at(-1)
}

// Only the winner is granted. Record actual quantities so capped rewards display accurately.
function grant(s,prize,rng){
 const pick=pool=>pool[Math.min(pool.length-1,Math.floor(rng()*pool.length))]
 const unlock=id=>Object.hasOwn(melees,id)?'ownedMelees':'ownedGuns'
 const loot=(pool,count)=>prize.items=Array.from({length:count},()=>pick(pool))
 switch(prize.id){
  case 'unownedGun':
  case 'epicWeapon':{
   const pool=prize.id==='epicWeapon'?epic:standard
   const available=pool.filter(id=>!s[unlock(id)].includes(id))
   if(available.length){
    prize.weapon=pick(available)
    s[unlock(prize.weapon)].push(prize.weapon)
   }else if(prize.id==='unownedGun'){
    prize.parts=28
    prize.credits=9000
   }else{
    prize.credits=30000
    const eligible=s.ownedGuns.filter(id=>masteryLevel(s,id)<5)
    if(eligible.length){
     const id=pick(eligible)
     prize.mastery=id
     s.mastery[id]=masteryLevel(s,id)+1
    }else prize.parts=40
   }
   break
  }
  case 'talent':
  case 'talentSurge':{
   prize.talents=[]
   const levels=prize.id==='talent'?1:2
   for(let i=0;i<levels;i++){
    const pool=Object.keys(talentDefs).filter(id=>s.talents[id]<15)
    if(!pool.length){
     prize.credits=18000*(levels-i)
     prize.parts=25*(levels-i)
     break
    }
    const id=pick(pool)
    grantTalent(s,id)
    prize.talents.push(id)
   }
   break
  }
  case 'parts':prize.parts=24;break
  case 'goldItem':loot(gold,1);break
  case 'purpleBundle':
   prize.keycard=Number(s.keycard<stockCap(s,'keycard'))
   s.keycard+=prize.keycard
   loot(purple,2)
   break
  case 'crimsonRelic':loot(crimsonRelics,1);break
  case 'goldCache':loot(gold,2);prize.parts=40;break
 }
 if(prize.items)s.stash.push(...prize.items)
 if(prize.credits){
  prize.credits=Math.min(prize.credits,1e10-s.credits)
  s.credits+=prize.credits
 }
 if(prize.parts){
  prize.parts=Math.min(prize.parts,99999-s.parts)
  s.parts+=prize.parts
 }
}

export function openCrate(s,tierId,rng=Math.random){
 if(typeof tierId!=='string'||!Object.hasOwn(crateTiers,tierId))return {ok:false}
 const {price,prizes}=crateTiers[tierId]
 if(!(s.credits>=price))return {ok:false}
 const black=tierId==='blackgold'
 const pool=black&&s.cratePity>=4?prizes.filter(p=>p.jackpot):prizes
 const prize={...roll(pool,rng)},jackpot=!!prize.jackpot
 s.credits-=price
 grant(s,prize,rng)
 if(black)s.cratePity=jackpot?0:s.cratePity+1
 const winIndex=20
 const reel=Array.from({length:24},(_,i)=>i===winIndex?prize:{...roll(prizes,rng)})
 return {ok:true,tier:tierId,prize,reel,winIndex,jackpot,pity:s.cratePity}
}
