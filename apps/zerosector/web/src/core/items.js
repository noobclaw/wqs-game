// tier, footprint, trade-in price, local names
const catalogue = {
 heart:[5,1,1,260000,'非洲之心 · 量子晶核','Quantum Heart'],
 protocol:[5,2,1,185000,'零号终极协议盘','Zero Protocol Core'],
 serum:[5,1,2,145000,'极夜冷核母液','Cryo-Core Serum'],
 bar:[4,2,1,82000,'纯金储备金条','Gold Bullion'],
 sat:[4,2,2,95000,'军用卫星模块','Satellite Module'],
 nvg:[4,2,1,76000,'四目全景夜视仪','Quad-Tube NVG'],
 plate:[3,2,2,14500,'陶瓷防弹插板','Ceramic Armor Plate'],
 thermal:[3,1,2,16800,'热成像光学模组','Thermal Imager'],
 blueprint:[3,2,1,11200,'枪匠改装蓝图','Gunsmith Blueprint'],
 stim:[2,1,1,9500,'战场肾上腺素','Combat Stim'],
 frag:[2,1,1,6800,'M67 高爆破片手雷','M67 Frag Grenade'],
 medbox:[2,2,1,7200,'军用外科手术包','Surgical Field Kit'],
 black:[4,2,2,68000,'黄金黑匣子','Gold black box'],
 chip:[4,1,1,52000,'战区核心芯片','Sector core chip'],
 crest:[4,1,1,38000,'金质军官勋章','Officer emblem'],
 card:[3,1,1,24500,'红色门禁卡','Vault keycard'],
 drive:[3,2,1,18300,'加密硬盘','Encrypted drive'],
 watch:[3,1,1,21500,'金表','Gold watch'],
 fuel:[3,2,2,12800,'军用燃料','Military fuel'],
 scope:[3,2,1,9600,'战术瞄具','Optic'],
 radio:[2,1,2,8800,'军用电台','Field radio'],
 tag:[2,1,1,5600,'身份牌','Dog tags'],
 files:[2,2,2,13800,'机密档案','Classified files'],
 shot:[2,1,2,3900,'医疗针','Syringe'],
 ammo:[2,2,1,3200,'弹药箱','Ammo case'],
 cell:[2,1,1,2700,'锂电池','Battery'],
 lens:[1,1,1,3100,'光学镜片','Lens'],
 knife:[1,1,2,4400,'军刀','Combat knife'],
 aid:[0,1,1,850,'绷带','Bandage'],
 bolt:[0,1,1,600,'合金螺栓','Bolt'],
 wire:[0,1,1,1200,'铜线圈','Coil'],
 tape:[0,1,1,1000,'绝缘胶带','Tape']
}
export const items=Object.fromEntries(Object.entries(catalogue).map(([id,[tier,w,h,value,zh,en]])=>[id,{id,tier,w,h,value,zh,en}]))
export const colors=['#b4c0c4','#7fd39a','#66baff','#cb8aff','#ffca53','#ff3b5c']
export const times=[.35,.55,.65,.8,1.15]
export const appraiseTime=tier=>times[tier]??1.45
export const total=ids=>ids.reduce((sum,id)=>sum+items[id].value,0)
export function loot(type,r=Math.random,tierBoost=0){
 if(type==='airdrop'){
  const pick=pool=>pool[Math.floor(r()*pool.length)]
  const gold=()=>pick(['bar','sat','nvg','black','chip','crest'])
  return [gold(),tierBoost>=.35&&r()<tierBoost*.32?pick(['heart','protocol','serum']):gold(),
   pick(['drive','blueprint','watch','thermal','plate'])]
 }
 const ids=roll(type,r)
 if(tierBoost<=0||type==='starter')return ids
 // Upgrade individual rolls without changing the starter or consuming RNG on Dam.
 const pick=pool=>pool[Math.floor(r()*pool.length)]
 const gold=()=>pick(['chip','crest','bar','sat','nvg'])
 const upgraded=ids.map((id,index)=>{
  if(type==='medical'&&index===0)return id
  const tier=items[id].tier
  if(r()>=tierBoost)return id
  if(tier>=3)return gold()
  if(tier===2)return pick(['card','watch','plate','blueprint','thermal'])
  return pick(['tag','radio','stim','frag','medbox'])
 })
 if((type==='safe'||type==='weapon')&&r()<tierBoost)upgraded.push(r()<.5?gold():'watch')
 // Pack the relic first so even a bulky safe cannot discard the jackpot.
 if(tierBoost>=.35&&(type==='safe'||type==='boss')&&r()<tierBoost*(type==='boss'?.32:.16))
  upgraded.unshift(pick(['heart','protocol','serum']))
 return upgraded
}
function roll(type,r){
 const choose=a=>a[Math.floor(r()*a.length)]
 const gold=()=>choose(['chip','black','crest'])
 const rare=()=>choose(['scope','radio','tag','files','fuel'])
 const epic=()=>choose(['drive','card','watch'])
 const cheap=()=>choose(['bolt','tape','wire','aid','shot','cell','knife','ammo','lens'])
 switch(type){
  case 'starter':return ['aid','cell','tag','ammo']
  case 'safe':return [epic(),rare(),r()<.85?gold():epic(),epic()]
  case 'boss':return [gold(),epic(),'tag','radio']
  case 'rival':return [epic(),rare(),rare(),'tag',cheap(),r()<.22?gold():epic()]
  case 'medical':return ['shot','aid','shot','cell']
  case 'office':return ['files',epic(),rare()]
  case 'weapon':return ['ammo','scope','knife',r()<.55?epic():rare()]
  case 'elite':return [rare(),rare(),epic()]
  case 'guard':return [cheap(),'tag',cheap()]
  default:return [cheap(),cheap(),rare(),r()<.22?epic():cheap()]
 }
}

export const stockLimits={med:9,smoke:9,frag:9,stim:9,plate:9,keycard:5}
export const stashCount=(s,id)=>s.stash.reduce((n,k)=>n+Number(k===id),0)
export const hasMaterials=(s,cost)=>Object.entries(cost).every(([id,n])=>stashCount(s,id)>=n)
export function takeMaterials(s,cost){
 if(!hasMaterials(s,cost))return false
 for(const [id,n] of Object.entries(cost))for(let i=0;i<n;i++)s.stash.splice(s.stash.indexOf(id),1)
 return true
}
