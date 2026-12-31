import {modeOrder,modes} from '../core/modes.js'
import {crateTiers,openCrate} from '../core/crates.js'
import {rankInfo,talentBonuses,talentDefs,talentCost,upgradeTalent,combatPower,melees,meleeOrder,
 equipMelee,bestPrimary,forgeMastery,masteryLevel,masteryCost} from '../core/progression.js'
import {operators,opById} from '../core/operators.js'
import {cash,names,time,translate} from '../core/i18n.js'
import {stations,recipes,neededItems,canBuild,build,canCraft,craft,sellSafe,dismantleSurplus,buffs,partsValue} from '../core/hideout.js'
import {quests,questReady,claimQuest} from '../core/quests.js'
import {items,total,colors,stashCount} from '../core/items.js'
import {acts,maps,mapList,world} from '../core/maps.js'
import {packs,safes,packCost,safeCost} from '../core/inventory.js'
import {guns,tacticalGuns,armor,armorCost,mitigation,modPrices,bonuses,grades} from '../core/combat.js'
import {helmets,rigs,chips,maxArmor,stockCap,skillCooldown} from '../core/equipment.js'
import {stockLimits,accessible,dateKey,target,rewards,checkIn,claim} from '../core/save.js'
import {assetURL} from './assets.js'
import {icon,symbol,weapon,specs} from './icons.js'
import {chart,label,lime,red} from './chart.js'
export const $=id=>document.getElementById(id)
export const button=(act,text,cls='',disabled=false)=>`<button data-act="${act}" class="${cls}" ${disabled?'disabled':''}>${text}</button>`
export const needBadge=tr=>'<strong class="need">'+tr('★ 急需','★ NEED')+'</strong>'
export function itemTile(id,tr,needed,index){
 const item=items[id]
 return `<div class="tile" style="--t:${colors[item.tier]}">${icon(id)}${needed?.has(id)?needBadge(tr):index!=null&&item.tier<=3?button('scrap:'+index,tr('拆解','Scrap')+' +'+partsValue(id),'scrap'):''}<b>${tr(item.zh,item.en)}</b><small>${cash(item.value)}</small></div>`
}
let toastTimer
export function toast(msg){
 clearTimeout(toastTimer)
 const el=$('toast')
 if(!el)return
 el.classList.remove('jackpot','crimson');el.hidden=false;el.textContent=msg
 toastTimer=setTimeout(()=>el.hidden=true,2400)
}
const dims=(a,b)=>a+' × '+b
const tabs={guns:['枪械军火 (22)','Firearms (22)'],mods:['枪匠改装','Gunsmith'],gear:['护甲与头盔','Armor & helmets'],rigs:['胸挂与芯片','Rigs & chips'],supplies:['战术补给','Supplies']}
const filters={all:['全部','All'],pistol:['副武器','Sidearms'],smg:['冲锋','SMGs'],ar:['步枪','Rifles'],shotgun:['霰弹','Shotguns'],lmg:['机枪','LMGs'],dmr:['狙击','Snipers']}
const classes={pistol:'PISTOL',smg:'SMG',ar:'AR',shotgun:'SG',lmg:'LMG',dmr:'DMR'}
const supplies=[
 ['med','3',750,'医疗包','Medkit','+50 HP','+50 HP'],
 ['smoke','E',550,'烟雾弹','Smoke','烟幕掩护','Smoke cover'],
 ['frag','G',1800,'破片手雷','Frag','范围伤害','Blast damage'],
 ['stim','4',2400,'肾上腺素','Stim','移速 +20% · 8s','Speed +20% · 8s'],
 ['plate','5',3200,'陶瓷修甲板','Armor plate','修复 90 AP','Repair 90 AP'],
 ['keycard','F',12500,'金库红卡','Vault keycard','首次开柜额外获得芯片','Bonus chip on first safe search']
]
const modInfo={
 muzzle:['消音制退器','Muzzle brake & suppressor','thermal'],
 mag:['扩容快拔弹匣','Extended fast mag','ammo'],
 optic:['热成像瞄具','Tactical optics','scope'],
 ammo:['特种穿甲弹芯','AP ammo core','blueprint']
}
function bonusText(key,n,tr){
 const b=bonuses
 return {
  muzzle:tr('警戒半径','Alert radius')+' −'+b.noise[n]+'% · '+tr('后坐力','Recoil')+' −'+b.recoil[n]+'%',
  mag:tr('弹匣','Mag')+' +'+b.capacity[n]+'% · '+tr('换弹时间','Reload')+' −'+b.reload[n]+'%',
  optic:tr('变焦与射程','Zoom & range')+' +'+b.optic[n]+'% · '+tr('暴击','Crit')+' +'+b.crit[n]+'% ×1.5',
  ammo:tr(['标准弹','穿甲弹','钨芯穿甲','黑金特种'][n]+' ','')+grades[n]+' · '+tr('穿甲','PEN')+' +'+b.penetration[n]+'% · '+tr('伤害','DMG')+' +'+b.damage[n]+'%'
 }[key]
}
// The bench and quest modules use the original stock limits. Convert only
// their stock transactions to the available space in the equipped rig.
function workshop(s,id,commit=false){
 if(!Object.hasOwn(recipes,id))return false
 const extra=stockCap(s,id)-stockLimits[id]
 const order={...s,[id]:s[id]-extra}
 if(!commit)return canCraft(order,id)
 if(!craft(order,id))return false
 s.parts=order.parts
 s[id]=order[id]+extra
 return true
}
function collectQuest(s){
 const before={...s},reward=claimQuest(s)
 if(reward)for(const [id,count] of Object.entries(reward))
  if(Object.hasOwn(stockLimits,id))s[id]=Math.min(stockCap(s,id),before[id]+count)
 return reward
}
const power=(s,tr)=>tr('战力 CP ','CP ')+combatPower(s).toLocaleString('en-US')+' · Lv.'+rankInfo(s.xp).level
const saleValue=(s,ids)=>Math.round(total(ids)*talentBonuses(s).sellMul)
function sellUnneeded(s){
 const base=sellSafe(s),payout=Math.round(base*talentBonuses(s).sellMul)
 s.credits+=payout-base
 return payout
}
function reissue(s){
 const id=bestPrimary(s)
 if(!id)return false
 s.gun=id
 return true
}
export function debriefAction(g,key){
 const s=g.save
 if(key==='debrief-sell-safe')return sellUnneeded(s)
 if(key==='debrief-qclaim')return collectQuest(s)
 if(key==='debrief-reissue'&&!g.result.success)return reissue(s)
 if(key.startsWith('debrief-talent:'))return upgradeTalent(s,key.slice('debrief-talent:'.length))
 return false
}
function talents(s,tr,quick=false){
 const entries=Object.entries(talentDefs).map(([id,def])=>{
  const lv=s.talents[id],price=talentCost(id,lv),max=lv===15
  const disabled=max||price>s.credits
  const title=tr(...def.name)+'　Lv.'+lv+(max?'':'→'+(lv+1))
  const text=`<b>${title}</b><span>${tr(...def.perk)}</span><strong>${max?'MAX':cash(price)}</strong>`
  return {priority:max?2:disabled?1:0,html:button((quick?'debrief-':'')+'talent:'+id,text,'',disabled)}
 })
 if(quick)entries.sort((a,b)=>a.priority-b.priority).splice(4)
 return '<div class="talents">'+entries.map(e=>e.html).join('')+'</div>'
}
function blades(s,tr){
 const cards=meleeOrder.map(id=>{
  const w=melees[id],equipped=s.melee===id,owned=s.ownedMelees.includes(id)
  const action=equipped?tr('已装备','Equipped'):owned?tr('装备','Equip'):tr('购买 ','Buy ')+cash(w.price)
  return button('melee:'+id,icon('melee_'+id)+`<b>${tr(...w.name)}</b>
   <span>DMG ${w.damage} · PEN ${Math.round(w.pen*100)}%<br>${tr('范围','Range')} ${w.range} · ${tr('角度','Arc')} ${w.arc}°</span><small>${action}</small>`,
   equipped?'owned':'',equipped||!owned&&s.credits<w.price)
 })
 return `<h3>${tr('近战武装（永久保留 · X 键斩击）','Melee weapons · Permanent · X to slash')}</h3><div class="shop blades">${cards.join('')}</div>`
}
const canRecruit=s=>(!s.ap||!s.med)&&(s.credits<2500||s.gun==='m9')
const rangeButton=tr=>button('range','🎯 '+tr('实战靶场','Firing range'),'range-entry')
function stars(lv,empty=true){
 return `<span class="stars rank-${lv}">${'★'.repeat(lv)}${empty?'☆'.repeat(5-lv):''}</span>`
}
function gunSpecs(s,id,tr,lobby=false){
 const html=specs(id,tr,s.mods),lv=masteryLevel(s,id)
 if(lobby ? !lv : !s.ownedGuns.includes(id))return html
 return html.replace(guns[id].name,`<span>${guns[id].name}</span>${stars(lv,!lobby)}`)
}
function forgePanel(s,tr){
 const slots=[...new Set([s.gun,s.sidearm])].filter(id=>s.ownedGuns.includes(id))
 if(!slots.length)return ''
 const cards=slots.map(id=>{
  const lv=masteryLevel(s,id),price=masteryCost(id,lv)
  const mark=lv?'Mk.'+['','I','II','III','IV','V'][lv]:'STD'
  const action=lv===5?tr('已满级','Max mastery'):tr('★ 升星锻造','Forge ★')+' · '+cash(price)
  return button('forge:'+id,`<span>${guns[id].name}</span>${stars(lv)}<small>${mark}</small><b>${action}</b>`,'',lv===5||price>s.credits)
 })
 return `<section class="forge"><div>${tr('每星 +10% 伤害 · -4% 换弹','Per ★ +10% DMG · -4% reload')}<span class="power">${power(s,tr)}</span></div>${cards.join('')}</section>`
}
const crateArt={
 unownedGun:['gun_ak12','永久枪械','Firearm',3],
 talent:['item_blueprint','天赋 +1','Talent +1',3],
 parts:['item_bolt','精密零件','Precision parts',2],
 goldItem:['item_bar','黄金藏品','Gold relic',4],
 purpleBundle:['item_card','紫装补给','Vault bundle',3],
 crimsonRelic:['item_heart','赤红遗物','Crimson relic',5],
 epicWeapon:['melee_katana','传说武器','Epic weapon',5],
 talentSurge:['item_chip','天赋 +2','Talents +2',4],
 goldCache:['prop_safe','黄金宝库','Gold cache',4]
}
function crateSummary(p,tr){
 const rewards=[]
 if(p.weapon){
  const name=guns[p.weapon]?.name??tr(...melees[p.weapon].name)
  rewards.push(tr('获得 '+name+'（永久解锁）',name+' permanently unlocked'))
 }
 if(p.mastery)rewards.push(guns[p.mastery].name+tr(' 免费升星 +1',' +1 mastery star'))
 for(const id of new Set(p.talents)){
  const n=p.talents.filter(k=>k===id).length
  rewards.push(tr(...talentDefs[id].name)+tr(' 免费 +'+n+' 级',' +'+n+' free'))
 }
 if(p.keycard!==undefined)rewards.push(p.keycard?tr('金库红卡 +1','Vault keycard +1'):tr('红卡已满','Keycards full'))
 for(const id of p.items??[])rewards.push(tr(items[id].zh,items[id].en))
 if(p.parts!==undefined)rewards.push(p.parts?tr('精密零件','Precision parts')+' +'+p.parts:tr('零件已满','Parts full'))
 if(p.credits)rewards.push('+'+cash(p.credits))
 return rewards.join(' · ')+tr('！','!')
}
function crateModal(s,tr,roll,spinning){
 const won=roll&&!spinning
 const reel=roll?.reel??[...crateTiers.standard.prizes,...crateTiers.blackgold.prizes]
 const center=won?roll.winIndex:3
 const tiles=reel.map((p,i)=>{
  const [art,zh,en,rarity]=crateArt[p.id]
  let picture=art,label=tr(zh,en)
  if(p.weapon)picture=(guns[p.weapon]?'gun_':'melee_')+p.weapon
  else if(p.items?.length===1)picture='item_'+p.items[0]
  else if(p.mastery){picture='gun_'+p.mastery;label=tr('免费升星','Mastery +1')}
  else if(p.credits){picture='item_bolt';label=tr('补偿奖励','Rebate')}
  return `<div class="prize${won&&i===center?' winner':''}" style="--rarity:${colors[rarity]}"><img alt="" src="${assetURL(picture)}">${label}</div>`
 }).join('')
 const actions=Object.entries(crateTiers).map(([id,tier])=>
  button('spin:'+id,tr('抽取','Open ')+tr(...tier.name)+' · '+cash(tier.price),id,spinning||s.credits<tier.price)).join('')
 const message=spinning?tr('正在开箱…','Opening…'):won?crateSummary(roll.prize,tr):
  tr('黑金连续 4 次未中头奖，第 5 次必得赤红遗物或传说武器','After 4 misses, the next Black-Gold guarantees a crimson relic or epic weapon')
 return `<article class="modal crate${s.reduce?' reduced':''}${won&&roll.jackpot?' jackpot':''}" role="dialog" aria-modal="true" aria-labelledby="crate-title">
  <div class="cap" id="crate-title">${tr('军火盲盒','Supply crates')}<small>BLACK MARKET</small>${button('close','×')}</div>
  <div class="crate-balance"><b>${cash(s.credits)}</b><span>${tr('黑金保底进度','Black-Gold pity')}: ${s.cratePity} / 5</span></div>
  <div class="reel" aria-hidden="true"><div id="crate-track" style="--offset:${-center-.5}">${tiles}</div></div>
  <div class="crate-result" role="status">${won&&roll.jackpot?'JACKPOT · ':''}${message}</div>
  <div class="crate-actions">${actions}</div>
  <small>${tr('仅使用离线游戏币','Offline credits only')}</small>
 </article>`
}

