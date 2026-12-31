import {augments} from './core/augments.js'
import {fieldOffers} from './core/modes.js'
import {TouchControls} from './game/touch.js'
import {guns} from './core/combat.js'
import {operators} from './core/operators.js'
import {rankInfo,combatPower,talentBonuses,melees} from './core/progression.js'
import {bossArchetypes} from './core/bosses.js'
import {maxArmor} from './core/equipment.js'
import {restore,accessible} from './core/save.js'
import {buffs} from './core/hideout.js'
import {value} from './core/inventory.js'
import {maps,world} from './core/map.js'
import {cash,translate} from './core/i18n.js'
import {Base,$,report,debriefAction,download,toast} from './game/ui.js'
import {chart} from './game/chart.js'
import {preload} from './game/assets.js'
import {createView} from './game/renderer3d.js'
import {Raid} from './game/engine.js'
import {AudioDesk} from './game/audio.js'
import {LootPanel} from './game/loot.js'

const slot='zerosector.v1'
let raw
try{raw=localStorage.getItem(slot)}catch{}
const s=restore(raw)
function persist(){
 try{localStorage.setItem(slot,JSON.stringify(s))}
 catch{toast(translate(s.lang)('无法保存 · 本次仅临时存档','Storage unavailable · session only'))}
}
persist()
const sound=new AudioDesk(s),base=new Base(s,world(s.map)),view=createView($('field3d'),$('hud2d'),$('graphics'))
function showField(visible){
 $('field3d').hidden=$('hud2d').hidden=!visible
}
const touch=new TouchControls($('touch-hud'))
const rangeBar=$('range-bar')
const rangeGun=document.querySelector?.('[data-range="gun"]')
const coarse=window.matchMedia?.('(pointer: coarse)')
const inField=()=>phase==='raid'||phase==='range'
function syncControls(){
 touch.sync(phase,g,s.touchControls,{width:innerWidth,maxTouchPoints:globalThis.navigator?.maxTouchPoints,coarsePointer:coarse?.matches})
 const hidden=phase!=='range'
 if(rangeBar.hidden!==hidden)rangeBar.hidden=hidden
}
function rangeToolbar(){
 const tr=translate(s.lang)
 const options=(key,entries,value)=>{
  const select=document.querySelector?.('[data-range="'+key+'"]')
  if(!select)return
  select.innerHTML=entries.map(([id,name])=>`<option value="${id}">${name}</option>`).join('')
  select.value=value
 }
 options('gun',Object.entries(guns).map(([id,w])=>[id,w.name]),g.gun)
 options('op',operators.map(o=>[o.index,tr(o.zh,o.en)]),g.save.op)
 options('melee',Object.entries(melees).map(([id,w])=>[id,tr(...w.name)]),g.save.melee)
 for(const el of rangeBar.querySelectorAll?.('button')??[]){
  el.textContent=el.dataset.act==='range-reset'?tr('重置靶人 (T)','Reset (T)'):tr('退出靶场 (ESC)','Exit (ESC)')
 }
}
function exitRange(){
 if(phase!=='range')return
 g.release();view.endRange?.();sound.setIntensity(0)
 phase='lobby';g=null
 showField(false);syncControls();base.render()
}
const mouse={x:innerWidth*.74,y:innerHeight*.5}
let g,panel,phase='lobby',previous=0,ready=false,radioStep
const assets=preload().then(()=>ready=true).catch(()=>toast('PNG · '+translate(s.lang)('素材载入失败','Asset loading failed')))
Object.defineProperty(window,'render_game_to_text',{value:()=>JSON.stringify({
 mode:g?.mode??s.mode,wave:g?.wave??0,waveMult:g?.waveMult??1,rushRound:g?.rushRound??0,
 augments:g?.augments??{},draft:g?.draft??null,terminalState:!g?.terminal?null:g.terminal.done?'complete':g.terminal.started?'hacking':'idle',
 hvtActive:!!g?.hvt?.hp,fieldShopOpen:!!g?.fieldShopOpen,bestWave:s.bestWave,bestBossRush:s.bestBossRush,
 inRange:!!g?.isRange,rangeDps:g?.rangeStats?.dps??0,rangePeakDps:g?.rangeStats?.peakDps??0,
 rangeLastTtk:g?.rangeStats?.lastTtk??0,touchControls:s.touchControls,touchVisible:!!($('touch-hud')&&!$('touch-hud').hidden),
 xp:s.xp,level:rankInfo(s.xp).level,combatPower:combatPower(s),talents:s.talents,melee:g?.isRange?g.save.melee:s.melee,ownedMelees:s.ownedMelees,
 ownedGuns:s.ownedGuns,mastery:s.mastery,cratePity:s.cratePity,bountyEarned:g?.bountyEarned??0,streak:g?.streakCount??0,nextStage:g?.result?.nextStage??null,
 bossArchetype:g?.bossArchetype??bossArchetypes[s.map],
 ultReady:!!g&&!g.ultCool,cloaked:!!g?.cloak,ultCool:g?.ultCool??0,cloak:g?.cloak??0,bulletTime:g?.bulletTime??0,overdrive:g?.overdrive??0,
 helmet:g?.save.helmet??s.helmet,chestRig:g?.save.rig??s.rig,chip:s.chip,maxArmor:g&&!g.result?g.maxArmor:maxArmor(s),
 phase,op:g?.isRange?g.save.op:s.op,parts:s.parts,quest:s.quest,holstered:!!g?.holstered,meleeSwing:g?.meleeSwing??0,bleed:g?.bleed??0,
 storm:g?.stormState??'clear',sheltered:!!g?.sheltered,airdropActive:!!g?.airdrop?.g.list.length,corpseActive:!!g?.corpse?.corpseGear,
 mapStage:g?.map.stage??maps[s.map].stage,unlocked:s.unlocked,clearedCount:s.cleared.length,freeSelect:s.freeSelect,
 mapId:g?.map.id??s.map,mapCode:g?.map.code??maps[s.map].code,hp:g?.p.hp??buffs(s).maxHp+talentBonuses(s).bonusHp,armor:g?.p.armor??s.ap,ammo:g?.mag.ammo??0,reserveAmmo:g?.mag.reserve??0,
 weaponId:g?.gun??s.gun,kills:g?.kills??0,backpackValue:g?value(g.pack):0,safeBoxValue:g?value(g.safe):0,
 safeBoxCount:g?.safe.list.length??0,extractProgress:g?.ex.progress??0,leverPulled:!!g?.ex.leverPulled,
 lootOpen:!!g?.loot,enemiesAlive:g?.enemies.filter(u=>u.hp).length??0,credits:s.credits,lang:s.lang
})})
function resize(){
 view?.resize();syncControls()
 if(phase==='lobby')base.resize()
}
function start(replay=false,range=false){
 if(inField()||!view||view.lost||!range&&!accessible(s,s.map))return
 if(!ready){assets.then(()=>{if(ready&&!inField())start(replay,range)});return}
 phase=range?'range':'raid';sound.setIntensity(1);base.show(null)
 $('base').hidden=true;$('base').replaceChildren();showField(true)
 radioStep=-1
 if(!range){s.raids++;if(replay)s.tutorial=true}
 g=new Raid(s,sound,{range});view.lx=view.ly=0;view.screen=view.prompt=null
 view.begin?.(g);view.death=0
 if(range)rangeToolbar()
 else{s.tutorial=g.save.tutorial=false;persist()}
 syncControls()
 if(range||g.touchVisible)g.touchAim={x:1,y:0}
 mouse.x=innerWidth*.74;mouse.y=innerHeight*.5
 previous=performance.now()
 sync()
}
function raidControls(tr){
 const draft=$('draft-bar'),shop=$('field-shop'),toggle=$('supply-toggle')
 const live=phase==='raid'&&!g.result
 draft.hidden=!live||!g.draft
 if(!draft.hidden&&draft.cards!==g.draft){
  draft.cards=g.draft
  draft.innerHTML=g.draft.map((id,i)=>{
   const {icon,zh,en,effect}=augments[id],lv=g.augments[id]||0
   return `<button data-act="augment:${i}"><kbd>${6+i}</kbd> ${icon} ${zh}<b>Lv.${lv}→${lv+1}</b><strong>${en}</strong><small>${tr(...effect)}</small></button>`
  }).join('')
 }
 toggle.hidden=!live||g.overlay
 const label='B · '+tr('战地补给','Field shop')
 if(!toggle.hidden&&toggle.textContent!==label)toggle.textContent=label
 shop.hidden=!live||!g.fieldShopOpen
 const balance=s.lang+g.bountyEarned
 if(!shop.hidden&&shop.balance!==balance){
  shop.balance=balance
  shop.innerHTML='<strong>'+tr('局内赏金','Raid bounty')+' '+cash(g.bountyEarned)+'</strong>'+
   Object.entries(fieldOffers).map(([id,o])=>`<button data-act="supply:${id}" ${g.bountyEarned<o.price?'disabled':''}>${tr(o.zh,o.en)}<b>${cash(o.price)}</b></button>`).join('')
 }
}
function sync(){
 syncControls()
 if(g.isRange&&rangeGun&&rangeGun.value!==g.gun)rangeGun.value=g.gun
 const t=translate(s.lang)
 raidControls(t)
 if(!g.loot&&panel){panel.cancel();panel=null}
 const live=inField()
 $('overlay').hidden=!live||!g.overlay
 if(!live||!g.overlay){
  if($('overlay').firstChild)$('overlay').replaceChildren()
 }else if(g.loot){
  if(!panel){
   panel=new LootPanel(g)
   if(g.loot.type==='boss')$('sum-box').previousSibling.textContent=t(...g.map.bossName)
  }
  panel.paint()
 }else if(g.fullMap){
  if(!$('bigmap'))$('overlay').innerHTML=`<article class="map"><div class="cap">${t('战术地图','Tactical map')} · ${g.map.code} ${t(g.map.zh,g.map.en)}<button data-act="interact">M　×</button></div><canvas id="bigmap"></canvas><small>A　${t('常规 6秒','Hold 6s')}　　 B　${t('拉闸 4秒','Power 4s')}　　 C　${t('丢包 3秒','Drop pack 3s')}</small></article>`
  if(g.arena){
   const tip=$('overlay').querySelector?.('small')
   if(tip)tip.textContent=g.wave?t('清除波次后返回空降区 · 按 F 锁利','Clear a wave and press F at insertion'):t('连续击破三位首领','Defeat three bosses')
  }
  const pins=g.arena?[]:[...g.map.exits]
  if(g.cashOut)pins.push({...g.cashOut,zh:'撤离锁利',en:'Cash out'})
  if(g.terminal&&!g.terminal.done)pins.push({...g.terminal,id:'🔒',zh:'破解终端',en:'Hack'})
  if(g.hvt?.hp)pins.push({x:g.hvt.x,y:g.hvt.y,id:'👑',zh:'黄金运输官',en:'HVT'})
  pins.push({...g.fieldShop,id:'🛒',zh:'战地补给',en:'Field shop'})
  chart($('bigmap'),{...g.map,exits:pins},s.lang,g)
 }
 const radio=$('radio')
 radio.hidden=!live||!g.guide||g.draft||g.overlay||!!g.killBanner
 if(!radio.hidden&&radioStep!==g.guide){
  radioStep=g.guide
  radio.firstElementChild.textContent='0'+g.guide+' / 04　'+[
   '',t('WASD 移动 · F 搜箱，拖入安全箱','WASD move · F search · Drag to safe'),
   t('瞄准哨兵 · 按住左键开火','Aim at patrol · Hold left click'),
   t('按 Q 启动干员技能','Press Q for your ability'),
   t('M 查看地图 · 前往绿烟撤离','M map · Reach the green flare')
  ][g.guide]
  radio.lastElementChild.textContent=t('跳过','Skip')
 }
 const prompt=$('prompt')
 const drop=g.confirmDrop
 prompt.hidden=!live||g.overlay||(!g.near&&!drop)
 if(!prompt.hidden){
  const text='F　'+g.promptLabel(t)
  const [x,y]=view.prompt||view.screen||view.anchor(g.p)
  // Keep an accessible button exactly over the canvas badge for pointer input.
  prompt.classList.toggle('projected',!!view.prompt)
  prompt.style.width=view.prompt?view.prompt[2]+'px':''
  prompt.style.left=(view.prompt?x:Math.max(165,Math.min(innerWidth-165,x)))+'px'
  prompt.style.top=(view.prompt?y-18:y>innerHeight-195?y-85:y+62)+'px'
  if(prompt.textContent!==text)prompt.textContent=text
 }
}
function aim(){if(!view.lost)view.aim(g,mouse)}
function selectSector(id){
 s.map=id
 base.map=world(id)
 base.actTab=base.map.act-1
}
function debrief(){
 phase='debrief'
 const {success,nextStage}=g.result
 if(success&&nextStage&&accessible(s,nextStage))selectSector(nextStage)
 persist();showField(false);sync();report(g)
}
function tick(now){
 if(phase==='lobby'&&ready&&now-previous>50){base.resize();previous=now}
 if(inField()){
  if(view.lost){previous=now;touch.release();g.release();requestAnimationFrame(tick);return}
  const dt=Math.max(0,(now-previous)/1000)
  view.camera(g,mouse,dt)
  g.tick(dt)
  sound.setIntensity(g.result?0:g.musicIntensity())
  previous=now
  if(g.result&&!g.p.hp&&view.begin&&view.death<.51){
   view.death+=Math.min(dt,.06);view.draw(g,mouse,view.death)
  }else if(g.result){
   debrief()
  }else{
   view.draw(g,mouse);sync()
  }
 }
 requestAnimationFrame(tick)
}
document.addEventListener('pointerdown',e=>{
 sound.start()
 if(!view?.lost&&touch.down(e))sync()
})
document.addEventListener('click',e=>{
 const btn=e.target.closest('[data-act]')
 if(!btn||btn.disabled)return
 const k=btn.dataset.act
 sound.start()
 if(k==='range'&&phase==='lobby')return start(false,true)
 if(phase==='range'){
  if(k==='range-exit')return exitRange()
  if(k==='range-reset')return g.resetRangeTargets()
  return
 }
 if(k==='start'||k==='replay')return start(k==='replay')
 if(phase==='debrief'){
  const r=g.result
  if(k==='replay-stage'||k==='deploy-next'&&r.success&&accessible(s,r.nextStage)){
   selectSector(k==='replay-stage'?g.map.id:r.nextStage)
   persist()
   return start(false)
  }
  if(k==='back'||k==='next'&&r.nextStage){
   g=null;phase='lobby';base.tab='deploy';selectSector(s.map);base.render();return
  }
  const powerBefore=combatPower(s)
  if(debriefAction(g,k)){
   persist();report(g,combatPower(s)-powerBefore)
   sound.tone(680,.16,.1,1240)
   sound.tone(1260,.16,.085,1820,.09)
   return
  }
 }
 if(k==='export')return download(g)
 if(phase==='raid'){
  if(k.startsWith('augment:'))g.pickAugment(Number(k.slice(8)))
  if(k==='supply')g.key('KeyB')
  if(k.startsWith('supply:'))g.buyField(k.slice(7))
  if(k==='skip')g.guide=0
  if(k==='interact')g.key('KeyF')
  if(k==='rotate')panel?.rotate()
  if(k==='all')panel?.all()
  if(k==='take')panel?.quick()
  if(k==='drop')panel?.drop()
  sync();return
 }
 if(phase==='lobby'){
  if(k.startsWith('spin:')){
   if(base.spin(k.slice(5),sound))persist()
   return
  }
  base.act(k);sound.mix();persist()
  sound.tone(750,.065,.07,1120)
 }
})
function selectControl({target}){
 const {dataset,value}=target
 if(phase==='lobby'&&dataset.pref==='touchControls'){
  if(s.touchControls!==value&&['auto','on','off'].includes(value)){s.touchControls=value;persist()}
 }
 if(phase!=='range')return
 if(dataset.range==='gun'&&value!==g.gun)g.switchRangeGun(value)
 if(dataset.range==='op'&&Number(value)!==g.save.op)g.switchRangeOp(Number(value))
 if(dataset.range==='melee'&&value!==g.save.melee)g.switchRangeMelee(value)
}
document.addEventListener('change',e=>{
 selectControl(e)
 if(e.target.dataset.range)e.target.blur?.()
})
document.addEventListener('input',e=>{
 const key=e.target.dataset.pref
 if(key==='touchControls'||e.target.dataset.range)return selectControl(e)
 if(phase!=='lobby')return
 if(!['music','sfx','reduce','freeSelect'].includes(key))return
 s[key]=key==='reduce'||key==='freeSelect'?e.target.checked:Number(e.target.value)
 if(key==='freeSelect'){
  if(!accessible(s,s.map))base.act('map:dam')
  else base.render()
 }
 sound.start();sound.mix();persist()
})
document.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey)return
 if(!e.repeat)sound.start()
 if(phase==='range'&&e.code==='Escape'){e.preventDefault();return exitRange()}
 if(phase==='range'&&e.target?.tagName==='SELECT'&&e.code!=='KeyT')return
 if(!inField()){
  if(e.code==='Escape'&&base.modal)base.show(null)
  if(e.repeat&&(e.code==='Space'||e.code==='Enter'))e.preventDefault()
  return
 }
 e.preventDefault()
 if(e.repeat||view.lost)return
 if(!g.overlay&&(e.code==='KeyV'||e.code==='KeyQ'||e.code==='KeyX'))aim()
 if(panel&&e.code==='KeyR')panel.rotate()
 else if(panel&&e.code==='KeyX')panel.drop()
 else g.key(e.key==='3'&&e.code!=='Numpad3'?'Digit3':e.code)
 sync()
})
document.addEventListener('keyup',e=>g?.keys.delete(e.code))
document.addEventListener('pointermove',e=>{
 if(!inField()||touch.move(e))return
 if(g.overlay)panel?.dragMove(e)
 else if(e.pointerType!=='touch'&&!e.target?.closest?.('#range-bar,#touch-hud,#draft-bar,#field-shop,#supply-toggle')){g.touchAim=null;g.aimPoint=null;mouse.x=e.clientX;mouse.y=e.clientY;aim()}
})
$('field3d').addEventListener('pointerdown',e=>{
 if(view.lost||!inField()||g.overlay||g.touchVisible&&e.pointerType==='touch')return
 g.touchAim=null;g.aimPoint=null
 if(e.button===0||e.button===2)g.holstered=false
 if(e.button===2)g.aiming=true
 if(e.button===0){
  g.cancelHeal()
  mouse.x=e.clientX;mouse.y=e.clientY;aim();g.firing=g.tap=true
 }
})
document.addEventListener('pointerup',e=>{
 if(touch.up(e))return
 if(g&&e.button===0&&(e.pointerType!=='touch'||!g.touchVisible))g.firing=false
 if(g&&e.button===2)g.aiming=false
 panel?.up(e)
})
document.addEventListener('pointercancel',e=>touch.up(e))
document.addEventListener('lostpointercapture',e=>touch.up(e))
document.addEventListener('contextmenu',e=>e.preventDefault())
window.addEventListener('blur',()=>{touch.release();g?.release();panel?.cancel()})
window.addEventListener('resize',resize)
window.addEventListener('pagehide',()=>{
 if(phase==='range')return exitRange()
 if(phase==='raid'){
  if(!g.result)g.finish(false)
  sound.setIntensity(0);debrief()
 }
})
base.render();resize();requestAnimationFrame(tick)
