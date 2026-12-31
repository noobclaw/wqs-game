import {guns,effectiveGun} from './combat.js'
import {maxArmor,rigStats,chips,vitalityArmor,agilityCooldown} from './equipment.js'

// Cumulative threshold after lv promotions. The first two gaps are 250 and 490.
export const xpForLevel=lv=>250*lv+120*lv*(lv-1)
export function rankInfo(xp=0){
 let level=1
 while(level<99&&xp>=xpForLevel(level))level++
 const start=xpForLevel(level-1),into=xp-start,needed=level===99?0:xpForLevel(level)-start
 return {level,xp,into,needed,progress:needed?into/needed:1,dmgBonus:(level-1)*.02,bountyBonus:(level-1)*.03}
}
export const talentDefs={
 firepower:{base:2500,name:['火力增幅','Firepower'],perk:['+8% 伤害','+8% damage']},
 tempo:{base:2800,name:['射速快装','Fire Tempo'],perk:['+5% 射速 · −3.5% 换弹','+5% rate · −3.5% reload']},
 precision:{base:3000,name:['致命暴击','Precision'],perk:['+3.5% 暴击 · +12% 暴伤','+3.5% crit · +12% crit DMG']},
 vitality:{base:2400,name:['强化体格','Vitality'],perk:['+15 生命 · +15 护甲','+15 HP · +15 AP']},
 greed:{base:2200,name:['赏金倍增','Bounty Greed'],perk:['+18% 赏金 · +10% 出售与鉴定','+18% bounty · +10% sale & scan']},
 agility:{base:2600,name:['疾行磁吸','Agility & Magnet'],perk:['+2.5% 移速 · −3% 冷却 · +35 磁吸','+2.5% speed · −3% CD · +35 pull']}
}
export const talentCost=(id,lv)=>Math.round(talentDefs[id].base*1.48**lv/100)*100
export function talentBonuses(s){
 const rank=rankInfo(s.xp)
 const {firepower=0,tempo=0,precision=0,vitality=0,greed=0,agility=0}=s.talents??{}
 return {
  dmgMul:1+.08*firepower+rank.dmgBonus,rateMul:1/(1+.05*tempo),reloadMul:Math.max(.45,1-.035*tempo),
  critBonus:.035*precision,critMultAdd:.12*precision,bonusHp:15*vitality,bonusAp:vitalityArmor(s),
  bountyMul:1+.18*greed+rank.bountyBonus,sellMul:1+.10*greed,appraiseMul:1+.10*greed,
  speedMul:1+.025*agility,cdMul:agilityCooldown(s),magnetRadius:160+35*agility
 }
}
export function upgradeTalent(s,id){
 if(!Object.hasOwn(talentDefs,id))return false
 const lv=s.talents[id],cost=talentCost(id,lv)
 if(lv>=15||s.credits<cost)return false
 s.credits-=cost
 return grantTalent(s,id)
}
export function grantTalent(s,id){
 if(!Object.hasOwn(talentDefs,id)||s.talents[id]>=15)return false
 s.talents[id]++
 if(id==='vitality')s.ap=Math.min(maxArmor(s),s.ap+15)
 return true
}
export const melees={
 knife:{name:['战术军刀','M9 Bayonet'],price:0,damage:58,pen:.25,range:68,cd:.42,arc:120,color:'#dbe9f4'},
 machete:{name:['廓尔喀开山刀','Kukri Machete'],price:14000,damage:92,pen:.4,range:82,cd:.48,arc:145,color:'#ffba52'},
 katana:{name:['钛合金武士刀','Titanium Katana'],price:38000,damage:138,pen:.62,range:96,cd:.4,arc:165,lunge:26,color:'#7cf4ff'},
 plasma:{name:['高频等离子刃','HF Plasma Blade'],price:82000,damage:210,pen:.95,range:108,cd:.34,arc:180,lunge:34,color:'#ff4de6'}
}
export const meleeOrder=Object.keys(melees)
export function equipMelee(s,id){
 if(!meleeOrder.includes(id)||id===s.melee)return false
 if(!s.ownedMelees.includes(id)){
  if(s.credits<melees[id].price)return false
  s.credits-=melees[id].price
  s.ownedMelees.push(id)
 }
 s.melee=id
 return true
}
export const bestPrimary=s=>s.ownedGuns.filter(id=>guns[id].slot==='primary'&&guns[id].price>guns[s.gun].price)
 .sort((a,b)=>guns[b].price-guns[a].price)[0]

export function masteryLevel(s,id){
 if(typeof id!=='string'||!Object.hasOwn(guns,id)||!Object.hasOwn(s.mastery??{},id))return 0
 const lv=s.mastery[id]
 return Number.isInteger(lv)&&lv>=1&&lv<=5?lv:0
}
export const masteryCost=(id,lv)=>Math.round((4500+guns[id].price*.22)*1.55**lv/100)*100
export function forgeMastery(s,id){
 if(typeof id!=='string'||!Object.hasOwn(guns,id)||!s.ownedGuns.includes(id))return false
 const lv=masteryLevel(s,id),cost=masteryCost(id,lv)
 if(lv>=5||!(s.credits>=cost))return false
 s.credits-=cost
 s.mastery??={}
 s.mastery[id]=lv+1
 return true
}
export const masteryBonus=lv=>({
 dmgMul:1+.10*lv,reloadMul:Math.max(.75,1-.04*lv),
 tracerColor:lv>=5?0xff3b7f:lv>=4?0x45faff:lv>=3?0xffdf54:null
})
// effectiveGun can return a shared catalogue entry. Keep unmodified weapons identical.
export function masteredGun(s,id){
 const w=effectiveGun(id,s.mods),lv=masteryLevel(s,id)
 if(!lv)return w
 const {dmgMul,reloadMul,tracerColor}=masteryBonus(lv)
 return {...w,damage:w.damage*dmgMul,reload:w.reload*reloadMul,masteryColor:tracerColor}
}

export function combatPower(s){
 const tb=talentBonuses(s),blade=melees[s.melee]
 const levels=o=>Object.values(o).reduce((sum,n)=>sum+n,0)
 // Sustained damage over one magazine and a full reload, weighted for armor penetration.
 const dps=id=>{
  const w=masteredGun(s,id)
  const cycle=w.mag*w.rate*tb.rateMul+w.reload*tb.reloadMul*(1-rigStats(s).reload/100)
  const crit=1+((w.critChance??0)+tb.critBonus)*(1+tb.critMultAdd)
  return w.damage*(w.pellets??1)*w.mag*crit*(1+w.penetration*.5)/cycle
 }
 const weapons=dps(s.gun)+.45*dps(s.sidearm)+.3*blade.damage/blade.cd
 return Math.round(weapons*tb.dmgMul*4+maxArmor(s)*3+s.rig*90+chips[s.chip].price/200+
  levels(s.mods)*45+levels(s.hideout)*60+rankInfo(s.xp).level*40+levels(s.talents)*80)
}