export class Base{
 constructor(save,map=world(save.map)){this.s=save;this.tab='deploy';this.marketTab='guns';this.gunClass='all';this.map=map;this.actTab=map.act-1}
 header(tr){
  const s=this.s
  return `<header>
   <div class="brand">${icon('mark')}<div>ZERO<span>SECTOR</span><small>//　零号战区</small></div></div>
   <nav>${[['deploy','aim',tr('部署','Deploy')],['store','bag',tr('仓库与黑市','Stash & market')],['hideout','home',tr('藏身处','Hideout')],['ops','ops',tr('行动悬赏','Operations')]].map(([key,i,title])=>button(key,symbol(i)+title+(key==='ops'?(questReady(s)?'<i class="ready"></i>':s.days.length<7&&!s.days.includes(dateKey())?'<i></i>':''):''),key===this.tab?'on':'')).join('')}</nav>
   <div class="wallet"><span id="credits">${cash(s.credits)}</span><small>${tr('行动','RAIDS')}　${String(s.raids).padStart(2,'0')}</small></div>
   <div class="tools">${button('lang',tr('EN','中文'))}${button('mute',symbol(s.muted?'mute':'sound'))}${button('manual','?')}${button('settings',symbol('gear'))}</div>
  </header>`
 }
 deploy(tr){
  const s=this.s
  const mode=modes[s.mode]
  const selector=modeOrder.map(id=>{
   const {icon,zh,en,hint}=modes[id]
   const best=id==='blitz'?'W'+s.bestWave:id==='bossrush'?(s.bestBossRush?s.bestBossRush+'s':'—'):''
   return `<button class="${s.mode===id?'on':''}" data-act="mode:${id}" title="${tr(...hint)}">${icon}${tr(zh,en)}${best?'<small>'+best+'</small>':''}</button>`
  }).join('')
  const blade=melees[s.melee]
  const m=this.map,op=operators[s.op],best=s.gun==='m9'&&bestPrimary(s)
  const ability=(key,skill)=>`<div title="${tr(...skill.summary)}"><kbd>${key}</kbd><b>${tr(...skill.name)}</b>${skill.cd?`<time>${+skillCooldown(s,skill.cd).toFixed(2)}s</time>`:`<span>${tr(...skill.summary)}</span>`}</div>`
  const multiplier=v=>(Number.isInteger(v)?v.toFixed(1):v)+'×'
  const tabs=acts.map(([roman,zh,en,,fullZh,fullEn],i)=>{
   const cleared=s.cleared.filter(id=>maps[id].act===i+1).length
   return `<button data-act="act:${i}" aria-pressed="${i===this.actTab}" title="${tr(fullZh,fullEn)}"><b>${roman}</b> ${tr(zh,en)} <small>${cleared}/3</small></button>`
  }).join('')
  const sectors=mapList.slice(this.actTab*3,this.actTab*3+3).map(id=>{
   const sector=maps[id],done=s.cleared.includes(id),locked=!accessible(s,id)
   const status=done?tr('已撤离','Cleared'):locked?tr('未解锁','Locked'):tr('可部署','Available')
   return `<button data-act="map:${id}" aria-pressed="${id===m.id}" class="${done?'cleared':locked?'locked':'open'}">
    <b>S-${sector.code}</b><span>${tr(...sector.short)}</span><small>${multiplier(sector.lootMult)}</small>
    <em aria-label="${status}" title="${status}">${done?'✓':locked?'🔒':'●'}</em></button>`
  }).join('')
  const level=n=>n?'Lv.'+n:'—'
  const small=[
   ['armor',tr('护甲','Armor'),level(s.level)],['helmet',tr('头盔','Helmet'),level(s.helmet)],
   ['rig',tr('胸挂','Rig'),level(s.rig)],[s.chip==='none'?'chip':'chip_'+s.chip,tr('芯片','Chip'),tr(...chips[s.chip].name)],
   ['pack',tr('背包','Pack'),dims(...packs[s.pack])],['safe',tr('安全箱','Safe box'),dims(...safes[s.safe])],
   ['med',tr('医疗','Med'),'× '+s.med],['smoke',tr('烟雾','Smoke'),'× '+s.smoke]
  ]
  return `<div class="lobby">
   <div class="brief">
    <div class="mission"><div class="eyebrow"><i></i> ${m.eyebrow}</div><h1>${tr(m.zh,m.en)}</h1>
    <div class="facts"><span>${s.mode==='blitz'?'∞':time(m.duration)}</span><strong>${tr(...m.risk)}</strong> // ${tr('战利品','LOOT')} ${multiplier(m.lootMult)} // ${tr('头目','BOSS')} ${tr(...m.bossName)}
     <b>${tr('进度','Progress')} ${s.cleared.length} / 15</b></div>
    <div class="mode-bar">${selector}</div></div>
    <div class="survey"><canvas id="chart"></canvas></div>
    <div class="sector-dock"><div class="acts">${tabs}</div><div class="sectors">${sectors}</div></div>
    <div class="legend"><span>▲　${tr('空降区','Insertion')}</span><span>◇　${tr('撤离点','Extraction')}</span><span>◆　${tr('高危区','High risk')}</span><small> ├────┤ 50 M</small></div>
   </div>
   <aside>
    <div class="cap">${tr('选择干员','Operator')} <small>${op.code} / ${tr(op.en+' · '+op.role[0],op.role[1])}</small></div>
    <div class="choices">${operators.map(o=>button(o.index<2?'op'+o.index:'op:'+o.id,icon(o.id)+`<div>${o.code} · ${tr(o.zh,o.en)}</div>`,o===op?'selected':'')).join('')}</div>
    <div class="ability-kit">${ability(tr('被动','Passive'),op.passive)}${ability('Q',op.q)}${ability('V',op.v)}</div>
    <div class="cap"><span class="power">${power(s,tr)}</span> <small>${s.ap} / ${maxArmor(s)} AP</small></div>
    <div class="weapons">${[s.gun,s.sidearm].map((id,n)=>`<div><small>0${n+1}　${n?tr('副武器','Secondary'):tr('主武器','Primary')}</small>${weapon(id)}${gunSpecs(s,id,tr,true)}</div>`).join('')}</div>
    <button class="blade-slot" data-act="cycleMelee" style="--blade:${blade.color}">
     <img class="blade-icon" src="${assetURL('melee_'+s.melee)}" alt="" draggable="false">
     <span><small>X ${tr('近战武装','Melee')}</small><b>${tr(...blade.name)}</b></span>
     <small>DMG ${blade.damage} · PEN ${Math.round(blade.pen*100)}%</small>
     <strong>${tr('切换','Swap')} ↻</strong>
    </button>
    <div class="gear">${small.map(([i,k,v])=>{
     const warn=i==='med'&&!s.med
     const accent=warn?' style="color:#ffca68"':''
     if(i.startsWith('chip'))return `<button class="chip-slot" data-act="cycleChip" title="${tr(...chips[s.chip].desc)}">${icon(i)}<small>${k} ↻</small><b>${v}</b></button>`
     return `<div${warn?' style="border-color:#f6aa38;background:#49361e"':''}>${icon(i)}<small${accent}>${k}</small><b${accent}>${v}</b></div>`
    }).join('')}</div>
    <div class="last">${best?button('reissue-best',tr('一键免费重装 ','Free re-issue ')+guns[best].name):''}${canRecruit(s)?button('kit',tr('免费领取新兵补给','Free recruit kit')):best?'':s.last?tr('上次行动','Last raid')+'　'+(s.last.success?tr('撤离','Extracted'):'KIA')+'　× '+s.last.kills+'　'+cash(s.last.value):'<i></i>'+tr('战术链路已连接','Tactical link online')+'<small>SYS. ONLINE</small>'}${rangeButton(tr)}</div>
    ${button('start',`<span>${s.mode==='extract'?tr('开始部署','DEPLOY'):tr(mode.zh,mode.en)} <em>${tr('DEPLOY ','')}// ${m.code}</em></span><strong>❯❯</strong>`,'primary start')}
   </aside>
  </div>`
 }
 offers(tr){
  const s=this.s,permanent=tr('阵亡保留','Kept on KIA')
  const capacity=(id,title,sizes,prices)=>{
   const n=s[id],next=prices[n],size=dims(...sizes[n])
   return {tab:'gear',art:icon(id),title:`<b>${title}</b>${size}${next?' → '+dims(...sizes[n+1]):''}<em>${permanent}</em>`,
    price:next??0,done:!next,equip:()=>s[id]++}
  }
  const firearm=([id,w])=>{
    const slot=w.slot==='secondary'?'sidearm':'gun'
    return {tab:'guns',slot:w.slot,cls:w.cls,art:`<em>${classes[w.cls]}</em>`+weapon(id),
     title:gunSpecs(s,id,tr)+(w.silent?'<span>'+tr('消音 · 警戒 −60%','Suppressed · Alert −60%')+'</span>':
      w.pierceThrough?'<span>'+tr('贯穿 · 最多 3 人','Pierces up to 3 targets')+'</span>':''),
     price:s.ownedGuns.includes(id)?0:w.price,done:s[slot]===id,equip:()=>{
      if(!s.ownedGuns.includes(id))s.ownedGuns.push(id)
      s[slot]=id
     }}
  }
  // Preserve the original buy0…buy30 actions, including the workshop and supplies.
  return [
   ...Object.entries(guns).filter(([id])=>!Object.hasOwn(tacticalGuns,id)).map(firearm),
   ...Object.entries(modInfo).map(([key,[zh,en,pic]])=>{
    const n=s.mods[key]
    const preview=n<3?tr('下一级','Next')+'　'+bonusText(key,n+1,tr):tr('已满级','Fully upgraded')
    return {tab:'mods',art:icon(pic),title:`<b>${tr(zh,en)}</b><em>Lv.${n} / 3　·　${permanent}</em>
     <span>${bonusText(key,n,tr)}</span><strong>${preview}</strong>`,price:Math.round((modPrices[key][n]??0)*buffs(s).modDiscount),done:n===3,equip:()=>s.mods[key]++}
   }),
   ...armor.slice(1).map((ap,i)=>{
    const n=i+1
    return {tab:'gear',art:icon('armor'),title:`<b>Lv.${n}　·　${ap} AP</b>${tr('吸收','Absorb')} ${Math.round(mitigation[n]*100)}%`,
     price:armorCost[n],done:s.level===n&&s.ap===maxArmor(s),equip:()=>{s.level=n;s.ap=maxArmor(s)}}
   }),
   capacity('pack',tr('背包','Pack'),packs,packCost),capacity('safe',tr('安全箱','Safe box'),safes,safeCost),
   ...supplies.map(([id,k,price,zh,en,tip,hint])=>({tab:'supplies',art:icon(id==='keycard'?'card':id),
    title:`<b><kbd>${k}</kbd> ${tr(zh,en)} × ${s[id]} / ${stockCap(s,id)}</b><span>${tr(tip,hint)}</span>`,
    price,done:s[id]>=stockCap(s,id),equip:()=>s[id]++})),
   ...Object.entries(tacticalGuns).map(firearm),
   ...helmets.slice(1).map(({name,price,ap,crit,vision,ping},i)=>({
    tab:'gear',art:icon('helmet'),price,done:s.helmet===i+1&&s.ap===maxArmor(s),
    title:`<b>Lv.${i+1} · ${tr(...name)}</b><span>+${ap} AP · ${tr('暴击伤害','Crit taken')} −${crit}%${vision?' · '+tr('视野','Vision')+' +'+vision+'%':''}${ping?' · '+tr('隔墙标记','Radar')+' '+ping+'px':''}</span>`,
    equip:()=>{s.helmet=i+1;s.ap=maxArmor(s)}
   })),
   ...rigs.slice(1).map(({name,price,reserve,reload,extra,swap},i)=>({
    tab:'rigs',art:icon('rig'),price,done:s.rig===i+1,
    title:`<b>Lv.${i+1} · ${tr(...name)}</b><span>${tr('备弹','Reserve')} +${reserve}% · ${tr('换弹时间','Reload')} −${reload}% · ${tr('补给上限','Stock cap')} ${9+extra}${swap?' · '+tr('切枪','Swap')+' +10%':''}</span>`,
    blocked:Object.keys(stockLimits).some(id=>s[id]>stockCap({rig:i+1},id)),equip:()=>s.rig=i+1
   })),
   ...Object.entries(chips).map(([id,{name,price,desc}])=>{
    const owned=id==='none'||s.chips.includes(id)
    return {tab:'rigs',art:icon(id==='none'?'chip':'chip_'+id),price:owned?0:price,done:s.chip===id,
     title:`<b>${tr(...name)}</b><em>${permanent}</em><span>${tr(...desc)}</span>`,
     equip:()=>{if(!owned)s.chips.push(id);s.chip=id}}
   })
  ].map((offer,i)=>({...offer,i}))
 }
 store(tr){
  const s=this.s,tab=this.marketTab,need=neededItems(s)
  const tabsHTML=Object.entries(tabs).map(([id,title])=>button('mtab:'+id,tr(...title),id===tab?'on':'')).join('')
  const offers=this.offers(tr).filter(o=>o.tab===tab&&(tab!=='guns'||this.gunClass==='all'||o.cls===this.gunClass))
  const filterBar=tab==='guns'?'<div class="gun-filters">'+Object.entries(filters).map(([id,name])=>
   button('filter:'+id,tr(...name),this.gunClass===id?'on':'')).join('')+'</div>':''
  const card=({art,title,price,done,blocked,i})=>{
   const label=blocked?tr('携带量超限','Stock exceeds cap'):done?(tab==='guns'?tr('已装备','Equipped'):tr('已装备 / 满','Equipped / Max')):price?cash(price):tab==='guns'?tr('免费调取','Free re-issue'):tr('免费','Free')
   return button('buy'+i,art+title+'<small>'+label+'</small>',done?'owned':'',blocked||done||price>s.credits)
  }
  const group=(slot,label)=>{
   const list=offers.filter(o=>o.slot===slot).sort((a,b)=>Object.keys(classes).indexOf(a.cls)-Object.keys(classes).indexOf(b.cls))
   if(!list.length)return ''
   return `<h3>${label}　${list.length}</h3><section class="shop firearms">${list.map(card).join('')}</section>`
  }
  const body=tab==='guns'?forgePanel(s,tr)+group('secondary',tr('副武器','Sidearms'))+group('primary',tr('主武器','Primary')):
   `${tab==='rigs'?blades(s,tr):''}<section class="shop ${tab}">${offers.map(card).join('')}</section>`
  return `<div class="columns">
   <article><div class="cap">${tr('物资仓库','Stash')}　${s.stash.length}<small>01 / STASH</small></div>
   <div class="stash">${s.stash.length?s.stash.map((id,i)=>itemTile(id,tr,need,i)).join(''):`<p>${tr('撤离后，战利品将存放在这里。','Extract to fill your stash.')}</p>`}</div>
   <div class="stash-actions">${button('sell-safe',tr('安全出售（保留急需）','Sell unneeded'),'',!s.stash.some(id=>!need.has(id)))}
   ${button('dismantle',tr('拆解冗余 → 零件','Scrap surplus'),'',!s.stash.some(id=>!need.has(id)&&items[id].tier<=3&&partsValue(id)+s.parts<=99999))}</div>
   ${button('sell',tr('一键全部出售','Sell all loot')+'　'+cash(saleValue(s,s.stash)),'primary',!s.stash.length)}</article>
   <article class="market"><div class="cap">${tr('黑市','Black market')}${rangeButton(tr)}${button('crate-modal','🎁 '+tr('军火盲盒','Supply crates'),'crate-entry')}<small>02 / MARKET</small></div>
   <p>${tr('阵亡损失护具与补给 · 已购枪械可免费调取，近战、芯片和改装永久保留','KIA loses armor, rigs and supplies. Re-issue guns free. Keep melee, chips and mods.')}</p>
   <div class="mtabs">${tabsHTML}</div>${filterBar}<div class="stock">${body}</div></article>
   </div>`
 }
 hideout(tr){
  const s=this.s,b=buffs(s)
  const titles={bench:['枪匠工作台','Gunsmith Bench','blueprint'],medbay:['战地医疗站','Med Bay','medbox'],
   gym:['体能训练房','Tactical Gym','watch'],rig:['加密矿机阵列','Crypto Rig','chip']}
  function perk(key,n){
   const stats=buffs({hideout:{[key]:n}})
   switch(key){
    case 'bench':return tr('改装','Mods')+' −'+[0,10,18,25][n]+'% · '+tr(['合成未解锁','基础合成','可制修甲板','可制红卡'][n],['Locked','Basic crafts','Plates','Keycards'][n])
    case 'medbay':return 'HP '+stats.maxHp+' · '+tr('治疗耗时','Heal time')+' −'+10*n+'%'
    case 'gym':return tr('体力','STA')+' '+stats.maxStamina+' · '+tr('冲刺','Run')+' +'+n*5+'% · '+tr('搜箱','Scan')+' +'+n*15+'%'
    case 'rig':return '+'+cash(stats.passiveIncome)+tr(' / 每次行动',' / raid')
   }
  }
  const station=([key,levels])=>{
   const n=s.hideout[key],next=levels[n],[zh,en,img]=titles[key]
   const required=(name,have,need)=>`<div>${name}<b class="${have>=need?'ok':'bad'}">${have} / ${need}</b></div>`
   return `<article class="station"><div class="station-title">${icon(img)}<div>${tr(zh,en)}<small>Lv.${n} / 3</small></div></div>
    <div class="perks">${perk(key,n)}<strong>${next?'↗ '+perk(key,n+1):tr('已满级','Fully upgraded')}</strong></div>
    <div class="requires">${next?`<div class="${s.credits>=next[0]?'ok':'bad'}">${cash(s.credits)} / ${cash(next[0])}</div>`+
      Object.entries(next[1]).map(([id,count])=>required(tr(items[id].zh,items[id].en),stashCount(s,id),count)).join(''):''}</div>
    ${button('build:'+key,next?tr('升级','Upgrade')+' · '+cash(next[0]):'MAX','',!canBuild(s,key))}</article>`
  }
  const recipe=([id,{cost,level,count}])=>{
   const [,,,zh,en]=supplies.find(row=>row[0]===id)
   const lock=s.hideout.bench<level
   return button('craft:'+id,icon(id==='keycard'?'card':id)+`<b>${tr(zh,en)} ×${count}</b><small>${cost} ${tr('零件','parts')} · ${s[id]}/${stockCap(s,id)}</small>
    <em>${lock?'🔒 '+tr('工作台','Bench')+' Lv.'+level:s[id]+count>stockCap(s,id)?tr('容量不足','Stock full'):tr('合成','Craft')}</em>`,'',!workshop(s,id))
  }
  return `<section class="hideout"><div class="summary"><b>${tr('藏身处','Hideout')}</b>
    <span>${tr('最大生命','Max HP')} ${b.maxHp+talentBonuses(s).bonusHp}</span><span>${tr('体力','Stamina')} ${b.maxStamina}</span>
    <span>${tr('搜箱','Appraisal')} +${Math.round((b.appraiseMul*talentBonuses(s).appraiseMul-1)*100)}%</span><span>${tr('战后矿机','Per raid')} ${cash(b.passiveIncome)}</span>
    <strong>${tr('精密零件','Precision parts')} ×${s.parts}</strong>${rangeButton(tr)}</div>
    <div class="training"><div class="cap">${tr('永久战术强化','Permanent talents')} · <span class="power">${power(s,tr)}</span></div>
    ${talents(s,tr)}</div>
    <div class="stations">${Object.entries(stations).map(station).join('')}</div>
    <div class="cap">${tr('工作台合成','Workshop crafting')}<small>${tr('拆解仓库冗余物资获得零件 · 合成后直接携带','Scrap surplus in stash · Crafts go into carried stock')}</small></div>
    <div class="recipes">${Object.entries(recipes).map(recipe).join('')}</div></section>`
 }
 campaign(tr){
  const s=this.s,q=quests[s.quest]
  if(!q)return `<section class="campaign ok">✦ ${tr('主线任务全部完成','Campaign complete')} · 15 / 15</section>`
  const ready=questReady(s)
  const reward=([id,n])=>{
   if(id==='credits')return cash(n)
   if(id==='parts')return tr('零件','Parts')+' ×'+n
   const [,,,zh,en]=supplies.find(row=>row[0]===id)
   return tr(zh,en)+' ×'+n
  }
  return `<section class="campaign"><div class="cap">${tr('主线任务','Main quest')} · ${q.id} / 15　${tr(q.titleZh,q.titleEn)}
   <small>${tr(q.npcZh,q.npcEn)}</small></div>
   <div class="objective"><strong class="${ready?'ok':''}">${ready?tr('✓ 已完成','✓ Ready'):tr('进行中','Active')}</strong>　${tr(q.descZh,q.descEn)}</div>
   <div class="payout">${Object.entries(q.reward).map(row=>'<span>'+reward(row)+'</span>').join('')}
   ${button('qclaim',tr('交付 / 领取奖励','Deliver / Claim'),'',!ready)}</div></section>`
 }
 ops(tr){
  const s=this.s,day=dateKey(),tasks=[tr('单局撤离带出 ','Extract with ')+cash(target())+' +',tr('击败战区头目','Defeat a sector boss'),tr('拉闸后从 B 点撤离','Power up and extract at B')]
  return `<article class="daily">${this.campaign(tr)}<div class="cap">${tr('每日悬赏','Daily contracts')}<small>${day}　/　DAILY OPS</small></div>
   ${tasks.map((title,i)=>{
    const status=s.daily[day]?.[i]
    return `<div class="task">0${i+1}　${title}<span>${cash(rewards[i])}</span>${button('claim'+i,status===1?tr('领取','Claim'):status===2?tr('已领取','Claimed'):tr('进行中','Active'),'',status!==1)}</div>`
   }).join('')}
   <div class="cap">${tr('累计七日签到','7-day check-in')}<small>07 / REWARDS</small></div>
   <div class="days">${Array.from({length:7},(_,i)=>`<div class="${i<s.days.length?'selected':''}">DAY 0${i+1}<b>${i<s.days.length?'✓':cash(i===6?15000:1500+i*500)}</b></div>`).join('')}</div>
   ${button('daily',tr('今日签到','Check in'),'primary',s.days.length===7||s.days.includes(day))}</article>`
 }
 render(){
  const tr=translate(this.s.lang)
  document.documentElement.lang=this.s.lang
  $('base').hidden=false
  $('base').innerHTML=this.header(tr)+this[this.tab](tr)
  this.resize()
  if(this.modal)this.show(this.modal)
 }
 resize(){if($('chart'))chart($('chart'),this.map,this.s.lang)}
 spin(tier,sound){
  if(this.modal!=='crate-modal'||this.spinning)return false
  const roll=openCrate(this.s,tier)
  if(!roll.ok)return false
  this.crateRoll=roll
  this.spinning=!this.s.reduce
  this.render()
  const celebrate=()=>roll.jackpot?sound.gold():sound.powerUp()
  if(!this.spinning){celebrate();return true}
  const track=$('crate-track'),start=performance.now()
  let last=3
  const frame=now=>{
   if(this.crateRoll!==roll)return
   const t=Math.min(1,Math.max(0,(now-start)/1400))
   const position=roll.winIndex-(roll.winIndex-3)*(1-t)**2
   track.style.setProperty('--offset',-position-.5)
   if(Math.round(position)>last){
    last=Math.round(position)
    sound.tick(last/roll.winIndex)
   }
   if(t<1)return requestAnimationFrame(frame)
   this.spinning=false
   this.show('crate-modal')
   celebrate()
  }
  requestAnimationFrame(frame)
  return true
 }
 show(key){
  if(this.modal==='crate-modal'&&key!=='crate-modal'){
   this.crateRoll=null
   this.spinning=false
   $('base').inert=false
  }
  this.modal=key
  const tr=translate(this.s.lang),s=this.s
  $('overlay').hidden=!key
  if(!key){$('overlay').replaceChildren();return}
  if(key==='crate-modal'){
   $('base').inert=true
   $('overlay').innerHTML=crateModal(s,tr,this.crateRoll,this.spinning)
   $('overlay').querySelector?.('[data-act="close"]')?.focus()
   return
  }
  const manual=key==='manual'
  const rows=[
   ['WASD · Shift · Space',tr('移动 · 冲刺 · 翻滚闪避','Move · Sprint · Dodge')],
   [tr('左键 · R · 1 / 2','LMB · R · 1 / 2'),tr('开火 · 换弹 · 切换武器','Fire · Reload · Switch gun')],
   [tr('按住右键','Hold RMB'),tr('精确瞄准 · 放大视野并降低震屏','Aim · Zoom in and reduce camera kick')],
   ['Q · V',tr('干员战术技能与终极大招','Operator tactical and ultimate')],
   ['3 · E',tr('治疗 · 投掷烟雾弹','Heal · Smoke')],
   ['G · 4 · 5',tr('破片手雷 · 肾上腺素 · 修复护甲','Frag grenade · Stim · Repair armor')],
   ['X',tr('静音近战斩击 · 背刺双倍伤害','Silent melee slash · Double damage from behind')],
   ['C',tr('收枪疾跑 +18% · 开火、瞄准、换弹或切枪自动拔枪','Holster +18% speed. Fire, aim, reload or switch to draw.')],
   ['3',tr('开始治疗立即止血','Start healing to stop bleeding immediately')],
   [tr('电磁风暴','EMP storm'),tr('S-04 起，115 秒预警，进入室内或按 4 免疫','From S-04, take shelter indoors or use 4 after the 115s warning.')],
   [tr('★ 空投箱','★ Airdrop'),tr('75 秒落地，M 查看位置，当心附近敌人','Lands at 75s. Check M and watch for patrols.')],
   [tr('☠ 遗体找回','☠ Corpse recovery'),tr('重返阵亡战区按 F 取回装备，仅一次机会','Return to the same sector and press F. One chance.')],
   ['F · Tab · M',tr('交互 · 背包 · 战术地图','Interact · Pack · Map')],
   ['R · X',tr('旋转 · 丢弃，右键或双击快速转移','Rotate · Drop. Right/double click to transfer')],
   [tr('安全箱','Safe box'),tr('放入其中的物资在阵亡后保留','Keeps items even on death')],
   ['A   /   B   /   C',tr('常规 6s · 闪电处拉闸 4s · 丢包 3s','Hold 6s · ϟ lever 4s · Drop pack 3s')]
  ]
  $('overlay').innerHTML=`<article class="modal"><div class="cap">${manual?tr('战术手册','Tactical manual'):tr('系统设置','Settings')}${button('close','×')}</div>${manual?rows.map(([a,b])=>`<label><b>${a}</b>${b}</label>`).join('')+button('replay',tr('重新部署并重玩引导','Deploy with tutorial'),'primary'):
   `<label>语言 / Language ${button('lang','中文 / EN')}</label>
   <label>${tr('音乐','Music')}<input data-pref="music" type="range" min="0" max="1" step=".01" value="${s.music}"></label>
   <label>${tr('音效','Effects')}<input data-pref="sfx" type="range" min="0" max="1" step=".01" value="${s.sfx}"></label>
   <label>触屏虚拟操控 / Touch dual-stick<select data-pref="touchControls">
    ${[['auto','自动检测 / Auto'],['on','始终开启 / Always on'],['off','关闭 / Off']].map(([id,title])=>`<option value="${id}" ${s.touchControls===id?'selected':''}>${title}</option>`).join('')}
   </select></label>
   <label>${tr('减少闪光和震屏','Reduce flash and shake')}<input type="checkbox" data-pref="reduce" ${s.reduce?'checked':''}></label>
   <label>${tr('自由选图模式（解锁全部 15 张战区）','Free-select all 15 sectors')}<input type="checkbox" data-pref="freeSelect" ${s.freeSelect?'checked':''}></label>
   <a href="https://bigpump.cc/privacy/" rel="noopener" target="_blank">${tr('隐私政策','Privacy policy')} ↗</a>`}</article>`
 }
 act(key){
  const s=this.s,tr=translate(s.lang)
  let payout=0
  if(['deploy','store','hideout','ops'].includes(key))this.tab=key
  else if(['settings','manual','crate-modal','close'].includes(key))return this.show(key==='close'?null:key)
  else if(key.startsWith('forge:')&&this.marketTab==='guns'){
   const id=key.slice(6)
   if(![s.gun,s.sidearm].includes(id)||!forgeMastery(s,id))return
  }
  else if(/^act:[0-4]$/.test(key))this.actTab=Number(key.at(-1))
  else if(key.startsWith('mode:')&&modeOrder.includes(key.slice(5)))s.mode=key.slice(5)
  else if(key.startsWith('map:')&&mapList.includes(key.slice(4))){
   const id=key.slice(4)
   if(!accessible(s,id)){
    const prev='S-'+maps[mapList[maps[id].stage-2]].code
    return toast(tr('需先成功撤离 '+prev+' 解锁，或在设置开启自由选图','Extract from '+prev+' to unlock, or enable Free Select in Settings'))
   }
   s.map=id
   this.map=world(id)
   this.actTab=this.map.act-1
  }
  else if(key==='reissue-best'&&s.gun==='m9')reissue(s)
  else if(key.startsWith('talent:'))upgradeTalent(s,key.slice(7))
  else if(key.startsWith('melee:')&&this.marketTab==='rigs')equipMelee(s,key.slice(6))
  else if(key==='kit'&&canRecruit(s)){s.ap=Math.max(50,s.ap);s.level=Math.max(1,s.level);s.med=Math.max(2,s.med)}
  else if(key==='lang')s.lang=s.lang==='en'?'zh-Hans':'en'
  else if(key==='mute')s.muted=!s.muted
  else if(key==='cycleMelee'){
   const owned=s.ownedMelees
   if(owned.length>1)equipMelee(s,owned[(owned.indexOf(s.melee)+1)%owned.length])
   else{this.tab='store';this.marketTab='rigs'}
  }
  else if(key==='cycleChip'){
   if(s.chips.length)s.chip=s.chips[s.chips.indexOf(s.chip)+1]??'none'
   else{this.tab='store';this.marketTab='rigs'}
  }
  else if(key.startsWith('filter:')&&Object.hasOwn(filters,key.slice(7)))this.gunClass=key.slice(7)
  else if(key.startsWith('mtab:')&&Object.hasOwn(tabs,key.slice(5)))this.marketTab=key.slice(5)
  else if(key.startsWith('op:')&&opById.has(key.slice(3)))s.op=opById.get(key.slice(3)).index
  else if(key==='qclaim')payout=collectQuest(s)?.credits??0
  else if(key.startsWith('build:'))build(s,key.slice(6))
  else if(key.startsWith('craft:'))workshop(s,key.slice(6),true)
  else if(key==='sell-safe')payout=sellUnneeded(s)
  else if(key==='dismantle'||/^scrap:\d+$/.test(key)){
   const parts=dismantleSurplus(s,key==='dismantle'?null:Number(key.slice(6)))
   if(parts)toast(tr('精密零件','Precision parts')+' +'+parts)
  }
  else if(/^op[01]$/.test(key))s.op=Number(key.at(-1))
  else if(key==='daily')payout=checkIn(s)
  else if(key.startsWith('claim'))payout=claim(s,Number(key.at(-1)))
  else if(key==='sell'){payout=saleValue(s,s.stash);s.stash=[];s.credits+=payout}
  else if(/^buy\d+$/.test(key)){
   const offer=this.offers(tr)[Number(key.slice(3))]
   if(!offer||offer.tab!==this.marketTab||offer.done||offer.blocked||s.credits<offer.price)return
   s.credits-=offer.price;offer.equip()
  }
  const scroll=(key.startsWith('buy')||key.startsWith('melee:'))&&globalThis.document?.querySelector?.('.stock')?.scrollTop
  this.render()
  if(scroll)document.querySelector('.stock').scrollTop=scroll
  if(payout){
   toast('+'+cash(payout))
   const start=performance.now(),el=$('credits')
   function roll(t){
    if(!el.isConnected)return
    const f=Math.min(1,(t-start)/550)
    el.textContent=cash(s.credits-payout*(1-f)**3)
    if(f<1)requestAnimationFrame(roll)
   }
   requestAnimationFrame(roll)
  }
 }
}
const sectorTitle=(g,tr)=>'ZEROSECTOR // '+g.map.code+' · '+tr(g.map.zh,g.map.en)
export function report(g,powerGain=0){
 const s=g.save,r=g.result,tr=translate(s.lang),next=maps[r.nextSector],stage=r.success&&maps[r.nextStage]
 const best=!r.success&&bestPrimary(s),need=neededItems(s),sale=saleValue(s,s.stash.filter(id=>!need.has(id)))
 const rank=rankInfo(s.xp)
 const actions=button('export',tr('导出战报 PNG','Export PNG'))+(stage?
  button('replay-stage',tr('重刷 S-','Replay S-')+g.map.code)+
  button('back',tr('回大厅整备（已切 S-'+stage.code+'）','Base (S-'+stage.code+')'))+
  button('deploy-next',tr('直奔下一关 · S-'+stage.code+' '+stage.zh,'Next stage · S-'+stage.code+' '+stage.en)+' ❯❯','primary'):
  button('back',tr('返回大厅','Return to base'))+button('start',tr('再次部署','Deploy again'),'primary'))
 $('base').hidden=false
 $('base').innerHTML=`<article class="report"><div class="eyebrow">${sectorTitle(g,tr)}　　${dateKey()}</div>
 <div class="results"><h1 class="${r.success?'ok':'bad'}">${r.success?tr('撤离成功　/　EXTRACTION SUCCESS','EXTRACTION SUCCESS'):tr('行动阵亡　/　KIA','KIA')}</h1>
 <span>${r.success?tr('撤离点','Extract')+' '+r.exit:tr('安全箱物资已保全','Safe box secured')}　　${tr('击杀','Kills')}　${r.kills}　　${time(r.seconds)}</span></div>
 ${next?`<div class="unlock">${tr('新战区已解锁','Sector unlocked')} · S-${next.code} ${tr(next.zh,next.en)}${button('next',tr('下一战区','Next sector')+' ›')}</div>`:''}
 ${!r.success&&g.mode!=='knife'&&g.save.corpse?`<div class="recovery">☠ ${tr('遗体包已留在 S-'+g.map.code+'，下局重返该战区可夺回（仅 1 次机会）','Remains in S-'+g.map.code+' · Return to recover gear (one chance)')}</div>`:''}
 <div class="earnings"><span>${tr('战利品估值','Loot value')} ${cash(total(r.secured))}</span>
 <span>${g.mode==='knife'&&r.success?tr('跑刀暴富红利 +60%','Knife bonus +60%'):g.mode==='blitz'&&r.success?tr('撤离锁利','Cash out')+' ×'+g.waveMult.toFixed(2):tr('击杀赏金','Kill bounty')} +${cash(r.bounty)}</span><span>${tr('矿机产币','Rig mined')} +${cash(r.income)}</span>
 <strong>XP +${r.xpGain}　${rank.needed?rank.into+' / '+rank.needed:'MAX'}</strong></div>
 <div class="rank-track"><div style="width:${rank.progress*100}%"></div></div>
 ${r.levelAfter>r.levelBefore?`<strong class="promotion">★ ${tr('指挥官升级','Commander promoted')} Lv.${r.levelBefore} → Lv.${r.levelAfter}!</strong>`:''}
 <div class="stash">${r.secured.map(id=>itemTile(id,tr)).join('')||'<p>—</p>'}</div>
 <section class="deck">
  <div class="cap">${tr('战后即时强化台','Post-Raid Upgrade Deck')}<span class="power">${power(s,tr)}${powerGain>0?`<b class="cp-gain"> +${powerGain}</b>`:''}</span><strong>${cash(s.credits)}</strong></div>
  <div class="deck-actions">
   ${button('debrief-sell-safe',tr('一键出售非急需战利品','Sell unneeded loot')+' (+'+cash(sale)+')','',!sale)}
   ${questReady(s)?button('debrief-qclaim',tr('✦ 主线任务可领奖 · 领取主线赏金','✦ Main quest ready · Claim bounty')):''}
   ${best?button('debrief-reissue',tr('免费重装 ','Free re-issue ')+guns[best].name):''}
  </div>
  ${talents(s,tr,true)}
 </section>
 <footer>${actions}</footer></article>`
}
export function download(g){
 const tr=translate(g.save.lang),r=g.result,canvas=document.createElement('canvas')
 canvas.width=1080;canvas.height=1350
 const c=canvas.getContext('2d'),col=r.success?lime:red
 c.fillStyle='#101d20';c.fillRect(0,0,1080,1350)
 for(let x=0;x<1080;x+=60)for(let y=0;y<1350;y+=60){c.strokeStyle='#293738';c.strokeRect(x,y,60,60)}
 const print=(s,y,n=32,color='#ecf4ef',x=74)=>label(c,s,x,y,n,color,'left')
 print(sectorTitle(g,tr)+'     '+dateKey(),93,30,col)
 print(r.success?tr('撤离成功','EXTRACTED'):tr('行动阵亡','KIA'),240,104,col)
 print((r.exit&&r.success?'EXTRACT '+r.exit:'SAFE BOX')+'      '+time(r.seconds)+'      '+r.kills+' KILLS',356)
 print(cash(total(r.secured)),478,74)
 const ids=[...new Set(r.secured)]
 ids.forEach((id,i)=>{
  const item=items[id]
  print(tr(item.zh,item.en)+'   ×'+r.secured.filter(k=>k===id).length,620+i%10*60,29,colors[item.tier],74+Math.floor(i/10)*470)
 })
 print(g.map.code+'    /    TACTICAL EXTRACTION                                     END OF REPORT',1276,22,col)
 const a=document.createElement('a');a.download='ZeroSector-'+g.map.code+'-'+dateKey()+'.png';a.href=canvas.toDataURL('image/png');a.click()
}
