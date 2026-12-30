import {armor} from './combat.js'
import {stockLimits} from './items.js'

// Tier zero also covers saves made before tactical equipment was introduced.
export const helmets=[
 {name:['无头盔','No helmet'],price:0,ap:0,crit:0,vision:0},
 {name:['MICH 战术盔','MICH Tactical'],price:2200,ap:15,crit:10,vision:0},
 {name:['FAST 特战盔','FAST Special Ops'],price:6200,ap:30,crit:20,vision:10},
 {name:['Altyn 钛合金重盔','Altyn Titanium'],price:14500,ap:50,crit:35,vision:15},
 {name:['GPNVG 四目夜视盔','GPNVG Quad NVG'],price:29000,ap:70,crit:45,vision:30},
 {name:['零号全息战术盔','Zero Holographic'],price:54000,ap:95,crit:60,vision:40,ping:320}
]
export const rigs=[
 {name:['无胸挂','No rig'],price:0,reserve:0,reload:0,extra:0},
 {name:['轻型弹挂','Light Carrier'],price:2800,reserve:25,reload:8,extra:2},
 {name:['MOLLE 战术胸挂','MOLLE Tactical'],price:8400,reserve:50,reload:15,extra:4},
 {name:['重装弹药背心','Heavy Ammo Vest'],price:19500,reserve:75,reload:22,extra:6},
 {name:['零号全能特勤挂','Zero Special Ops'],price:38000,reserve:100,reload:28,extra:6,swap:10}
]
export const chips={
 none:{price:0,name:['无芯片','None'],desc:['卸下当前芯片','Remove active chip']},
 vampire:{price:22000,name:['嗜血纳米芯','Vampire'],desc:['击杀恢复 14 HP 和 15 AP','Kills restore 14 HP and 15 AP']},
 runner:{price:24000,name:['轻量化外骨骼','Runner'],desc:['移速 +15% · 闪避冷却 −35%','Speed +15% · Dash cooldown −35%']},
 greed:{price:28000,name:['财神探测芯','Greed'],desc:['鉴定速度 +40% · 战利品升阶率 +18%','Appraisal +40% · Loot tier boost +0.18']},
 overclock:{price:34000,name:['战术超频芯','Overclock'],desc:['Q 和 V 技能冷却 −28%','Q and V cooldowns −28%']},
 juggernaut:{price:36000,name:['泰坦反应芯','Juggernaut'],desc:['破甲释放 220px EMP · 60 伤害 · 眩晕和减伤 50% 持续 2.5s · 冷却 25s','On break, 220px EMP deals 60 damage. Stun and 50% shield for 2.5s. Cooldown 25s.']}
}
export const helmetAp=tier=>helmets[tier]?.ap??0
export const vitalityArmor=s=>15*(s.talents?.vitality??0)
export const maxArmor=(save,level=save.level)=>armor[level]+helmetAp(save.helmet)+vitalityArmor(save)
export const rigStats=s=>rigs[s.rig]??rigs[0]
export const stockCap=(s,id)=>stockLimits[id]+(id==='keycard'?0:rigStats(s).extra)
export const agilityCooldown=s=>Math.max(.55,1-.03*(s.talents?.agility??0))
export const skillCooldown=(s,seconds)=>seconds*(s.chip==='overclock'?.72:1)*agilityCooldown(s)
export const validChip=id=>typeof id==='string'&&id!=='none'&&Object.hasOwn(chips,id)
