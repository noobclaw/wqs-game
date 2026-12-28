import {SandEngine,tools,COST,shapes,width,W,H} from './engine/sandEngine.js'
import {dailyLevel,levels} from './engine/levels.js'
import {names,locales} from './engine/i18n.js'
import {audio,flow,tap,chord,sfx} from './engine/audio.js'
import {card} from './engine/shareCard.js'
import {palettes,painter,effects} from './engine/paint.js'
import {bottle,scenes} from './engine/gallery.js'
import {record,streak,utcDay,load,save,hasLevel,hasTheme,entitlement,reviewAllowed,PRIVACY} from './engine/storage.js'
const $=q=>document.querySelector(q),main=$('main'),overlay=$('#overlay')
// Some WebKit origins deny access even when merely reading localStorage.
let storage
try{storage=window.localStorage}catch{}
const iosStore=window.webkit?.messageHandlers?.sanddrift
if(iosStore){
 storage={
  getItem:()=>window.sandProgress,
  setItem:(_,data)=>native('save',data)
 }
}
const s=load(storage)
const persist=()=>save(storage,s)
const chaptersKeys=['dunes','barriers','ice','gates','prisms']
let fx,newArt=[],nativeActive=true,ending=0
let t,p,screen,g,draw,last=0,paused=false,dialog='',selected=-1,drag=null,aim=48
let background=document.hidden,lesson=0,returnTo,seed,archive=false,final,oldBest,theme,chapter=s.isPro?Math.min(5,Math.ceil(s.unlockedLevels/20)):1
let price='',error='',busy=false,retry='price'
const paths={
 magnet:'M4 4H9V14A3 3 0 0 0 15 14V4H20V14A8 8 0 0 1 4 14ZM4 9H9M15 9H20',
 vortex:'M21 8C17 -1 2 2 3 13C4 24 19 24 21 14C22 6 11 3 8 10C5 17 15 20 16 13C16 10 12 10 12 12',
 leveler:'M3 19H21M4 14H20M12 3V10M7 6L12 11L17 6',
 gallery:'M8 3H16M9 3V8Q4 11 4 14V18Q4 21 7 21H17Q20 21 20 18V14Q20 11 15 8V3M5 15Q10 12 13 15T20 15',
 daily:'M12 3V1M12 23V21M3 12H1M21 12H23M4 4L6 6M18 18L20 20M4 20L6 18M18 6L20 4M18 12A6 6 0 1 1 6 12A6 6 0 1 1 18 12',

 home:'M2 11L12 2L22 11H20V21H15V14H9V21H4V11Z',
 undo:'M9 4L3 10L9 16M3 10Q21 8 21 20',
 restart:'M3 4V10H9M3 10A9 9 0 1 1 4 17',
 settings:'M12 1V4M12 20V23M1 12H4M20 12H23M4 4L6 6M18 18L20 20M4 20L6 18M18 6L20 4M20 12A8 8 0 1 1 4 12A8 8 0 1 1 20 12M15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12',
 lock:'M7 11V7A5 5 0 0 1 17 7V11M5 11H19V21H5ZM12 15V17',back:'M5 5L19 19M19 5L5 19'
}
const icon=k=>`<svg viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`
const button=(id,txt,cls='')=>`<button id="${id}" class="${cls}">${txt}</button>`
const round=(id,key=id,extra='')=>`<button id="${id}" aria-label="${t[key]}" class="round">${paths[key]?icon(key):'?'}${extra}</button>`
const row=(id,key,extra='›')=>button(id,`${t[key]}<em>${extra}</em>`,'row')
const toggle=k=>`<div class="switch ${s[k]?'on':''}"></div>`
const undoText=()=>s.isPro?'∞':3
const number=n=>n.toLocaleString(s.language)
function apply(){
 t=locales[s.language];p=palettes[s.theme];document.documentElement.lang=s.language
 document.documentElement.classList.toggle('reduced',s.reduced)
 document.documentElement.style.setProperty('--shell',p[1]);persist()
}
function native(action,data=''){
 const ios=window.webkit?.messageHandlers?.sanddrift
 if(ios)ios.postMessage({action,data})
 else if(window.SandDrift)window.SandDrift.send(action,data)
 else return false
 return true
}
let echo
function haptic(k){
 clearTimeout(echo)
 if(!s.haptics||background)return
 if(k!=='heavy')return native(k)
 // Both native shells support light and medium. A double impact gives
 // shatters and Aurora chains a distinct third weight on either platform.
 const gameAtImpact=g
 if(native('medium'))echo=setTimeout(()=>{
  if(s.haptics&&!background&&screen==='game'&&g===gameAtImpact)native('light')
 },72)
}
function close(){
 main.inert=false
 overlay.innerHTML='';dialog='';paused=false;last=0
}
function page(id,html){
 close();screen=id;flow(0)
 main.innerHTML=`<div id="${id}" class="page">${html}</div>`
 window.scrollTo(0,0)
}
function home(){
 lesson=0
 const seals=p.slice(3).map((c,i)=>`<span class="seal ${i===chapter-1?'chosen':''}" style="--c:${c}">${i&&!s.isPro?icon('lock'):i+1}</span>`).join('')
 const stones=p.slice(3).map((c,i)=>`<span class="pebble ${s.theme===i?'chosen':''}" style="--c:${c}"></span>`).join('')
 page('home',`<header><h1>SandDrift</h1>${round('help','tutorial')}${round('settings')}</header>
 <div class="frame"><canvas id="hero" width="1000" height="678"></canvas><div id="badge">${t.calm}</div></div>
 ${button('play',`<b>▶</b><span>${t.play}<small>${t.best}　${number(s.bestScore)}</small></span><i>↶ ${undoText()} ${t.undo}</i>`,'primary flex')}
 ${button('chapters',`<div class="flex"><strong>${t.puzzle}</strong><em>${s.completed.length} / 100　›</em></div><div class="flex">${seals}</div>`,'panel')}
 <div class="destinations">${button('gallery',icon('gallery')+t.gallery+'<small>'+s.gallery.length+' / 10</small>','panel')}${button('daily',icon('daily')+t.daily+(s.isPro?'<small>★ '+streak(s)+'</small>':icon('lock')),'panel')}</div>
 ${button('palette',`<div class="flex"><span class="label">${t.palette}</span>${t['theme'+s.theme]}　›</div><div class="panel flex">${stones}</div>`)}`)
 const c=$('#hero'),ctx=c.getContext('2d'),img=new Image()
 img.onload=()=>{
  function animate(ms){
   if(!c.isConnected)return
   if(s.reduced||(!paused&&!background)){
    ctx.drawImage(img,0,0)
    for(let i=0;i<82;i++){
     const r=(i*37+ms*.15)%150
     ctx.fillStyle=p[3+i%2]+'af';ctx.fillRect(330+Math.sin(i*47+r*.01)*(23+r*.42),159+r,4,4)
    }
   }
   if(!s.reduced)requestAnimationFrame(animate)
  }
  requestAnimationFrame(animate)
 }
 img.src='art/coast.png'
}
function settings(){
 page('settingsPage',`<header><h1>${t.settings}</h1>${round('back')}</header>
 <div class="rows panel"><strong>${t.language}</strong><div id="languages">${Object.entries(names).map(([id,label])=>button('lang-'+id,label,id===s.language?'active':'')).join('')}</div>
 ${row('privacy','privacy',PRIVACY+'　›')}${row('music','music',toggle('music'))}
 ${row('track','track',s.track?t.coast:t.wind)}${row('sound','sound',toggle('sound'))}
 ${row('colorblind','colorblind',toggle('colorblind'))}${row('reduced','reduced',toggle('reduced'))}${row('haptics','haptic',toggle('haptics'))}
 ${row('palette','palette',t['theme'+s.theme]+'　›')}${row('help','tutorial')}${row('settingsRestore','restore')}</div>
 ${s.isPro?'':button('unlock',t.pro,'primary')}${button('daily',t.daily+(s.isPro?'':'　'+icon('lock')),'panel')}`)
}
function sheet(id,html){
 dialog=id;paused=true;main.inert=true;flow(0)
 overlay.innerHTML=`<div class="sheet" id="${id}">${round('close','back')}${html}</div>`
}
function showThemes(){
 sheet('colors',`<h2>${screen==='summary'?t.themes:t.palette}</h2>`+palettes.map(([name,,,color],i)=>
 button('theme-'+i,`<span class="pebble" style="--c:${color}"></span> ${t['theme'+i]}${hasTheme(s,i)?'›':icon('lock')}`,'row')).join(''))
}
function chapters(){
 const levelsHere=levels.filter(l=>l.chapter===chapter)
 sheet('puzzles',`<h2>${t.puzzle}</h2><div class="flex">${p.slice(3).map((c,i)=>button('chapter-'+(i+1),i&&!s.isPro?icon('lock'):i+1,'seal '+(i+1===chapter?'chosen':'')).replace('class=',`style="--c:${c}" class=`)).join('')}</div>
 <strong>${t[chaptersKeys[chapter-1]]}</strong><small>${t['hint'+chapter]}</small>
 <div class="levels">${levelsHere.map(l=>button('level-'+l.id,l.id,'panel'+(s.completed.includes(l.id)?' solved':''))).join('')}</div>${button('puzzleDaily',t.daily)}`)
}
function gallery(){
 const requirement=id=>id<=5?t.puzzle+' '+id*20:id<=8?t.chain+' ×'+(id-4):t.chains+' '+s.chains+' / '+(id===9?5:12)
 page('collection',`<header><h1>${t.gallery}</h1><em>${s.gallery.length}/10</em>${round('leave','back')}</header>
 <div class="collection">${scenes.map((_,i)=>{
  const id=i+1,open=s.gallery.includes(id)
  return `<button id="art-${id}" class="${open?'collected':'locked'}" ${open?'':'disabled'}><canvas></canvas><small>${open?'✦ '+String(id).padStart(2,'0'):icon('lock')+requirement(id)}</small></button>`
 }).join('')}</div>`)
 scenes.forEach((_,i)=>bottle($('#art-'+(i+1)+' canvas'),i+1,280))
}
function daily(){
 if(!s.isPro)return paywall()
 let dates=''
 const today=utcDay(),run=streak(s,today)
 for(let i=0;i<30;i++){
  const day=today-i
  dates+=button('date-'+day,new Date(day*86400000).toISOString().slice(0,10)+(s.dailyDone.includes(day)?' ★':''),'panel')
 }
 sheet('archive','<h2>'+t.daily+'</h2><em>'+t.streak+' · '+run+' '+[1,3,7,14,30].map(d=>run>=d?'★':'☆').join('')+'</em>'+dates)
}
function store(action){
 if(busy)return
 busy=true;retry=action;error='';payContent()
 if(!native(action))window.sandStore({error:'offline'})
}
function paywall(){
 error='';payContent()
 if(!price)store('price')
}
function payContent(){
 const banner=error?`<div class="error flex">${t[error]||t.offline}${error==='offline'?button('retry',t.retry):''}</div>`:''
 sheet('paywall',`<img src="art/emblem.png" alt=""><h2>${t.pro}</h2>
 ${['more','unlimited','colors','once'].map(k=>'<div class="check">'+t[k]+'</div>').join('')}
 <small>${t.daily} · ${t.themes}</small>${banner}
 ${button('buy',busy?'…':price ? t.buy+' · '+price : t.buy,'primary')}${button('restore',t.restore)}`)
 $('#buy').disabled=$('#restore').disabled=busy
}
window.sandStore=msg=>{
 if(msg.update&&!msg.verified&&!msg.revoked)return
 if(msg.update&&msg.revoked&&!s.isPro)return
 if(typeof msg.price==='string')price=msg.price.replaceAll('&','&amp;').replaceAll('<','&lt;')
 if(!msg.update)busy=false
 error=msg.error||''
 entitlement(s,msg);apply()
 if(g)g.pro=s.isPro
 if(!s.isPro&&chapter>1)chapter=1
 if(msg.revoked&&!s.isPro){
  if(dialog==='archive'||dialog==='puzzles'||(screen==='summary'&&dialog==='colors'))close()
  if(fromGame&&screen==='settingsPage'&&(archive||(g?.level&&!g.level.free)))fromGame=false
 }
 if(screen==='home'&&!dialog)home()
 else if(screen==='settingsPage'&&!dialog)settings()
 else if(screen==='game'&&msg.revoked&&((g.level&&!g.level.free)||archive)&&!lesson)home()
 else if(screen==='game')hud()
 if(s.isPro&&dialog==='paywall'){
  close()
  if(screen==='home')home()
  if(screen==='settingsPage')settings()
  if(screen==='game')hud()
 }else if(!msg.update&&dialog==='paywall')payContent()
}
function pieceHTML(piece,unit){
 if(!piece)return ''
 return `<div class="piece" style="--c:${p[+piece[1]+2]};--u:${unit}px">${shapes[piece[0]].map(([x,y])=>`<i class="block ${s.colorblind?'mineral'+piece[1]:''}" style="grid-area:${y+1}/${x+1}"></i>`).join('')}</div>`
}
function trayUnit(piece){
 return Math.min(innerWidth*.061,innerHeight*.047,piece&&width(piece)===32?18:25)
}
function tray(){
 $('#tray').innerHTML=g.tray.map((piece,i)=>button('slot-'+i,pieceHTML(piece,trayUnit(piece)),'slot'+(i===selected?' chosen':''))).join('')
}
function hud(){
 const metric=(label,value)=>`<div class="metric"><span class="label">${label}</span><b>${value}</b></div>`
 $('#metrics').innerHTML=g.level?metric(t.goal,g.clears+' / '+g.level.targetBridges)+metric(t.moves,g.level.queue.length-g.moves):metric(t.score,number(g.score))+metric(t.best,number(s.bestScore))
 $('#energy').value=g.energy
 $('#charge').textContent=g.energy+'%  ·  '+Math.floor(g.energy/COST)+'×'
 for(const key of tools)$('#'+key).disabled=!g.canUse(key)
 $('#undo span').textContent=g.pro?'∞':g.undoRemaining
}
function game(){
 ending=0
 page('game',`<header>${round('pause','home')}<div id="metrics" class="flex"></div>${round('undo','undo','<span></span>')}${round('restart')}</header>
 <div class="frame" id="well"><canvas id="board" width="384" height="576"></canvas><canvas id="fx" width="384" height="576"></canvas>
 ${g.level&&!lesson?`<div class="location">${archive?t.daily:t[chaptersKeys[g.level.chapter-1]]} · ${g.level.id}</div>`:''}</div>
 <div id="tools"><div class="meter"><span>${t.energy}</span><progress id="energy" max="100"></progress><span id="charge"></span></div>
 <div class="flex">${tools.map(k=>button(k,icon(k)+t[k],'panel')).join('')}</div></div>
 <div id="tray" class="panel"></div>`)
 draw=painter($('#board'),p,s.colorblind,s.reduced)
 fx=effects($('#fx'),s.reduced)
 selected=-1;drag=null;tray();hud();draw(g)
 if(lesson)guide()
}
function start(level=null,dailySeed=null){
 archive=dailySeed!==null;seed=dailySeed??Date.now()
 g=new SandEngine({level,seed,pro:s.isPro});game()
}
function tutorial(next){
 const previous=g
 returnTo=()=>{g=previous;if(g)g.pro=s.isPro;next()}
 lesson=1
 g=new SandEngine({level:{...levels[0],queue:['T1','I1','L1','P1','U1','V1']},mode:'lesson'})
 game()
}
function guide(){
 $('#lesson')?.remove();$('.spot')?.classList.remove('spot')
 const step=lesson===1?t.pick:lesson===2?t.fall:t.connect
 $('#game').insertAdjacentHTML('beforeend',`<div id="lesson">${lesson}/3 · ${step}<br>${button('skip',lesson===3&&g.clears?t.done:t.skip)}</div>`)
 $(lesson===1?'#tray':'#well').classList.add('spot')
}
function finishLesson(){
 lesson=0;s.taught=true;persist();returnTo()
}
function drop(i,x){
 if(!g.drop(i,x))return
 $('#combo')?.remove()
 tap();haptic('light');selected=-1
 if(lesson===1){lesson=2;guide()}
 tray();hud()
}
function feedback(e){
 fx.emit(e)
 if(e.type!=='bridge'){
  sfx(e.type)
  if(e.type==='ice'||e.type==='vortex')haptic('heavy')
  else if(e.type==='magnet'||e.type==='leveler')haptic('medium')
  return
 }
 chord(e.combo);haptic(e.combo>=3?'heavy':'medium')
 $('#combo')?.remove()
 $('#well').insertAdjacentHTML('beforeend',`<b id="combo" style="top:${Math.max(20,e.y/H*100)}%">×${e.combo}${e.combo>=3?' '+t.aurora:''}　+${e.amount*e.combo}</b>`)
 if(lesson){lesson=3;guide()}
}
let lastPaint=0
function frame(now){
 requestAnimationFrame(frame)
 if(screen!=='game'||background||paused)return
 const was=g.phase
 const dt=fx.step(last?Math.min(now-last,100):0)
 g.advance(dt);last=now
 if(g.events.length){
  if(g.level&&g.clears>=g.level.targetBridges&&g.events.some(e=>e.type==='bridge'))final=g.snapshot()
  g.events.splice(0).forEach(feedback);hud()
 }else if(was!==g.phase)hud()
 fx.render(dt/1000)
 const moving=was!=='idle'||g.phase!=='idle'
 if(moving||selected>=0||(!s.reduced&&now-lastPaint>=66&&(g.moves||g.level))){
  draw(g,g.tray[selected],aim,now)
  lastPaint=now
 }
 if(moving)flow(g.active)
 if(lesson){
  if(lesson===2&&g.phase==='idle'){lesson=3;guide()}
  if(g.state==='gameover'){g=new SandEngine({level:levels[0]});lesson=1;game()}
 }else if(g.state!=='playing'){
  ending+=dt
  if(g.state!=='won'||s.reduced||ending>=(g.combo>=3?1050:390))finish()
 }
}
function finish(){
 oldBest=s.bestScore;theme=s.theme
 if(g.state!=='won')final=g.snapshot()
 if(!g.level)s.bestScore=Math.max(oldBest,g.score)
 newArt=record(s,g,archive?seed:null)
 s.completedRuns++
 if(reviewAllowed(s)&&native('review',JSON.stringify({installed:s.installed,runs:s.completedRuns,previous:s.lastReview??undefined})))s.lastReview=Date.now()
 persist();summary()
}
function paintCard(){
 card($('#card'),final,palettes[theme],archive?t.daily:g.level?t.puzzle+' '+g.level.id:t.play,number(g.score),s.showName?s.name:'')
}
function summary(){
 const data=(key,v)=>`<div><small>${t[key]}</small><b>${v}</b></div>`
 page('summary',`<div class="label">${g.state==='won'?t.won:t.lost} · ${t.score}</div>
 <div class="serif">${number(g.score)}</div>${!g.level&&g.score>oldBest?'<div class="gold">'+t.record+'</div>':''}
 <div class="flex">${data('best',number(oldBest))+data('bridges',g.clears)+data('chain','×'+g.maxCombo)}</div>
 <canvas id="card"></canvas><div class="flex">${button('palette',t.themes+'<small>1080 × 1350</small>')}${button('showName',t.name+toggle('showName'),'flex')}</div>
 ${s.showName?'<input maxlength="24" aria-label="'+t.name+'">':''}
 ${newArt.length?button('gallery','✦ '+t.gallery+' +'+newArt.length,'panel'):''}
 ${archive?'<em>★ '+t.streak+' · '+streak(s)+'</em>':''}
 ${g.state==='won'&&!archive&&g.level.id<100?button('next',t.next+' · '+(g.level.id+1),'primary'):''}
 ${button('again',t.again,'panel')}<div class="flex">${button('leave',t.home,'panel')}${button('share',t.share,'panel')}</div>`)
 if(s.showName){
  $('input').value=s.name
  $('input').oninput=e=>{s.name=e.target.value;persist();paintCard()}
 }
 paintCard()
}
let fromGame=false
const actions={
 play:()=>s.taught?start():tutorial(()=>start()),
 help:()=>tutorial(screen==='settingsPage'?settings:home),
 settings:()=>{fromGame=screen==='game';settings()},
 back:()=>fromGame?game():home(),close,
 pause:()=>lesson?finishLesson():sheet('pauseSheet','<h2>SandDrift</h2><p>'+t['hint'+(g.level?.chapter||1)]+'</p><small>'+t.tactics+'</small>'+button('settings',t.settings,'panel')+button('leave',t.home,'panel')+button('backGame',t.back,'primary')),
 backGame:close,leave:home,skip:finishLesson,
 undo:()=>{
  if(!g.pro&&!g.undoRemaining&&!lesson)return paywall()
  if(g.undo()){if(lesson)lesson=1;game()}
 },
 restart:()=>{if(lesson){lesson=1;g=new SandEngine({level:g.level,mode:'lesson'});game()}else start(g.level,archive?seed:null)},
 again:()=>!s.isPro&&(archive||g.level&&!g.level.free)?paywall():start(g.level,archive?seed:null),
 next:()=>hasLevel(s,g.level.id+1)?start(levels[g.level.id]):paywall(),
 gallery,chapters,puzzleDaily:daily,palette:showThemes,daily,unlock:paywall,
 privacy:()=>{if(!native('privacy'))window.open(PRIVACY,'_blank','noopener')},
 track:()=>{s.track=1-s.track;audio(s,!background);persist();settings()},
 haptics:()=>{s.haptics=!s.haptics;persist();settings()},
 settingsRestore:()=>store('restore'),restore:()=>store('restore'),buy:()=>store('purchase'),retry:()=>store(retry),
 showName:()=>{s.showName=!s.showName;persist();summary()},
 share:()=>{
  const data=$('#card').toDataURL('image/png')
  if(!native('share',data.split(',')[1])){
   const link=document.createElement('a');link.download='SandDrift.png';link.href=data;link.click()
  }
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b||b.disabled)return
 const id=b.id,n=Number(id.split('-')[1])
 if(id.startsWith('slot-'))return
 tap()
 if(!tools.includes(id)&&id!=='haptics')haptic('light')
 if(tools.includes(id)){
  if(!drag&&g.use(id)){selected=-1;tray();hud()}
 }else if(['music','sound','colorblind','reduced'].includes(id)){
  s[id]=!s[id];audio(s,!background);apply();settings()
 }else if(id.startsWith('art-')&&s.gallery.includes(n)){
  sheet('artView',`<h2>${t.gallery}</h2><canvas id="card"></canvas>${button('share',t.share,'primary')}`)
  bottle($('#card'),n,1080)
 }else if(id.startsWith('lang-')){s.language=id.slice(5);apply();settings()}
 else if(id.startsWith('chapter-')){
  if(n>1&&!s.isPro)return paywall()
  chapter=n;chapters()
 }else if(id.startsWith('theme-')){
  if(!hasTheme(s,n))return paywall()
  if(screen==='summary'){theme=n;close();paintCard();return}
  s.theme=n;apply();screen==='home'?home():settings()
 }else if(id.startsWith('level-')){
  if(hasLevel(s,n))start(levels[n-1]);else paywall()
 }else if(id.startsWith('date-')&&s.isPro)start(dailyLevel(n),n)
 else actions[id]?.()
})
function point(e){
 const r=$('#board').getBoundingClientRect()
 return {x:(e.clientX-r.left)*W/r.width,inside:e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom}
}
let played=false
function wakeAudio(){
 played=true;audio(s,!background)
}
document.addEventListener('pointerdown',wakeAudio,true)
document.addEventListener('touchstart',wakeAudio,{capture:true,passive:true})
// Some gesture policies only grant playback when the first touch ends.
document.addEventListener('touchend',wakeAudio,{capture:true,passive:true})
document.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0)return
 if(screen!=='game'||paused||drag||g.phase!=='idle'||g.state!=='playing')return
 const slot=e.target.closest('.slot')
 if(!slot&&!(e.target.id==='board'&&selected>=0))return
 if(slot){
  const i=+slot.id.slice(5)
  if(!g.tray[i])return
  selected=i;tap();haptic('light')
  $('.slot.chosen')?.classList.remove('chosen');slot.classList.add('chosen')
 }
 main.setPointerCapture(e.pointerId)
 drag={id:e.pointerId,x:e.clientX,y:e.clientY}
 aim=point(e).x
})
document.addEventListener('pointermove',e=>{
 if(!drag||e.pointerId!==drag.id)return
 const pos=point(e)
 aim=pos.x
 if(!$('#ghost')&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6)
  main.insertAdjacentHTML('beforeend','<div id="ghost">'+pieceHTML(g.tray[selected],$('#board').clientWidth/12)+'</div>')
 if($('#ghost'))Object.assign($('#ghost').style,{left:e.clientX+'px',top:e.clientY+'px',visibility:pos.inside?'hidden':'visible'})
})
function release(e){
 if(!drag||drag.id!==e.pointerId)return
 const {x,inside}=point(e)
 const cancel=e.type!=='pointerup'||paused||background
 if(!cancel&&inside)drop(selected,x)
 else if(cancel||$('#ghost')){selected=-1;tray()}
 $('#ghost')?.remove();drag=null;draw(g,g.tray[selected],x)
}
document.addEventListener('pointerup',release)
document.addEventListener('pointercancel',release)
function activity(){
 background=!nativeActive||document.hidden;last=0
 if(background)clearTimeout(echo)
 if(background&&drag)release({pointerId:drag.id})
 if(played)audio(s,!background)
}
window.sandActive=active=>{nativeActive=active;activity()}
document.addEventListener('visibilitychange',activity)
document.addEventListener('pause',()=>window.sandActive(false))
document.addEventListener('resume',()=>window.sandActive(true))
window.addEventListener('resize',()=>{
 if(screen!=='game')return
 g.tray.forEach((piece,i)=>{
  if(piece)$('#slot-'+i+' .piece').style.setProperty('--u',trayUnit(piece)+'px')
 })
})
apply();home();wakeAudio();native('status');requestAnimationFrame(frame)
