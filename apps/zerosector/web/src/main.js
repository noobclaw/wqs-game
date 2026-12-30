import {maxArmor} from './core/equipment.js'
import {restore,accessible} from './core/save.js'
import {buffs} from './core/hideout.js'
import {value} from './core/inventory.js'
import {maps,world} from './core/map.js'
import {names,translate} from './core/i18n.js'
import {Base,$,report,download,toast} from './game/ui.js'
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
const mouse={x:innerWidth*.74,y:innerHeight*.5}
let g,panel,phase='lobby',previous=0,ready=false,radioStep
const assets=preload().then(()=>ready=true).catch(()=>toast('PNG · '+translate(s.lang)('素材载入失败','Asset loading failed')))
Object.defineProperty(window,'render_game_to_text',{value:()=>JSON.stringify({
 ultReady:!!g&&!g.ultCool,cloaked:!!g?.cloak,ultCool:g?.ultCool??0,cloak:g?.cloak??0,bulletTime:g?.bulletTime??0,overdrive:g?.overdrive??0,
 helmet:s.helmet,chestRig:s.rig,chip:s.chip,maxArmor:g&&!g.result?g.maxArmor:maxArmor(s),
 phase,op:s.op,parts:s.parts,quest:s.quest,holstered:!!g?.holstered,bleed:g?.bleed??0,
 storm:g?.stormState??'clear',sheltered:!!g?.sheltered,airdropActive:!!g?.airdrop?.g.list.length,corpseActive:!!g?.corpse?.corpseGear,
 mapStage:g?.map.stage??maps[s.map].stage,unlocked:s.unlocked,clearedCount:s.cleared.length,freeSelect:s.freeSelect,
 mapId:g?.map.id??s.map,mapCode:g?.map.code??maps[s.map].code,hp:g?.p.hp??buffs(s).maxHp,armor:g?.p.armor??s.ap,ammo:g?.mag.ammo??0,reserveAmmo:g?.mag.reserve??0,
 weaponId:g?.gun??s.gun,kills:g?.kills??0,backpackValue:g?value(g.pack):0,safeBoxValue:g?value(g.safe):0,
 safeBoxCount:g?.safe.list.length??0,extractProgress:g?.ex.progress??0,leverPulled:!!g?.ex.leverPulled,
 lootOpen:!!g?.loot,enemiesAlive:g?.enemies.filter(u=>u.hp).length??0,credits:s.credits,lang:s.lang
})})
function resize(){
 view?.resize()
 if(phase==='lobby')base.resize()
}
function start(replay=false){
 if(!view||view.lost||!accessible(s,s.map))return
 if(!ready){assets.then(()=>{if(ready&&phase!=='raid')start(replay)});return}
 phase='raid';sound.setIntensity(1);base.show(null)
 $('base').hidden=true;$('base').replaceChildren();showField(true)
 radioStep=-1;s.raids++
 if(replay)s.tutorial=true
 g=new Raid(s,sound);view.lx=view.ly=0;view.screen=view.prompt=null
 view.begin?.(g);view.death=0
 s.tutorial=false
 persist()
 mouse.x=innerWidth*.74;mouse.y=innerHeight*.5
 previous=performance.now()
 sync()
}
function sync(){
 const t=translate(s.lang)
 if(!g.loot&&panel){panel.cancel();panel=null}
 const live=phase==='raid'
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
  chart($('bigmap'),g.map,s.lang,g)
 }
 const radio=$('radio')
 radio.hidden=!live||!g.guide||g.overlay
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
  const text='F　'+(drop?t('确认丢弃主背包并撤离','Confirm pack loss & extract'):g.near===g.map.lever?t('拉闸 · B','Power B'):t(...(g.near.type==='boss'?g.map.bossName:names[g.near.type])))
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
function tick(now){
 if(phase==='lobby'&&ready&&now-previous>50){base.resize();previous=now}
 if(phase==='raid'){
  if(view.lost){previous=now;g.release();requestAnimationFrame(tick);return}
  const dt=Math.max(0,(now-previous)/1000)
  view.camera(g,mouse,dt)
  g.tick(dt)
  sound.setIntensity(g.result?0:g.musicIntensity())
  previous=now
  if(g.result&&!g.p.hp&&view.begin&&view.death<.51){
   view.death+=Math.min(dt,.06);view.draw(g,mouse,view.death)
  }else if(g.result){
   phase='debrief';persist();showField(false);sync();report(g)
  }else{
   view.draw(g,mouse);sync()
  }
 }
 requestAnimationFrame(tick)
}
document.addEventListener('pointerdown',()=>sound.start())
document.addEventListener('click',e=>{
 const btn=e.target.closest('[data-act]')
 if(!btn||btn.disabled)return
 const k=btn.dataset.act
 sound.start()
 if(k==='start'||k==='replay')return start(k==='replay')
 if(k==='next'&&phase==='debrief'&&g.result.nextSector){
  const id=g.result.nextSector
  g=null;phase='lobby';base.tab='deploy';base.act('map:'+id);persist();return
 }
 if(k==='back'){g=null;phase='lobby';base.tab='deploy';base.actTab=base.map.act-1;base.render();return}
 if(k==='export')return download(g)
 if(phase==='raid'){
  if(k==='skip')g.guide=0
  if(k==='interact')g.key('KeyF')
  if(k==='rotate')panel?.rotate()
  if(k==='all')panel?.all()
  if(k==='take')panel?.quick()
  if(k==='drop')panel?.drop()
  sync();return
 }
 if(phase==='lobby'){
  base.act(k);sound.mix();persist()
  sound.tone(750,.065,.07,1120)
 }
})
document.addEventListener('input',e=>{
 const key=e.target.dataset.pref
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
 if(phase!=='raid'){
  if(e.code==='Escape'&&base.modal)base.show(null)
  if(e.repeat&&(e.code==='Space'||e.code==='Enter'))e.preventDefault()
  return
 }
 e.preventDefault()
 if(e.repeat||view.lost)return
 if(!g.overlay&&(e.code==='KeyV'||e.code==='KeyQ'))aim()
 if(panel&&e.code==='KeyR')panel.rotate()
 else if(panel&&e.code==='KeyX')panel.drop()
 else g.key(e.key==='3'&&e.code!=='Numpad3'?'Digit3':e.code)
 sync()
})
document.addEventListener('keyup',e=>g?.keys.delete(e.code))
document.addEventListener('pointermove',e=>{
 if(phase!=='raid')return
 if(g.overlay)panel?.dragMove(e)
 else {mouse.x=e.clientX;mouse.y=e.clientY;aim()}
})
$('field3d').addEventListener('pointerdown',e=>{
 if(view.lost)return
 if((e.button===0||e.button===2)&&phase==='raid'&&!g.overlay)g.holstered=false
 if(e.button===2&&phase==='raid'&&!g.overlay)g.aiming=true
 if(e.button===0&&phase==='raid'&&!g.overlay){
  g.cancelHeal()
  mouse.x=e.clientX;mouse.y=e.clientY;aim();g.firing=g.tap=true
 }
})
document.addEventListener('pointerup',e=>{if(g&&e.button===0)g.firing=false;if(g&&e.button===2)g.aiming=false;panel?.up(e)})
document.addEventListener('contextmenu',e=>e.preventDefault())
window.addEventListener('blur',()=>{g?.release();panel?.cancel()})
window.addEventListener('resize',resize)
window.addEventListener('pagehide',()=>{if(phase==='raid'){if(!g.result)g.finish(false);sound.setIntensity(0);phase='debrief';persist();sync();showField(false);report(g)}})
base.render();resize();requestAnimationFrame(tick)
