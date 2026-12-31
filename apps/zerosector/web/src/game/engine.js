import {fieldOffers,fieldGuns,modes} from '../core/modes.js'
import {augments,rollDraft} from '../core/augments.js'
import {names} from '../core/i18n.js'
import {rangeWorld,rangeDummies,rangeStats,recordHit,updateDps} from '../core/range.js'
import {talentBonuses,melees,rankInfo,combatPower,masteredGun} from '../core/progression.js'
import {bossArchetypes,crimsonRelics} from '../core/bosses.js'
import {world,slide,blocked,mapList,maps} from '../core/map.js'
import {grid,packs,safes,container,auto,secure} from '../core/inventory.js'
import {appraiseTime,items} from '../core/items.js'
import {guns,tacticalGuns,armor,dist,angle,damage,blast,detonate,mount} from '../core/combat.js'
import {stockCap,helmets,rigStats,maxArmor,skillCooldown} from '../core/equipment.js'
import {advance,pull,newExit} from '../core/extraction.js'
import {buffs} from '../core/hideout.js'
import {questReady} from '../core/quests.js'
import {settle,clearSector,openPoint} from '../core/save.js'
import {squad,alert,think,spawnPoints,deploymentCells} from './ai.js'
import {operators} from '../core/operators.js'
import {travel} from './ballistics.js'
import {ray,clear} from './vision.js'
const inside=(b,p)=>p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+b.h
const choose=list=>list[Math.floor(Math.random()*list.length)]
const knifeKit={gun:'m9',sidearm:'m9',level:1,ap:50,helmet:0,rig:0,med:3,smoke:2,frag:1,stim:0,plate:0}
const random=()=>Math.random()*2-1
function weaponStats(id,save){
 const w=masteredGun(save,id),tb=talentBonuses(save)
 if(tb.dmgMul===1&&tb.rateMul===1&&!tb.critBonus)return w
 return {...w,damage:w.damage*tb.dmgMul,rate:w.rate*tb.rateMul,reload:w.reload*tb.reloadMul,
  critBonus:tb.critBonus,critMultAdd:tb.critMultAdd}
}
const load=(id,save)=>{
 const stats=weaponStats(id,save)
 return {ammo:stats.mag,reserve:Math.round(stats.mag*5*(1+rigStats(save).reserve/100)),stats}
}
const direction=a=>({x:Math.cos(a),y:Math.sin(a)})
const treatments={
 medbox:{duration:1.8,amount:100,zh:items.medbox.zh,en:items.medbox.en},
 med:{duration:1.5,amount:50,zh:'医疗包',en:'Medkit'},
 shot:{duration:1.15,amount:55,zh:items.shot.zh,en:items.shot.en},
 aid:{duration:1.35,amount:30,zh:items.aid.zh,en:items.aid.en}
}
export class Raid{
 constructor(save,sound,{range=false}={}){
  this.isRange=range
  this.mode=range?'range':save.mode??'extract'
  this.arena=this.mode==='blitz'||this.mode==='bossrush'
  this.wave=this.rushRound=this.breather=0
  this.waveMult=1
  this.augments={};this.draft=null;this.berserk=this.missileShots=0
  this.projectiles=[];this.groundWeapons=[]
  this.terminal=this.hvt=this.fieldShop=this.cashOut=null
  this.fieldShopOpen=false
  if(this.mode==='knife'){
   // Keep the persistent profile safe even if the page reloads mid-raid.
   this.fieldGun=knifeKit.gun
   this.profile=save
   this.protectedGear=Object.fromEntries(Object.keys(knifeKit).map(k=>[k,save[k]]))
   save={...save,...knifeKit,mods:{muzzle:0,mag:0,optic:0,ammo:0}}
  }
  if(range){
   save=structuredClone(save)
   this.rangeStats=rangeStats()
  }
  this.operator=operators[save.op]
  this.tb=talentBonuses(save)
  this.power=combatPower(save)
  this.applyBonuses(save)
  this.orbs=[];this.damageDirs=[];this.killBanner=null
  this.streakCount=this.streakTimer=this.bountyEarned=this.xpEarned=this.meleeCool=this.empSlow=0
  this.bossArchetype=bossArchetypes[save.map]
  this.shield=this.empCooldown=0
  this.fireZones=[];this.beacons=[];this.strikes=[]
  this.cloak=this.overdrive=this.overheal=this.bulletTime=this.ultCool=this.brace=this.rush=0
  this.meleeSwing=0
  this.meleeSwingMax=.28
  this.holstered=false
  this.bleed=0
  this.stormState='clear'
  this.sheltered=false
  this.airdrop=null
  this.corpse=null
  this.save=save
  this.sound=sound
  this.map=range?rangeWorld():world(save.map,{lootBonus:save.chip==='greed'?.18:0})
  if(this.mode==='blitz')this.map.duration=Infinity
  if(!range&&!this.profile&&save.corpse?.map===this.map.id){
   const {gun,sidearm,level,ap,items,x,y}=save.corpse
   // Twelve 2x2 items must fit even when the current backpack is smaller.
   const g=grid(8,6)
   g.list=items.map((id,i)=>({id,known:true,x:i%4*2,y:Math.floor(i/4)*2}))
   this.corpse={type:'corpse',...openPoint(this.map,x,y),g,opened:false,corpseGear:{gun,sidearm,level,ap}}
   this.map.boxes.push(this.corpse)
  }
  this.enemies=range?rangeDummies():this.arena?[]:squad(this.map)
  this.p={...this.map.spawn,a:0,hp:this.buffs.maxHp,level:save.level,armor:save.ap,team:0}
  this.gun=save.gun
  this.weapons={[save.gun]:load(save.gun,save),[save.sidearm]:load(save.sidearm,save)}
  if(this.profile){
   this.mag.ammo=this.mag.reserve=this.raidFragBonus=0
   this.holstered=true
  }
  this.stimTime=0
  this.pack=grid(...packs[save.pack])
  this.safe=grid(...safes[save.safe])
  this.ex=newExit()
  this.keys=new Set()
  this.frame=0
  this.combatUntil=0
  this.bullets=[];this.mx=this.my=this.stride=this.ads=0;this.fx=[];this.marks=[];this.smoke=[]
  for(const k of ['clock','shake','freeze','slow','cool','skill','buff','dash','roll','heal','reload','recoil','hit','kills','hurt','noticeTime','beat','siren','gold','step'])this[k]=0
  this.stamina=this.buffs.maxStamina
  this.guide=this.mode==='extract'&&save.tutorial?1:0
  if(!range){
   this.placeStations()
   if(this.arena)this.spawnRound()
   if(this.profile)this.notice(...modes.knife.hint)
  }
  this.aimDistance=230
  this.nearby()
 }
 placeStations(){
  const m=this.map,occupied=[...m.boxes,m.spawn,m.lever,...m.exits]
  const station=(p,type)=>{
   let nearest,distance=Infinity
   for(const cell of deploymentCells(m)){
    const d=dist(p,cell)
    if(d>=distance||blocked(m,cell.x,cell.y,24)||occupied.some(o=>dist(o,cell)<=100))continue
    distance=d;nearest=cell
   }
   const pos=openPoint(m,nearest.x,nearest.y)
   occupied.push(pos)
   return {...pos,type}
  }
  if(!this.arena)this.terminal={...station(m.squad.find(u=>u.type==='boss'),'hack'),progress:0,started:false,done:false}
  this.fieldShop=station({x:1280,y:960},'shop')
 }
 spawnRound(){
  const blitz=this.mode==='blitz',m=this.map
  let types,stats=m.bossStats,scale=1
  this.breather=0
  if(blitz){
   this.wave++
   types=Array.from({length:4+Math.min(8,this.wave)},(_,i)=>i<Math.floor(this.wave/2)?'elite':'guard')
   if(this.wave%3===0)types.push('boss')
   scale=1+(this.wave-1)*.12
  }else{
   const n=++this.rushRound,escort=n===1?'guard':'elite'
   types=['boss',escort,escort]
   if(n===2){
    this.bossArchetype=choose(['marksman','juggernaut','tech','pyro'].filter(id=>id!==this.bossArchetype))
    this.map.bossName=['超载 · '+m.bossName[0],'Overcharged '+m.bossName[1]]
    scale=1.25
   }else if(n===3){
    this.bossArchetype='apex'
    m.bossName=['零号主宰','ZERO PRIME']
    stats=maps.vault.bossStats
   }
  }
  const points=spawnPoints(m,this.p,types.length,380)
  this.enemies=squad({...m,bossStats:stats,squad:types.map((type,i)=>({...points[i],type}))})
  for(const u of this.enemies){
   u.focus=5;u.heard={x:this.p.x,y:this.p.y}
   if(!blitz&&u.type!=='boss')continue
   u.hp=u.max=Math.round(u.max*scale)
   u.armor=u.maxArmor=Math.round(u.maxArmor*scale)
  }
 }
 resupply(fraction,refillMags=false){
  const p=this.p
  p.hp=Math.min(this.buffs.maxHp,p.hp+Math.round(this.buffs.maxHp*fraction+1e-9))
  p.armor=Math.min(this.maxArmor,p.armor+Math.round(this.maxArmor*fraction+1e-9))
  for(const mag of Object.values(this.weapons)){
   mag.reserve=Math.round(mag.stats.mag*5*(1+rigStats(this.save).reserve/100))
   if(refillMags)mag.ammo=mag.stats.mag
  }
  if(refillMags)this.reload=this.pump=0
  this.effect('healBurst',p,.55)
 }
 clearRound(boss){
  if(this.breather||this.result||!this.p.hp)return
  if(this.mode==='blitz'){
   this.waveMult=+(1+this.wave*.3).toFixed(2)
   this.save.bestWave=Math.max(this.save.bestWave,this.wave)
   this.cashOut??={...this.map.spawn,id:'₡',type:'cash',hold:3}
   const n='WAVE '+this.wave,m=' ×'+this.waveMult.toFixed(2)
   this.notice(n+' 清除 · 收益倍率'+m,n+' CLEAR · PAYOUT'+m)
   this.resupply(.25)
   this.breather=2.8
  }else{
   if(this.rushRound===3)return this.finish(true)
   for(const u of this.enemies)u.hp=0
   this.shower(boss,Math.round(3500*this.map.lootMult))
   this.resupply(.35,true)
   this.breather=2.2
   this.notice('第 '+this.rushRound+' 轮击破 · 补给完成','ROUND '+this.rushRound+' CLEAR · Resupplied')
  }
  this.openDraft()
 }
 openDraft(){
  if(this.isRange||this.result)return false
  const cards=rollDraft(this.augments)
  this.draft=cards.length?cards:null
  return !!this.draft
 }
 pickAugment(index){
  const id=this.draft?.[index]
  if(!Number.isInteger(index)||!id||this.result)return
  const lv=this.augments[id]=Math.min(3,(this.augments[id]||0)+1)
  this.draft=null
  const {icon,zh,en}=augments[id]
  this.notice(icon+' 强化 · '+zh+' Lv.'+lv,icon+' '+en+' Lv.'+lv)
  this.sound.powerUp?.()
 }
 buyField(id){
  if(this.result||this.isRange||!this.fieldShopOpen||!Object.hasOwn(fieldOffers,id))return false
  const {price}=fieldOffers[id]
  if(this.bountyEarned<price)return this.reject('局内赏金不足','Insufficient raid bounty')
  if(id==='draft'&&!this.openDraft())return this.reject('强化已满','Augments maxed')
  this.bountyEarned-=price
  this.fieldShopOpen=false
  if(id==='heal'){
   this.cancelHeal();this.bleed=0;this.resupply(1)
  }else if(id==='airstrike'){
   const point=this.targetPoint(Infinity)
   for(const [n,i] of [0,-1,1].entries())this.scheduleStrike({x:point.x+i*85,y:point.y},.45+n*.18)
  }
  this.sound.powerUp?.()
  return true
 }
 dropWeapon(p){
  const id=choose(fieldGuns)
  this.groundWeapons.push({type:'firearm',id,x:p.x,y:p.y})
 }
 equipField(drop){
  this.groundWeapons.splice(this.groundWeapons.indexOf(drop),1)
  this.gun=this.fieldGun=this.save.gun=drop.id
  this.save.mods={muzzle:2,mag:2,optic:2,ammo:2}
  this.weapons[this.gun]=load(this.gun,this.save)
  this.power=combatPower(this.save)
  this.reload=this.pump=this.coolShot=this.recoil=0
  this.holstered=false;this.cancelHeal()
  this.sound.play('clipload2')
  this.notice('拾取 '+this.stats.name+' Mk.II','Equipped '+this.stats.name+' Mk.II')
  this.nearby()
 }
 startHack(){
  const m=this.map,t=this.terminal
  t.started=true;this.sound.alarm()
  const points=spawnPoints(m,t,3,285)
  for(const u of squad({...m,squad:points.map(p=>({...p,type:'guard'}))})){
   this.enemies.push({...u,index:this.enemies.length,reinforce:true,focus:10,heard:t})
  }
  this.notice('警报 · 破解中 10s','Alarm · Hacking 10s')
  this.nearby()
 }
 updateEvents(dt){
  const m=this.map,t=this.terminal
  if(t.started&&!t.done){
   t.progress+=dt
   if(t.progress>=10-1e-9){
    t.progress=10;t.done=true
    this.effect('jackpot',t,.8)
    this.shower(t,Math.round(20000*m.lootMult))
    const pos=openPoint(m,t.x+48,t.y,(x,y)=>!blocked(m,x,y)&&dist(t,{x,y})>=34&&clear(this,t,{x,y},false))
    m.boxes.push(container('safe',pos.x,pos.y,m.tierBoost))
    this.notice('破解完成 · 加密保险柜已解锁','Hack complete · Safe delivered')
    this.sound.gold()
   }
  }
  if(!this.hvt&&this.clock>=42-1e-9){
   const [pos]=spawnPoints(m,m.exits[0],1,1250,p=>dist(p,m.spawn)>=520)
   const [u]=squad({...m,squad:[{...pos,type:'elite'}]})
   u.hp=u.max=180+m.stage*18;u.armor=u.maxArmor=120+m.stage*12
   u.hvt=true;u.index=this.enemies.length
   this.hvt=u;this.enemies.push(u)
   this.notice('👑 黄金运输官现身！在他逃离前截杀夺宝','👑 Golden courier spotted! Intercept before exit A')
  }
 }
 applyBonuses(save){
  this.buffs=buffs(save)
  this.buffs.maxHp+=this.tb.bonusHp
  this.buffs.appraiseMul*=this.tb.appraiseMul
  if(save.chip==='greed')this.buffs.appraiseMul*=1.4
  if(save.op===2)this.buffs.appraiseMul*=1.25
  if(save.op===4)this.buffs.healMul*=.65
  this.raidFragBonus=save.op===3?1:0
 }
 switchRangeGun(id){
  if(!this.isRange||!Object.hasOwn(guns,id))return
  const slot=guns[id].slot==='primary'?'gun':'sidearm'
  this.gun=this.save[slot]=id
  this.weapons[id]=load(id,this.save)
  this.reload=this.pump=this.coolShot=this.recoil=0
  this.holstered=false
  this.cancelHeal()
 }
 switchRangeMelee(id){
  if(!this.isRange||!Object.hasOwn(melees,id))return
  this.save.melee=id
  this.meleeCool=0
 }
 switchRangeOp(index){
  if(!this.isRange||!Number.isInteger(index)||!operators[index])return
  this.operator=operators[index]
  this.save.op=index
  this.applyBonuses(this.save)
  this.cancelHeal()
  this.cool=this.buff=this.ultCool=this.brace=this.cloak=this.bulletTime=this.rush=0
  this.overdrive=this.overheal=this.shield=this.empCooldown=this.stimTime=this.roll=this.dash=this.meleeCool=0
  this.stamina=this.buffs.maxStamina;this.tired=false
  if(this.temporaryArmor){
   this.p.level=this.save.level;this.p.armor=this.save.ap;this.temporaryArmor=false
  }
  this.clearRangeAbilities()
 }
 clearRangeAbilities(){
  this.beacons=[];this.fireZones=[];this.strikes=[]
  this.fx=this.fx.filter(f=>!f.payload&&!['pulse','orbitalWarn','mortarWarn'].includes(f.type))
  for(const u of this.enemies)u.stun=u.marked=u.markedUntil=u.reveal=u.exposedUntil=0
 }
 resetRangeTargets(){
  if(!this.isRange)return
  this.rangeStats=rangeStats()
  this.kills=this.confirm=this.hit=this.slow=0
  this.killBanner=null
  this.fx=[];this.bullets=[];this.smoke=[];this.marks=[]
  this.clearRangeAbilities()
  this.updateRange(0,true)
 }
 updateRange(dt,reset=false){
  for(const u of this.enemies){
   if(u.stun)u.stun=Math.max(0,u.stun-dt)
   if(!reset&&(!u.respawnAt||this.clock+1e-9<u.respawnAt))continue
   u.hp=u.max;u.armor=u.maxArmor
   u.respawnAt=u.firstHitAt=u.flash=u.stun=u.marked=u.markedUntil=u.reveal=u.exposedUntil=0
   this.effect('healBurst',u,.48)
   this.effect('ring',u,.48,{r:48,color:'#66ffdf'})
  }
  for(const b of this.map.barrels){
   if(!reset&&(!b.dead||this.clock+1e-9<b.respawnAt))continue
   Object.assign(b,{hp:25,dead:false,respawnAt:0})
   // Respawning underneath the operator would block every subsequent slide.
   if(dist(b,this.p)<35)Object.assign(this.p,openPoint(this.map,this.p.x,this.p.y))
  }
  updateDps(this.rangeStats,this.clock)
 }
 cooldown(seconds){
  const normal=skillCooldown(this.save,seconds)
  return this.isRange?Math.max(2.5,normal*.25):normal
 }
 get maxArmor(){return maxArmor(this.save,this.p.level)}
 get mag(){return this.weapons[this.gun]}
 get stats(){return this.mag?.stats??weaponStats(this.gun,this.save)}
 get adsZoom(){return 1+this.ads*((this.stats.cls==='dmr'?1.26:1.111)*(this.stats.zoom??1)-1)}
 get sightScale(){return this.save.op===0?1+.15*this.ads:1}
 get cameraZoom(){return this.adsZoom*this.sightScale}
 get zone(){return this.arena?(this.cashOut&&dist(this.cashOut,this.p)<96?this.cashOut:null):this.map.exits.find(e=>dist(e,this.p)<96)}
 get confirmDrop(){return this.zone?.id==='C'&&!this.ex.dropped&&!this.near?.corpseGear}
 get overlay(){return !!(this.loot||this.fullMap)}
 nearby(){
  const extras=[...this.groundWeapons,this.fieldShop]
  if(!this.arena)extras.push(this.map.lever)
  if(this.terminal&&!this.terminal.started)extras.push(this.terminal)
  const list=[...this.map.boxes,...extras.filter(Boolean)].filter(o=>dist(o,this.p)<94&&clear(this,this.p,o,false))
  const priority=b=>b.type==='firearm'?-2:b.corpseGear?-1:b.opened&&!b.g.list.length?1:0
  this.near=this.arena&&this.zone||list.sort((a,b)=>priority(a)-priority(b)||dist(a,this.p)-dist(b,this.p))[0]
 }
 promptLabel(tr){
  const n=this.near
  if(this.confirmDrop)return tr('确认丢弃主背包并撤离','Confirm pack loss & extract')
  if(n===this.map.lever)return tr('拉闸 · B','Power B')
  if(n===this.terminal)return tr('启动破解 · 10s','Hack · 10s')
  if(n===this.fieldShop)return tr('战地补给 · B','Field shop · B')
  if(n===this.cashOut)return tr('撤离锁利','Cash out')+' ×'+this.waveMult.toFixed(2)
  if(n.type==='firearm')return guns[n.id].name+' Mk.II'
  return tr(...(n.type==='boss'?this.map.bossName:names[n.type]))
 }
 notice(zh,en){this.message=[zh,en];this.noticeTime=2.25}
 reject(zh,en,double=false){
  this.notice(zh,en)
  this.sound.tone(double?195:370,.09,.085,double?120:260)
  if(double)this.sound.tone(165,.12,.09,105,.13)
 }
 medCount(){return this.stockCount('med')}
 stockCount(id){
  if(this.isRange)return Infinity
  let count=this.save[id]+(id==='frag'?this.raidFragBonus:0)
  for(const bin of [this.pack,this.safe])for(const i of bin.list)
   if(id==='med'?Object.hasOwn(treatments,i.id):id===i.id)count++
  return count
 }
 startHeal(){
  if(this.heal)return
  if(this.p.hp>=this.buffs.maxHp&&!this.bleed)return this.reject('生命值已满','Health full')
  let item=this.pack.list.find(i=>i.id==='medbox')||this.safe.list.find(i=>i.id==='medbox')
  if(!this.isRange&&!item&&!this.save.med){
   for(const id of ['shot','aid']){
    item=this.pack.list.find(i=>i.id===id)||this.safe.list.find(i=>i.id===id)
    if(item)break
   }
   if(!item)return this.reject('没有医疗物资 · 搜箱取绷带/医疗针或黑市购买','No medical supplies · Loot bandage/syringe or buy in market',true)
  }
  this.treatment={...treatments[item?.id??'med'],item}
  this.bleed=0
  this.treatment.duration*=this.buffs.healMul
  this.heal=this.treatment.duration
  this.reload=0
  this.sound.tone(620,.2,.12,920)
 }
 cancelHeal(){
  if(!this.heal)return
  this.heal=0;this.treatment=null
  this.notice('治疗已中断','Heal cancelled')
  this.noticeTime=1.2
 }
 updateHeal(dt){
  if(this.tap)return this.cancelHeal()
  const {item,amount}=this.treatment
  // The live inventory can move the reserved item or even discard the pack.
  const bin=item&&[this.pack,this.safe].find(g=>g.list.includes(item))
  if(!this.isRange&&(item ? !bin : !this.save.med))return this.cancelHeal()
  this.heal-=dt
  if(this.heal>1e-9)return
  this.heal=0;this.treatment=null
  if(!this.isRange){
   if(item)bin.list.splice(bin.list.indexOf(item),1)
   else this.save.med--
  }
  const p=this.p
  this.bleed=0
  p.hp=Math.min(this.buffs.maxHp,p.hp+amount)
  this.effect('number',p,.95,{height:2.12,str:'+'+amount+' HP',color:'#52ffab',big:true,vx:0,row:0})
  this.effect('healBurst',p,.56)
  this.sound.inject()
 }
 musicIntensity(){
  if(this.ex.id||this.enemies.some(u=>u.hp&&(u.target===this.p||u.type==='boss'&&dist(this.p,u)<560)))
   this.combatUntil=this.clock+5
  return this.clock<this.combatUntil?2:1
 }
 release(){this.keys.clear();this.touchMove=null;this.touchSprint=false;this.aiming=this.firing=this.tap=false}
 close(){this.fieldShopOpen=false;this.loot=null;this.fullMap=false;this.release()}
 open(box){
  this.release()
  this.loot=box||{g:grid(5,4),empty:true}
  if(box?.corpseGear)this.recover(box)
  if(this.profile&&box?.type==='weapon'&&!box.opened)this.dropWeapon(box)
  if(box)box.opened=true
  this.sound.play('clipload1',.35,1.45)
 }
 recover(box){
  const s=this.save,gear=box.corpseGear
  for(const slot of ['gun','sidearm']){
   const id=gear[slot]
   if(guns[id].price<=guns[s[slot]].price)continue
   const active=this.gun===s[slot]
   s[slot]=id
   this.weapons[id]=load(id,s)
   if(active){this.gun=id;this.reload=this.pump=0}
  }
  if((this.temporaryArmor&&gear.level)||gear.level>this.p.level||gear.level===this.p.level&&gear.ap>this.p.armor){
   this.temporaryArmor=false
   this.p.level=s.level=gear.level
   this.p.armor=s.ap=gear.ap
  }
  this.power=combatPower(s)
  s.corpse=box.corpseGear=null
  this.notice('☠ 已夺回上局装备与遗体背包！','☠ Remains recovered · Better gear equipped!')
  this.sound.gold()
 }
 consume(id){
  if(this.isRange)return true
  if(id==='frag'&&this.raidFragBonus){this.raidFragBonus--;return true}
  if(this.save[id]>0){this.save[id]--;return true}
  for(const bin of [this.pack,this.safe]){
   const i=bin.list.findIndex(item=>item.id===id)
   if(i>=0){bin.list.splice(i,1);return true}
  }
  this.reject('补给不足 · 请在黑市购买','Out of supplies · Visit market')
  return false
 }
 key(k){
  if(this.result)return
  const p=this.p,s=this.save
  if(/^Digit[678]$/.test(k))return this.pickAugment(Number(k.at(-1))-6)
  if(!this.isRange&&k==='KeyB'){
   if(this.overlay)this.close()
   this.fieldShopOpen=!this.fieldShopOpen
   return
  }
  if(this.fieldShopOpen&&k==='Escape'){this.fieldShopOpen=false;return}
  if(this.overlay){
   if(['Escape','Tab','KeyF','KeyM','KeyW','KeyA','KeyS','KeyD'].includes(k))this.close()
   if(!['KeyW','KeyA','KeyS','KeyD'].includes(k))return
  }
  if(this.isRange&&k==='KeyT')return this.resetRangeTargets()
  if(this.isRange&&['Tab','KeyM','KeyF'].includes(k))return
  if(k==='Digit3'||k==='Numpad3')return this.startHeal()
  if(k==='KeyX')return this.meleeSlash()
  if(k==='KeyC'){
   this.holstered=!this.holstered
   if(this.holstered)this.notice('收枪疾跑 +18% 移速','Holstered +18% speed')
   else this.notice('武器就绪','Weapon ready')
   return
  }
  if(['KeyR','Digit1','Digit2','Numpad1','Numpad2'].includes(k))this.holstered=false
  this.keys.add(k)
  if(k==='Tab')this.open()
  if(k==='KeyM'){this.release();this.fullMap=true}
  if(k==='KeyF'){
   if(!this.near||dist(this.near,p)>=94||this.groundWeapons.length)this.nearby()
   if(this.cashOut&&this.zone){this.ex.id=this.cashOut.id;return this.finish(true)}
   if(this.near&&this.near===this.terminal)return this.startHack()
   if(this.near&&this.near===this.fieldShop)return this.key('KeyB')
   if(this.near?.type==='firearm')return this.equipField(this.near)
   if(this.confirmDrop){
    this.pack=grid(0,0);advance(this.ex,'C',0,true,this.map.exits)
    this.sound.play('clipload1')
   }else if(this.near===this.map.lever){
    pull(this.ex);this.sound.alarm();this.notice(this.map.exits[1].zh+'已通电 · 50 秒',this.map.exits[1].en+' active · 50 seconds')
   }else if(this.near){
    const box=this.near
    if(box.type==='safe'&&!box.opened&&s.keycard&&auto(null,box.g,{id:'chip',known:false})){
     s.keycard--
     this.notice('红卡已消耗 · 额外核心芯片','Keycard spent · Bonus sector chip')
    }
    this.open(box)
   }
  }
  if(k==='Space'){
   if(this.roll)return this.reject('闪避冷却中','Dash on cooldown')
   if(this.stamina<18)return this.reject('体力不足','Not enough stamina')
   if(!this.overdrive)this.stamina-=18
   this.roll=1.35*(s.chip==='runner'?.65:1);this.dash=.23
   this.dir=this.vector()||direction(p.a)
   this.ghosts=3;this.sparks(p,12,'#efe2bd',Math.atan2(-this.dir.y,-this.dir.x),.62)
   this.sound.tone(116,.15,.45,32)
  }
  if(k==='KeyQ')return this.tactical()
  if(k==='KeyV')return this.ultimate()
  if(k==='Digit4'||k==='Numpad4'){
   if(this.stimTime)return this.reject('肾上腺素生效中','Stim already active')
   if(!this.consume('stim'))return
   this.stimTime=8;this.stamina=this.buffs.maxStamina;this.tired=false
   this.sound.inject();this.notice('肾上腺素 · 移速 +20% · 8s','Stim · Speed +20% · 8s')
  }
  if(k==='Digit5'||k==='Numpad5'){
   if(p.armor>=this.maxArmor)return this.reject('无可修复护甲','No damaged armor')
   if(!this.consume('plate'))return
   p.armor=Math.min(this.maxArmor,p.armor+90)
   this.sound.play('clipload2');this.notice('护甲已修复','Armor repaired')
  }
  if(k==='KeyE'||k==='KeyG'){
   const frag=k==='KeyG'
   if(frag&&!this.consume('frag'))return
   if(!this.isRange&&!frag&&s.smoke<=0)return this.reject('没有烟雾弹 · 请在黑市购买','No smoke grenades · Buy in market')
   const {x,y}=direction(p.a)
   let d=Math.min(360,this.aimDistance)
   for(const b of this.map.blocks)if(b.solid)d=Math.min(d,ray(p,x,y,b)-5)
   if(!this.isRange&&!frag)s.smoke--
   d=Math.max(0,d)
   this.effect('grenade',p,.42,{dx:x*d,dy:y*d,frag})
   this.sound.play('singlebullet1')
  }
  if(k==='KeyR'){
   if(this.heal)return this.reject('治疗时无法换弹','Cannot reload while healing')
   if(this.reload)return this.reject('已在换弹','Reload already started')
   if(this.mag.ammo>=this.stats.mag)return this.reject('弹匣已满','Magazine full')
   if(!this.mag.reserve)return this.reject('没有备用弹药','No reserve ammo')
   this.pump=0
   this.empty=!this.mag.ammo;this.inserted=false
   this.reload=this.reloadTime=this.stats.reload*(1-rigStats(s).reload/100)*(this.empty?1:.78)*(this.overdrive?.6:1);this.sound.play('clipload1')
  }
  if(k==='Digit1'||k==='Digit2'||k==='Numpad1'||k==='Numpad2'){
   this.cancelHeal()
   const id=k.endsWith('1')?s.gun:s.sidearm
   if(id!==this.gun){this.pump=0;this.reload=0;this.gun=id;this.recoil=0;this.coolShot=.22/(1+(rigStats(s).swap??0)/100);this.sound.play('singlebullet1')}
  }
 }
 meleeSlash(){
  if(this.overlay||this.result||this.meleeCool||!this.p.hp)return
  const p=this.p,id=this.save.melee,w=melees[id],ambush=this.cloak>0
  this.cancelHeal()
  this.meleeCool=w.cd
  this.meleeSwing=this.meleeSwingMax
  if(ambush){this.cloak=0;this.effect('ambush',p,.52)}
  this.sound.slash?.(id)
  if(this.augments.bladewave){
   this.projectiles.push({type:'bladewave',x:p.x,y:p.y,a:p.a,left:320,speed:980,hits:new Set(),
    damage:Math.round(w.damage*this.tb.dmgMul*(.5+.25*this.augments.bladewave)),pen:w.pen})
  }
  this.effect('slash',p,.30,{a:p.a,range:w.range,arc:w.arc,color:w.color,id})
  const reaches=u=>dist(p,u)<=w.range&&Math.cos(angle(p,u)-p.a)>=Math.cos(w.arc*Math.PI/360)-1e-9&&clear(this,p,u,false)
  for(const u of this.enemies)if(u.hp&&reaches(u)){
   const backstab=ambush||Math.cos(angle(u,p)-u.a)<-.25
   this.strike(u,Math.round(w.damage*this.tb.dmgMul*(backstab?2:1)),angle(p,u),p,w.pen,backstab)
   if(backstab){
    this.effect('number',u,.9,{height:2,str:this.save.lang==='en'?'BACKSTAB!':'背刺暴击!',color:'#ffcd51',big:true,row:4,vx:0})
    if(!u.hp&&u.type!=='boss')this.banner('暗影背刺','BACKSTAB')
   }
  }
  for(const b of this.map.barrels)if(!b.dead&&reaches(b))this.explode(b,p)
  if(w.lunge)for(let i=0;i<4;i++)slide(this.map,p,Math.cos(p.a)*w.lunge/4,Math.sin(p.a)*w.lunge/4)
 }
 targetPoint(range){
  const p=this.p,aim=this.aimPoint
  const a=aim?angle(p,aim):p.a,d=Math.min(range,aim?dist(p,aim):this.aimDistance)
  return {x:p.x+Math.cos(a)*d,y:p.y+Math.sin(a)*d}
 }
 tactical(){
  if(this.cool)return this.reject('技能冷却中 · '+Math.ceil(this.cool)+'s','Skill on cooldown · '+Math.ceil(this.cool)+'s')
  const p=this.p,op=this.operator
  this.used=true;this.cool=this.cooldown(op.q.cd)
  if(op.id==='viper')return this.emp()
  this.sound.tone(op.id==='bastion'?220:1250,.55,.2,115)
  switch(op.id){
   case 'hawk':
    this.buff=6
    this.effect('pulse',p,.97)
    for(const u of this.enemies)if(u.hp&&dist(p,u)<=580)u.marked=u.markedUntil=u.reveal=this.clock+6
    for(const b of this.map.boxes)if(dist(p,b)<=580)b.reveal=this.clock+6
    break
   case 'bastion':this.buff=5;break
   case 'medic':
    this.beacons.push({x:p.x,y:p.y,t:7,radius:135,insideTime:0})
    this.bleed=0
    break
   default:{
    const point=this.targetPoint(380),payload=op.id==='pyro'?'thermite':'flashbang'
    this.effect('grenade',p,.42,{dx:point.x-p.x,dy:point.y-p.y,payload})
    this.sound.play('singlebullet1')
   }
  }
 }
 ultimate(){
  if(this.ultCool){
   const left=Math.ceil(this.ultCool)+'s'
   return this.reject('终极技能冷却中 · '+left,'Ultimate on cooldown · '+left)
  }
  const p=this.p,op=this.operator
  this.ultCool=this.cooldown(op.v.cd)
  this.sound.tone(248,.48,.25,1040)
  switch(op.id){
   case 'hawk':
    this.scheduleStrike(this.targetPoint(520),1.1,true)
    break
   case 'bastion':
    if(!p.level){p.level=2;this.temporaryArmor=true}
    p.armor=Math.min(this.maxArmor,p.armor+60)
    this.mag.ammo=this.stats.mag;this.reload=this.pump=0
    this.effect('fortress',p,.65)
    for(const u of this.enemies)if(u.hp&&dist(p,u)<=260){
     const a=angle(p,u)
     this.strike(u,45,a,p)
     u.stun=2.2;u.vx=u.vy=0
     if(!u.isDummy)for(let i=0;i<12;i++)slide(this.map,u,Math.cos(a)*6,Math.sin(a)*6)
    }
    break
   case 'viper':
    this.cloak=6
    for(const u of this.enemies)if(u.target===p){
     u.target=u.heard=u.goal=null;u.focus=u.think=u.burst=0;u.path=[]
    }
    break
   case 'pyro':{
    const center=this.targetPoint(520)
    // The center shell and four overlapping quadrants fit a 240px circle.
    this.scheduleStrike(center,.45)
    for(let i=0;i<4;i++){
     const a=i*Math.PI/2+Math.PI/4
     this.scheduleStrike({x:center.x+110*Math.cos(a),y:center.y+110*Math.sin(a)},.45+(i+1)*.3875)
    }
    break
   }
   case 'medic':
    this.cancelHeal();p.hp=this.buffs.maxHp;this.overheal=40;this.overdrive=10
    this.stamina=this.buffs.maxStamina;this.tired=false
    if(this.reload){this.reload*=.6;this.reloadTime*=.6}
    this.effect('healBurst',p,.65)
    break
   case 'reaper':this.slow=0;this.bulletTime=6;break
  }
 }
 hostileStrike(source,point,kind,t,radius){
  const {x,y}=point
  this.strikes.push({x,y,t,radius,kind,hostile:source,warned:true})
  this.effect('mortarWarn',point,t,{radius,kind,origin:{x:source.x,y:source.y}})
  this.sound.tone(860,.3,.1,230)
 }
 hostileImpact(b){
  const emp=b.kind==='emp',p=this.p
  this.effect(emp?'emp':'mortar',b,.52,{radius:b.radius})
  if(emp)this.sound.emp?.()
  else this.sound.play('cannon_03',.7)
  if(this.dash||dist(p,b)>b.radius)return
  if(emp){
   p.armor=Math.max(0,p.armor-24)
   this.empSlow=1.5
   this.notice('电磁干扰 · 减速','EMP · Slowed')
  }else this.strike(p,52,angle(b,p),b.hostile)
 }
 scheduleStrike(point,delay,orbital=false){
  const strike={...point,orbital,t:delay,radius:orbital?210:130}
  this.strikes.push(strike)
  this.warnStrike(strike)
 }
 warnStrike(b){
  if(b.warned||b.t>(b.orbital?1.1:.45)+1e-9)return
  b.warned=true
  this.effect(b.orbital?'orbitalWarn':'mortarWarn',b,b.t,{radius:b.radius})
  this.sound.tone(900,.29,.09,280)
 }
 ignite(point,radius){
  for(const b of this.map.barrels)if(!b.dead&&dist(b,point)<=radius)this.explode(b,this.p)
 }
 impact(b){
  this.effect(b.orbital?'orbitalHit':'mortar',b,b.orbital?1.18:.76,{radius:b.radius})
  this.punch(b.orbital?21:12,angle(this.p,b))
  this.sound.play('cannon_03',.82,b.orbital?.7:1)
  this.marks.push({x:b.x,y:b.y,type:'scorch'})
  alert(this,b,740)
  for(const u of this.enemies)if(u.hp&&dist(u,b)<=b.radius)
   this.strike(u,b.orbital?220:Math.round(145*1.3),angle(b,u),this.p,b.orbital?.55:0)
  this.ignite(b,b.radius)
 }
 land(point,f){
  if(f.mini)return this.splash(point,90,Math.round(180*.65))
  if(f.frag){
   this.explode(point,this.p)
   if(this.augments.cluster)for(let i=0;i<3;i++){
    const a=i*2*Math.PI/3
    this.effect('grenade',point,.45,{dx:Math.cos(a)*72,dy:Math.sin(a)*72,frag:true,mini:true})
   }
   return
  }
  if(!f.payload)return this.cloud(point)
  this.sound.play('bang_08',.65,f.payload==='flashbang'?1.6:.8)
  if(f.payload==='thermite'){
   this.fireZones.push({...point,t:6,radius:115,ticks:0})
   this.ignite(point,115)
   return
  }
  this.effect('flashbang',point,.55)
  for(const u of this.enemies)if(u.hp&&dist(u,point)<=220){
   u.stun=4;u.vx=u.vy=0;u.exposedUntil=this.clock+5
  }
 }
 updateAbilities(dt){
  const p=this.p
  for(const b of this.strikes){
   b.t-=dt
   if(b.t<=1e-9){if(b.hostile)this.hostileImpact(b);else this.impact(b)}
   else this.warnStrike(b)
  }
  if(this.strikes.length)this.strikes=this.strikes.filter(b=>b.t>1e-9)
  for(const z of this.fireZones){
   z.t-=dt
   if(z.hostile){
    while(z.ticks<18&&(4.5-z.t)*4+1e-8>=z.ticks+1){
     z.ticks++
     if(dist(p,z)<=z.radius)this.strike(p,5,angle(z,p),z.hostile)
    }
    continue
   }
   // Quarter-second ticks avoid applying armor rounding once per frame.
   while(z.ticks<24&&(6-z.t)*4+1e-8>=z.ticks+1){
    const total=n=>Math.round(n*28*1.3/4)
    const raw=total(z.ticks+1)-total(z.ticks)
    z.ticks++
    for(const u of this.enemies)if(u.hp&&dist(u,z)<=z.radius){
     u.armor=Math.max(0,u.armor-2)
     this.strike(u,raw,angle(z,u),p)
    }
    this.ignite(z,z.radius)
   }
  }
  if(this.fireZones.length)this.fireZones=this.fireZones.filter(z=>z.t>1e-9)
  for(const b of this.beacons){
   if(dist(b,p)<=b.radius){
    // Carry partial ticks on the beacon, keeping HP/AP integral on hit and save.
    const before=b.insideTime
    b.insideTime+=Math.min(b.t,dt)
    const gain=rate=>Math.floor(b.insideTime*rate+1e-8)-Math.floor(before*rate+1e-8)
    p.hp=Math.min(this.buffs.maxHp,p.hp+gain(14))
    p.armor=Math.min(this.maxArmor,p.armor+gain(8))
    this.bleed=0
   }
   b.t-=dt
  }
  if(this.beacons.length)this.beacons=this.beacons.filter(b=>b.t>1e-9)
 }
 emp(){
  this.sound.emp?.()
  this.effect('emp',this.p,.85)
  for(const b of this.map.boxes)
   if(['safe','weapon','airdrop'].includes(b.type)&&dist(this.p,b)<=520)b.reveal=this.clock+6
  for(const u of this.enemies){
   const d=dist(this.p,u)
   if(!u.hp||d>520)continue
   u.reveal=this.clock+6
   if(d>480)continue
   u.stun=3.5
   u.vx=u.vy=0
   const loss=Math.ceil(u.armor*.5)
   if(!loss)continue
   u.armor-=loss
   this.effect('number',u,.95,{height:2.1,str:'-'+loss+' EMP',color:'#99dcff',row:1,vx:0,big:true})
   if(!u.armor)this.effect('shatter',u,.44)
  }
 }
 vector(){
  if(this.touchMove?.x||this.touchMove?.y)return this.touchMove
  const k=this.keys,x=+k.has('KeyD')-k.has('KeyA'),y=+k.has('KeyS')-k.has('KeyW')
  return (x||y)?direction(Math.atan2(y,x)):null
 }
 effect(type,p,t,extra={}){
  if(this.spatialEffects&&(type==='ring'||type==='dust'))return
  this.fx.push({type,x:p.x,y:p.y,t,max:t,...extra})
 }
 cloud(p){
  this.smoke.push({x:p.x,y:p.y,t:9,radius:28})
  this.sound.play('bang_08',.32,.76)
 }
 sparks(p,n,color='#ffc163',dir=null,scale=1){
  if(this.spatialEffects)return
  for(let i=0;i<n;i++){
   const a=dir===null?random()*Math.PI:dir+random()*1.45,s=(22+Math.random()*73)*scale
   this.effect('spark',p,.16+Math.random()*.3,{vx:Math.cos(a)*s,vy:Math.sin(a)*s,color})
  }
 }
 punch(amount,bearing=this.p.a){
  if(amount>=this.shake){this.shake=amount;this.kickAngle=bearing}
 }
 absorbOverheal(raw){
  const absorbed=Math.min(this.overheal,raw)
  this.overheal-=absorbed
  return raw-absorbed
 }
 reactiveEMP(){
  this.empCooldown=25
  this.shield=2.5
  this.effect('emp',this.p,.6,{radius:220})
  this.sound.tone(820,.32,.2,60)
  for(const u of this.enemies)if(u.hp&&dist(this.p,u)<=220){
   const a=angle(this.p,u)
   this.strike(u,60,a,this.p)
   if(!u.hp)continue
   u.stun=Math.max(u.stun||0,2.5)
   u.vx=u.vy=0
   if(!u.isDummy)for(let i=0;i<10;i++)slide(this.map,u,Math.cos(a)*5,Math.sin(a)*5)
  }
 }
 get streakMult(){return 1+Math.min(4,Math.max(0,this.streakCount-1))*.25}
 banner(zh,en,color='#ffce65'){
  const mult=' ×'+this.streakMult.toFixed(2)
  this.killBanner={zh,en,color,subZh:this.streakCount+' 连杀 · 赏金'+mult,subEn:this.streakCount+' KILLS · BOUNTY'+mult,t:2.2,max:2.2}
 }
 shower(p,total,count=6){
  for(let i=0;i<count;i++){
   const a=i*2*Math.PI/count
   const cash=Math.floor(total*(i+1)/count)-Math.floor(total*i/count)
   this.orbs.push({x:p.x+Math.cos(a)*32,y:p.y+Math.sin(a)*32,t:0,speed:85,cash,xp:0})
  }
 }
 rewardKill(u){
  const [base,xp]=({guard:[650,35],elite:[1400,75],rival:[2000,100],boss:[8500,320]})[u.type]??[650,35]
  this.streakCount++
  this.streakTimer=5.5
  const cash=Math.round(base*this.map.lootMult*this.streakMult*this.tb.bountyMul)
  this.orbs.push({x:u.x,y:u.y,cash,xp:Math.round(xp*this.map.lootMult),t:0})
  const {berserk,goldrush}=this.augments
  if(goldrush)this.shower(u,Math.round(cash*.65*goldrush),4)
  if(berserk&&this.p.hp){
   this.p.hp=Math.min(this.buffs.maxHp,this.p.hp+18*berserk)
   this.p.armor=Math.min(this.maxArmor,this.p.armor+22*berserk)
   this.berserk=2.2*berserk
  }
  if(!this.arena&&this.kills%5===0&&!this.draft)this.openDraft()
  if(u.hvt){
   this.shower(u,Math.round(18000*this.map.lootMult))
   const s=this.save
   s.keycard=Math.min(stockCap(s,'keycard'),s.keycard+1)
   if(this.profile)this.profile.keycard=s.keycard
   this.effect('jackpot',u,.8)
   this.notice('👑 运输官截获 · 金库红卡','👑 Courier intercepted · Vault keycard')
  }
  const n=Math.min(5,this.streakCount)
  if(u.type==='boss')this.banner('首领击破','BOSS SLAIN','#ff9461')
  else if(n>=2)this.banner(...[['双杀','DOUBLE KILL'],['三杀','TRIPLE KILL'],['疯狂杀戮','RAMPAGE'],['无人可挡','UNSTOPPABLE']][n-2])
  if(n>=2)this.sound.streakSound?.(n)
 }
 collect(o,live){
  this.bountyEarned+=o.cash
  this.xpEarned+=o.xp
  if(!live)return
  this.effect('number',this.p,.85,{height:2,str:'+₡'+o.cash,color:'#ffd760',row:1,big:true,vx:0})
  this.sound.tone(1180,.09,.09,1760)
 }
 updateRewards(dt){
  if(this.killBanner&&(this.killBanner.t-=dt)<=1e-9)this.killBanner=null
  if(!this.streakTimer)this.streakCount=0
  if(this.damageDirs.length)this.damageDirs=this.damageDirs.filter(d=>(d.t-=dt)>1e-9)
  if(!this.orbs.length)return
  this.orbs=this.orbs.filter(o=>{
   o.t+=dt
   const d=dist(o,this.p)
   if(!o.speed&&d>this.tb.magnetRadius)return true
   o.speed=Math.min(620,(o.speed||0)+dt*3600)
   const step=o.speed*dt
   if(d<=step+18){this.collect(o,true);return false}
   o.x+=(this.p.x-o.x)*step/d
   o.y+=(this.p.y-o.y)*step/d
   return true
  })
 }
 strike(t,raw,a,source,pierce=0,crit=false,secondary=false){
  if(this.result||!t.hp||t===this.p&&this.dash)return
  const incoming=t===this.p,me=source===this.p,en=this.save.lang==='en'
  if(incoming&&Number.isFinite(a)){
   this.damageDirs.push({a:a+Math.PI,t:.9,max:.9})
   if(this.damageDirs.length>6)this.damageDirs.shift()
  }
  if(t.bossShield>0&&Math.cos(a-t.a)<0)raw=Math.round(raw*.55)
  if(incoming||me)this.combatUntil=this.clock+5
  if(incoming&&this.buff&&this.save.op===1&&Math.cos(a-t.a)<0){
   raw=Math.round(raw*.4)
   const point={x:t.x-Math.cos(a)*36,y:t.y-Math.sin(a)*36}
   this.sparks(point,18,'#59dfff',a+Math.PI)
   this.effect('deflect',point,.12,{a:2*t.a-a+Math.PI})
  }
  if(!incoming&&t.markedUntil>this.clock+1e-9)raw=Math.round(raw*1.2)
  if(incoming&&this.brace)raw=Math.round(raw*.75)
  if(incoming&&crit&&this.save.helmet)raw=Math.round(raw*(100-helmets[this.save.helmet].crit)/100)
  if(incoming&&this.shield)raw=Math.round(raw*.5)
  if(incoming&&this.overheal)raw=this.absorbOverheal(raw)
  // Helmet-only AP uses light armor mitigation until a vest is equipped.
  const level=incoming&&!t.level&&(this.save.helmet||this.tb.bonusAp)?1:t.level
  const result=damage(t.hp,t.armor,level,raw,pierce)
  if(incoming&&this.isRange)result.hp=Math.max(1,result.hp)
  const ap=t.armor-result.armor,hp=t.hp-result.hp
  if(incoming&&this.save.op!==4&&this.map.stage>=2&&hp>=22&&!result.armor&&result.hp){
   this.bleed=8;this.bleedTick=1
  }
  Object.assign(t,result,{flash:.082})
  if(t.isDummy&&me){
   t.firstHitAt||=this.clock||Number.EPSILON
   recordHit(this.rangeStats,this.clock,hp+ap,crit)
  }
  if(!incoming&&!t.isDummy)Object.assign(t,{vx:Math.cos(a)*raw*2,vy:Math.sin(a)*raw*2})
  const text=(str,color,row=0,big=false)=>this.effect('number',t,.82,{height:t.type==='boss'?2.2:1.88,str,color,row,big,vx:random()*54})
  this.effect('ring',t,.24,{r:34,color:'#ffe7cb'})
  this.sparks(t,7,'#ef5127',a,.65)
  if(ap){
   this.sparks(t,9,'#63dfff')
   text('-'+ap+' AP','#60e6ff',1)
  }
  if(hp)text(crit?(en?'CRIT ':'暴击 ')+'-'+hp+'!':'-'+hp,crit?'#ffda49':'white',0,crit)
  if(crit)this.sparks(t,15,'#ffcf35')
  if(result.broken){
   if(incoming&&this.save.chip==='juggernaut'&&!this.empCooldown)this.reactiveEMP()
   if(incoming&&this.save.op===1){this.brace=3;this.effect('brace',t,.42)}
   this.effect('shatter',t,.44)
   this.effect('ring',t,.39,{r:71,color:'#3ef4ff'})
   this.sparks(t,24,'#48eaff',null,1.2)
   text(en?'CRACKED!':'破甲!','#60edff',2,true)
   this.sound.play('bang_03',.45,1.8)
   for(const f of [1500,2450,3920])this.sound.tone(f,.23,.09,f*.6)
  }
  if(incoming){this.hurt=.25;this.punch(4)}
  if(me){
   this.hit=.14;this.punch(t.hp?2:6)
   this.sound.tone(t.hp?850:1270,.085,.12,260)
  }
  if(me&&!secondary&&this.augments.lightning&&Math.random()<.2*(1+this.augments.lightning)){
   const targets=this.enemies.filter(u=>u!==t&&u.hp&&dist(t,u)<=220).sort((a,b)=>dist(a,t)-dist(b,t))
   for(const u of targets.slice(0,2)){
    this.effect('lightning',t,.22,{dx:u.x-t.x,dy:u.y-t.y})
    this.strike(u,Math.round(raw*.45),angle(t,u),source,0,false,true)
    u.stun=Math.max(u.stun||0,.35)
   }
  }
  if(this.result||incoming||t.hp)return
  if(t.isDummy){
   const ttk=this.rangeStats.lastTtk=Math.max(.01,this.clock-(t.firstHitAt||this.clock))
   t.respawnAt=this.clock+1.6
   this.effect('number',t,1.1,{str:'TTK '+ttk.toFixed(2)+'s',color:'#ffda60',ttk:true,big:true,row:3+(t.index%2),vx:0})
   this.kills++;this.confirm=.34
   return
  }
  if(me){
   this.kills++;this.confirm=.34;this.rewardKill(t)
   if(this.save.chip==='vampire'&&this.p.hp){
    this.p.hp=Math.min(this.buffs.maxHp,this.p.hp+14)
    this.p.armor=Math.min(this.maxArmor,this.p.armor+15)
   }
   if(this.save.op===5){
    this.mag.ammo=Math.min(this.stats.mag,this.mag.ammo+Math.ceil(this.stats.mag*.35))
    this.stamina=Math.min(this.buffs.maxStamina,this.stamina+30);this.tired=false;this.rush=2.5
   }
   this.effect('ring',t,.52,{r:90,color:'#ffe281'})
   text(en?'ELIMINATED':'击杀 +1','#ffdc81',3,true)
   if(t.type==='boss')this.boss=true
  }
  if(this.profile&&['elite','rival','boss'].includes(t.type)&&Math.random()<.45)this.dropWeapon(t)
  if(this.arena){
   if(this.mode==='bossrush'&&t.type==='boss')this.clearRound(t)
   return
  }
  const box=container(t.hvt?'boss':t.type,t.x,t.y,this.map.tierBoost)
  if(t.type==='boss'&&this.bossArchetype==='apex'){
   // Repack after replacing slot zero, since relic footprints can differ.
   const loot=box.g.list.slice(1)
   box.g.list=[]
   auto(null,box.g,{id:crimsonRelics[Math.floor(Math.random()*crimsonRelics.length)],known:false})
   for(const item of loot)auto(null,box.g,item)
  }
  for(const i of t.scavenged)auto(null,box.g,{...i,known:true})
  this.map.boxes.push(box)
  if(t.type==='boss'){
   this.punch(14);this.slow=this.bulletTime?0:.28;this.sound.gold()
   const [zh,en]=this.map.bossName
   this.notice(zh+'已倒下 · 搜索金色战利品',en+' down · Secure legendary loot')
  }
 }
 explode(b,source){
  const pyro=source===this.p&&this.save.op===3
  let count=0
  detonate(this.map.barrels,b,c=>{
   if(this.isRange&&this.map.barrels.includes(c))c.respawnAt=this.clock+4
   if(++count>1&&!this.bulletTime)this.slow=.28
   this.effect('boom',c,1.4);this.punch(15,angle(this.p,c))
   this.marks.push({...c,type:'scorch'})
   this.sound.play('cannon_03',.7,.9+random()*.14);this.sound.tone(110,.46,.65,26)
   this.sparks(c,35,'#ff9226',null,2.4);alert(this,c,690)
   for(const t of [this.p,...this.enemies]){
    if(pyro&&t===this.p)continue
    const raw=Math.round(blast(dist(c,t))*(pyro?1.3:1))
    if(raw&&clear(this,c,t,false))this.strike(t,raw,angle(c,t),source)
   }
  })
 }
 eject(u,id){
  this.effect('shell',mount(u,id).port,.48,{id,a:u.a+2.05+random()*.38,hull:guns[id].cls==='shotgun'})
 }
 nearest(point,radius=Infinity,skip){
  let best
  for(const u of this.enemies){
   if(!u.hp||skip?.has(u))continue
   const d=dist(point,u)
   if(d<=radius){best=u;radius=d}
  }
  return best
 }
 splash(point,radius,raw){
  this.effect('burst',point,.38,{radius})
  this.sparks(point,10,'#ff8738')
  for(const u of this.enemies)if(u.hp&&dist(point,u)<=radius)
   this.strike(u,raw,angle(point,u),this.p,0,false,true)
  this.ignite(point,radius)
 }
 updateProjectiles(dt){
  this.projectiles=this.projectiles.filter(b=>{
   const step=Math.min(b.left,dt*b.speed)
   if(b.type==='missile'){
    if(!b.target.hp)b.target=this.nearest(b)
    if(!b.target)return false
    b.age+=dt
    const d=dist(b,b.target)
    b.a=angle(b,b.target)+.75*Math.max(0,1-b.age*3)*Math.min(1,d/100)
    b.trail.unshift({x:b.x,y:b.y})
    if(b.trail.length>10)b.trail.pop()
    if(d<=step+16||b.left<=step){
     this.splash(b,95,b.damage)
     this.sound.play('bang_08',.45)
     return false
    }
   }
   b.x+=Math.cos(b.a)*step;b.y+=Math.sin(b.a)*step;b.left-=step
   if(b.type==='bladewave'){
    for(const u of this.enemies)if(u.hp&&!b.hits.has(u)&&dist(u,b)<=46){
     b.hits.add(u)
     this.strike(u,b.damage,b.a,this.p,b.pen)
    }
    this.ignite(b,46)
   }
   return b.left>0
  })
 }
 travel(b,step){return travel(this,b,step)}
 fire(u,id,a,error=0,sniper=false){
  const me=u===this.p
  const w=sniper?{...guns.sr,damage:58,speed:3400,penetration:.72,pierceThrough:true}:
   me?this.weapons[id]?.stats??weaponStats(id,this.save):guns[id]
  const n=w.pellets||1
  const ambush=me&&this.cloak>0,deadeye=me&&this.bulletTime>0
  const hawk=me&&this.save.op===0&&this.gun===id&&w.cls==='dmr'
  if(ambush){
   this.cloak=0
   this.effect('ambush',u,.52)
   this.effect('number',u,.86,{height:2,str:this.save.lang==='en'?'AMBUSH CRIT':'暗杀暴击',color:'#ffdb79',big:true,row:0,vx:0})
  }
  if(me&&this.augments.missile&&++this.missileShots>=7-this.augments.missile){
   this.missileShots=0
   const target=this.nearest(u)
   if(target)this.projectiles.push({type:'missile',x:u.x,y:u.y,a,target,trail:[],age:0,left:3600,speed:720,damage:85*this.augments.missile})
  }
  if(me)this.holstered=false
  if(me||u.target===this.p)this.combatUntil=this.clock+5
  u.a=a
  const {tip,reach}=mount(u,id)
  const volume=me?1:Math.max(.025,.5-dist(u,this.p)/1600)
  this.sound.shot(id,volume)
  this.effect('flash',tip,.092,{id,a,masteryColor:w.masteryColor,spin:Math.random()*Math.PI*2,frame:this.frame,heavy:n>1||w.cls==='dmr'||id==='deagle'})
  this.effect('wisp',tip,.52,{a})
  if(n>1)this.effect('ring',tip,.21,{r:68,color:'#ffd393'})
  if(id==='m870'&&me)this.pump=.68
  else this.eject(u,id)
  if(!me){
   u.audible=this.clock+.95
   if(!clear(this,this.p,u))this.effect('noise',u,.64)
  }
  alert(this,u,(w.silent?.4:1)*(me?(w.alertRadius??530)*(this.save.op===2?.7:1):370))
  u.kick=w.kick
  if(me){
   this.recoil=Math.min(1,this.recoil+(w.cls==='smg'?.16:.29)*(w.recoilScale??1))
   this.punch(w.kick*.85)
  }
  for(let i=0;i<n;i++){
   // Preserve legacy single-projectile accuracy and the existing shotgun fan.
   const spread=n>1?w.spread*((i+.5+random()*.33)/n*2-1):
    !me?error:Object.hasOwn(tacticalGuns,id)&&w.spread?random()*w.spread:0
   const b={x:u.x,y:u.y,id,source:u,stats:w,sniper,ambush,deadeye,hawk,left:w.range,a,dx:Math.cos(a),dy:Math.sin(a)}
   if(w.masteryColor)b.masteryColor=w.masteryColor
   if(!this.travel(b,reach))continue
   b.a+=spread;b.dx=Math.cos(b.a);b.dy=Math.sin(b.a)
   b.start=b.left
   this.bullets.push(b)
  }
 }
 finish(success){
  if(this.isRange||this.result)return
  this.close()
  const s=this.save
  this.result={success,kills:this.kills,boss:!!this.boss,exit:this.ex.id,seconds:this.clock,secured:secure(this.pack,this.safe,success,this.ex.dropped)}
  if(success){
   for(const o of this.orbs)this.collect(o,false)
   this.orbs.length=0
  }
  if(this.mode==='blitz'){
   if(success){
    this.bountyEarned=Math.round(this.bountyEarned*this.waveMult)
    this.result.secured.push(choose(['chip','black','crest']))
   }else{
    for(const o of this.orbs)this.xpEarned+=o.xp
    this.bountyEarned=0
   }
  }else if(success&&this.mode==='bossrush'){
   this.result.exit='ZERO PRIME'
   this.result.secured.push(choose(crimsonRelics))
   this.bountyEarned+=Math.round(25000*this.map.lootMult)
   s.bestBossRush=Math.min(s.bestBossRush||Infinity,Math.max(.01,+this.clock.toFixed(2)))
  }else if(success&&this.profile)this.bountyEarned=Math.round(this.bountyEarned*1.6)
  this.draft=null
  const xpGain=this.xpEarned+(success?Math.round(180*this.map.lootMult):0)
  const levelBefore=rankInfo(s.xp).level
  s.xp=Math.min(1e10,s.xp+xpGain)
  if(this.bountyEarned>0)s.credits=Math.min(1e10,s.credits+this.bountyEarned)
  Object.assign(this.result,{bounty:this.bountyEarned,xpGain,levelBefore,levelAfter:rankInfo(s.xp).level})
  this.result.nextStage=success&&this.map.stage<mapList.length?mapList[this.map.stage]:null
  const ready=questReady(s)
  this.result.income=this.buffs.passiveIncome
  if(this.temporaryArmor){this.p.level=0;this.p.armor=Math.min(this.p.armor,this.maxArmor)}
  if(!success&&!this.profile){
   const items=this.pack.list.slice(0,12).map(i=>i.id)
   const {gun,sidearm}=s,{x,y,level}=this.p
   const ap=Math.min(this.p.armor,armor[level])
   s.corpse=items.length||gun!=='m9'||sidearm!=='m9'||level?
    {map:this.map.id,...openPoint(this.map,x,y),gun,sidearm,level,ap,items}:null
  }else if(this.corpse)s.corpse=null
  s.ap=this.p.armor
  if(!s.ap)s.level=0
  settle(s,this.result)
  if(success){
   this.result.nextSector=clearSector(s,this.map.id)
   this.sound.gold()
  }
  else this.sound.tone(146,.92,.28,36)
  this.result.questCompleted=!ready&&questReady(s)
  if(this.profile){
   Object.assign(s,this.protectedGear,{mods:this.profile.mods})
   this.save=Object.assign(this.profile,s)
  }
 }
 dropSupply(){
  if(this.airdrop)return
  const map=this.map
  const clearSite=(x,y)=>!blocked(map,x,y,38)&&!map.buildings.some(b=>inside(b,{x,y}))&&
   [...map.boxes,map.lever,...map.exits,this.terminal,this.fieldShop].filter(Boolean).every(b=>dist(b,{x,y})>96)
  // Walk a 32px grid out from the center, keeping the crate away from roofs and props.
  let point=map.airdropPoint
  if(!point||!clearSite(point.x,point.y)){
   outer:for(let r=0;r<30;r++)for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
    if(Math.max(Math.abs(i),Math.abs(j))!==r)continue
    const x=1280+i*32,y=960+j*32
    if(clearSite(x,y)){point={x,y};break outer}
   }
  }
  map.airdropPoint=point
  const crate=this.airdrop=container('airdrop',point.x,point.y,map.tierBoost)
  map.boxes.push(crate)
  this.notice('✈ 战术空投已落地 · 高价值金红物资','✈ Tactical airdrop landed · High-value loot')
  this.sound.flyover?.()
  alert(this,crate,720)
 }
 triggerStorm(){
  const t=this.clock
  this.sheltered=this.map.buildings.some(b=>inside(b,this.p))||this.beacons.some(b=>dist(b,this.p)<=b.radius)
  const state=this.map.stage<4||t<115||t>=151?'clear':t<127?'warn':'active'
  if(state==='warn'&&this.stormState!=='warn')this.sound.alarm()
  this.stormState=state
  if(state!=='active')return
  // Fixed 1.5s pulses from landfall. Covered pulses expire without banking damage.
  const pulse=Math.floor((t-127)/1.5)
  if(this.lastPulse===pulse)return
  this.lastPulse=pulse
  if(this.sheltered||this.stimTime>0)return
  this.p.hp=Math.max(0,this.p.hp-this.absorbOverheal(this.shield?2:4))
  this.shock=.25
  this.effect('shock',this.p,.32)
  this.sound.tone(820,.18,.14,65)
 }
 updateBleed(dt){
  if(this.save.op===4)this.bleed=0
  if(!this.bleed||!this.p.hp)return
  this.bleedTick-=Math.min(dt,this.bleed)
  this.bleed=Math.max(0,this.bleed-dt)
  if(this.bleed<1e-9)this.bleed=0
  while(this.bleedTick<=1e-9){
   this.p.hp=Math.max(1,this.p.hp-(this.shield?1:2))
   this.bleedTick++
  }
 }
 tick(dt){
  // Subdivide slow frames so dashes, cooldowns and extraction holds keep their timing.
  const span=Math.min(.25,Math.max(0,dt))
  this.frame++
  const n=Math.ceil(span*60)
  for(let i=0;i<n;i++)this.update(span/n,this.frame)
 }
 update(dt,frame){
  if(this.result)return
  const slowed=Math.min(dt,this.slow)
  this.slow-=slowed;dt-=slowed*.75
  this.clock+=dt
  if(this.isRange)this.updateRange(dt)
  const p=this.p,s=this.save
  const enemyDt=dt-.7*Math.min(dt,this.bulletTime)
  for(const k of ['berserk','meleeCool','meleeSwing','empSlow','streakTimer','cool','buff','ultCool','shield','empCooldown','brace','cloak','overdrive','bulletTime','rush']){
   this[k]=this[k]<=dt+1e-9?0:this[k]-dt
  }
  this.updateRewards(dt)
  if(!this.overdrive)this.overheal=0
  for(const k of ['shock','stimTime','dash','roll','hit','noticeTime','gold','hurt','beat','siren','step','confirm'])this[k]=Math.max(0,(this[k]||0)-dt)
  this.shake*=Math.exp(-dt*15);this.recoil=Math.max(0,this.recoil-dt*1.85)
  this.coolShot=this.coolShot>0?this.coolShot-dt:0
  if(this.pump&&(this.pump=Math.max(0,this.pump-dt))===0){
   this.eject(p,'m870');this.sound.play('clipload2',.9,.92)
  }
  if(this.reload&&!this.inserted&&this.reload<=this.reloadTime*.38){
   this.sound.play('clipload2');this.inserted=true
  }
  if(this.reload&&(this.reload=Math.max(0,this.reload-dt))===0){
   const n=Math.min(this.stats.mag-this.mag.ammo,this.mag.reserve)
   this.mag.ammo+=n
   if(!this.isRange)this.mag.reserve-=n
   if(this.empty)this.sound.play('singlebullet1')
  }
  if(this.tap||this.firing||this.aiming)this.holstered=false
  if(this.heal)this.updateHeal(dt)
  const v=this.dash?this.dir:this.vector()
  const sprint=v&&(this.touchSprint||this.keys.has('ShiftLeft')||this.keys.has('ShiftRight'))&&!this.tired&&!this.heal
  this.stamina=this.overdrive?this.buffs.maxStamina:Math.max(0,Math.min(this.buffs.maxStamina,this.stamina+dt*(sprint?-24:16)))
  if(!this.stamina)this.tired=true
  if(this.stamina>25)this.tired=false
  this.moving=!!v
  const aiming=this.aiming&&!sprint&&!this.dash&&!this.reload&&!this.heal
  const adsTime={pistol:.07,smg:.09,ar:.14,shotgun:.16,lmg:.2,dmr:.21}[this.stats.cls]
  this.ads+=((aiming?1:0)-this.ads)*Math.min(1,dt*3/adsTime)
  const heavy=s.op===1&&['shotgun','lmg'].includes(this.stats.cls)
  const boost=this.tb.speedMul*(this.empSlow?.78:1)*(s.chip==='runner'?1.15:1)*(this.cloak?1.25:1)*(this.rush?1.18:1)
  const speed=boost*(this.dash?620:this.heal?90:sprint?355*this.buffs.sprintMul:240*(1-this.ads*(heavy?0:this.stats.cls==='pistol'?.08:.25)))*(s.op===1&&this.buff?1.22:1)*(this.holstered?1.18:1)*(this.stimTime?1.2:1)
  const ramp=this.dash?1:1-Math.exp(-dt/.06)
  this.mx+=((v?.x||0)*speed-this.mx)*ramp
  this.my+=((v?.y||0)*speed-this.my)*ramp
  slide(this.map,p,this.mx*dt,this.my*dt)
  if(this.dash&&this.ghosts&&this.dash<=this.ghosts*.06){
   this.effect('echo',p,.24,{a:p.a,id:this.gun});this.ghosts--
  }
  if(v){
   this.stride+=dt*speed*.061
   if(!this.step){
    this.step=this.dash?.026:sprint?.17:.25;this.effect('dust',p,.34,{a:Math.atan2(-this.my,-this.mx)})
    if(!this.cloak)alert(this,p,(sprint||this.dash?300:180)*(s.op===2?.7:1))
    if(!this.dash)this.sound.tone(90,.06,.04,47)
   }
  }
  // Re-aim after movement on every fixed substep, using this frame's rendered camera.
  if(this.touchAim){
   this.aimPoint={x:p.x+this.touchAim.x*280,y:p.y+this.touchAim.y*280}
  }
  if(this.aimPoint){
   p.a=angle(p,this.aimPoint)
   this.aimDistance=dist(p,this.aimPoint)
  }
  if(this.terminal){
   if(this.clock>=75&&!this.airdrop)this.dropSupply()
   this.updateEvents(dt)
  }
  this.updateAbilities(dt)
  if(this.terminal)this.triggerStorm()
  if(this.projectiles.length)this.updateProjectiles(dt)
  if(this.result)return
  this.updateBleed(dt)
  if(!p.hp)return this.finish(false)
  this.nearby()
  const w=this.stats
  if((this.tap||this.firing&&w.auto)&&this.coolShot<=1e-9&&!this.overlay&&!this.reload&&!this.heal&&!this.dash){
   if(this.mag.ammo||this.berserk){
    if(!this.berserk)this.mag.ammo--
    this.coolShot=(this.firing&&w.auto?this.coolShot:0)+w.rate/(this.overdrive?1.25:1)/(this.berserk?1.2:1)
    this.fire(p,this.gun,p.a)
   }
   else{
    this.sound.play('singlebullet1',.6,1.6,.12);this.coolShot=.3;this.effect('number',p,.5,{str:'EMPTY',vx:0,row:0,color:'#ffb359'})
    if(this.mag.reserve)this.key('KeyR')
    else this.notice('弹药耗尽 · 切换武器','EMPTY · Switch weapon')
   }
  }
  this.tap=false
  for(const u of [p,...this.enemies])if(u.hp){
   const step=u===p?dt:enemyDt
   u.kick=(u.kick||0)*Math.exp(-step*31)
   if(u.flash>0)u.flash-=dt
   if(!u.stun&&(u.vx||u.vy)){
    slide(this.map,u,u.vx*step,u.vy*step)
    u.vx*=Math.exp(-step*14);u.vy*=Math.exp(-step*14)
   }
   if(u!==p)think(this,u,step,dt)
  }
  this.bullets=this.bullets.filter(b=>this.travel(b,b.stats.speed*(b.source===p?dt:enemyDt)))
  const blasts=[]
  this.fx=this.fx.filter(f=>{
   // A flash produced by this frame must be rendered once even on a multi-step tick.
   if(frame&&f.type==='flash'&&f.frame===frame)return true
   f.t-=dt
   if(f.t<=1e-9&&f.type==='grenade'){
    const point={x:f.x+f.dx,y:f.y+f.dy}
    blasts.push({point,f});return false
   }
   if(!this.spatialEffects&&f.t<=0&&f.type==='shell')this.marks.push({type:'shell',hull:f.hull,x:f.x+Math.cos(f.a)*47,y:f.y+Math.sin(f.a)*47,a:f.a})
   return f.t>0
  })
  for(const {point,f} of blasts)this.land(point,f)
  while(this.marks.length>300)this.marks.splice(this.marks.findIndex(m=>m.type!=='scorch'),1)
  this.smoke=this.smoke.filter(b=>{b.radius=Math.min(112,b.radius+dt*160);return (b.t-=dt)>0})
  if(p.hp<32&&!this.beat){this.beat=.85;this.sound.heart()}
  if(this.loot){
   const i=this.loot.g.list.find(i=>!i.known)
   if(i){
    const tier=items[i.id].tier
    i.progress=(i.progress||0)+dt*this.buffs.appraiseMul/appraiseTime(tier)
    if(tier>=4&&i.progress<.5&&!i.pulse){i.pulse=true;this.sound.heart()}
    if(i.progress>=1-1e-9){
     i.progress=1
     i.known=true
     if(tier>=4){this.gold=tier===5?1.45:.72;this.sound.gold()}
     else this.sound.tone(420+tier*190,.16,.1,800+tier*240)
    }
   }
  }
  if(this.isRange)return
  if(this.result)return
  if(this.arena){
   if(!p.hp||this.clock>=this.map.duration)return this.finish(false)
   if(this.breather){
    this.breather-=dt
    if(this.breather<=1e-9)this.spawnRound()
   }else if(this.mode==='blitz'&&!this.enemies.some(u=>u.hp))this.clearRound()
   if(this.cashOut){
    advance(this.ex,this.zone?.id,dt,false,[this.cashOut])
    if(this.ex.done)this.finish(true)
   }
   return
  }
  if(this.guide===1&&this.safe.list.length)this.guide=2
  if(this.guide===2&&this.kills)this.guide=3
  if(this.guide===3&&this.used)this.guide=4
  if(this.guide===4&&this.zone)this.guide=0
  // Boost only hold progress. The powered gate still expires in real time.
  const exit=this.zone?.id
  if(s.op===4&&exit)advance(this.ex,exit,0,false,this.map.exits)
  if(s.op===4&&this.ex.id===exit&&exit)this.ex.progress+=.2*(exit==='B'?Math.min(dt,this.ex.gate):dt)
  advance(this.ex,exit,dt,false,this.map.exits)
  if(this.ex.alarm&&!this.siren){this.sound.alarm();this.siren=.72;alert(this,p,820)}
  if(!p.hp||this.clock>=this.map.duration)this.finish(false)
  else if(this.ex.done)this.finish(true)
 }
}
