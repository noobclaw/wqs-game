import {SandEngine,tools,COST,shapes,width,W,H} from './engine/sandEngine.js'
import {dailyLevel,levels} from './engine/levels.js'
import {palettes,painter,effects} from './engine/paint.js'
import {bottle,scenes} from './engine/gallery.js'
import {record,streak,utcDay} from './engine/storage.js'
import {challenge,merge,grant,redeem,refresh} from './state.js'
import {poster} from './poster.js'
import {mixer} from './sound.js'
import * as host from './host.js'
import {t} from './cn.js'

const $=q=>document.querySelector(q),main=$('main'),overlay=$('#overlay')
const chaptersKeys=['dunes','barriers','ice','gates','prisms']
let s,p,screen,g,draw,fx,paused=false,dialog='',selected=-1,drag=null,aim=48
let lesson=0,returnTo,seed,archive=false,final,chapter=1,fromGame=false
let background=document.hidden,last=0,ending=0,newArt=[],theme,oldBest,sound,raf=0,hero=null
let noticeTimer,autoTimer,sharing=false,claiming=false
/* UI_PRIMITIVES */
const number=n=>n.toLocaleString('zh-Hans')
const tap=()=>sound.playCue('tap')
const haptic=k=>{if(s.haptics&&!background)host.vibrate(k)}
const chord=n=>sound.playCue(n>=3?'aurora':'clear')
const sfx=k=>{if(k!=='spark')sound.playCue(k==='ice'?'ice':k==='vortex'?'aurora':'sand')}
function toast(msg){
 const el=$('#toast')
 el.hidden=false;el.textContent=msg
 clearTimeout(noticeTimer)
 noticeTimer=setTimeout(()=>el.hidden=true,2400)
}
async function persist(){
 if(!await host.save(s))toast('本次进度暂存内存，请勿清理页面')
}
function apply(){
 p=palettes[s.theme]
 document.documentElement.classList.toggle('reduced',s.reduced)
 document.documentElement.style.setProperty('--shell',p[1])
}
function close(){
 clearTimeout(autoTimer);stopWatching()
 main.inert=false;overlay.innerHTML='';dialog='';paused=false;last=0
}
function page(id,html){
 if(drag)release({pointerId:drag.id})
 close();hero=null;screen=id
 host.awake(id==='game'&&!background)
 main.innerHTML='<div id="'+id+'" class="page">'+html+'</div>'
 window.scrollTo(0,0)
}
function sheet(id,html){
 close();dialog=id;paused=true;main.inert=true
 overlay.innerHTML=`<div class="sheet" id="${id}">${round('close','back')}${html}</div>`
}
function rankButton(){
 return host.ranked()?'<button id="rank" data-ranking>排行榜</button>':''
}
function shares(){
 refresh(s)
 return `<div class="shareRow">${button('comment','评论区晒战报')}${button('note','发图文笔记')}</div>
 <small class="quota">今日分享福利 ${s.shareRewardCount}/3 · 三种道具各 +2</small>`
}
function home(){
 lesson=0;fromGame=false
 const dots=p.slice(3).map(c=>`<i style="background:${c}"></i>`).join('')
 page('home',`<header><h1>禅意流沙<span>解压拼图</span></h1>${round('help','tutorial')}${round('settings')}</header>
 <div class="frame"><canvas id="hero" width="1000" height="678"></canvas><div id="badge">${s.star?'✦ 星辉流沙':'让同色沙从左壁连到右壁'}</div></div>
 <div>${shares()}</div>
 ${button('chapters',`<span>拼图闯关</span><small>${s.completed.length} / 100　›</small>`,'primary flex')}
 <div class="destinations">${button('play','∞　无尽禅境','panel')}${button('daily',icon('daily')+'每日一关','panel')}</div>
 <div class="destinations">${button('gallery',icon('gallery')+'流沙瓶 '+s.gallery.length+'/10','panel')}${button('palette',dots+'配色','panel')}</div>
 <div class="foot">${button('follow','关注 · 兑换码')}${rankButton()}${host.has('rewardAuthor',9533)?button('tip','赞赏作者'):''}</div>`)
 const canvas=$('#hero'),ctx=canvas.getContext('2d'),img=new Image()
 img.onload=()=>{
  if(!canvas.isConnected)return
  hero=ms=>{
   ctx.drawImage(img,0,0,1000,678)
   for(let i=0;i<100;i++){
    const r=(i*37+ms*.15)%150
    ctx.fillStyle=p[3+i%2]+'cd';ctx.fillRect(330+Math.sin(i*47+r*.01)*(23+r*.42),159+r,4,4)
   }
  }
  hero(0)
 }
 img.src='./art/coast.webp'
}
function settings(){
 page('settingsPage',`<header><h1>设置</h1>${round('back')}</header><div class="rows panel">
 ${row('music','music',toggle('music'))}${row('track','track',s.track?t.coast:t.wind)}
 ${row('sound','sound',toggle('sound'))}${row('colorblind','colorblind',toggle('colorblind'))}
 ${row('reduced','reduced',toggle('reduced'))}${row('haptics','haptic',toggle('haptics'))}
 ${row('palette','palette',t['theme'+s.theme]+'　›')}${row('help','tutorial')}</div>
 <p>无尽最佳　${number(s.bestScore)} 分</p><small>道具储备　磁铁 ×${s.magnet}　漩涡 ×${s.vortex}　平整 ×${s.leveler}</small>`)
}
/* COLLECTION */
/* PLAY */
function finish(){
 oldBest=s.bestScore;theme=s.theme
 if(g.state!=='won')final=g.snapshot()
 if(!g.level)s.bestScore=Math.max(oldBest,g.score)
 newArt=record(s,g,archive?seed:null)
 s.completedRuns++
 s.report={level:g.level?g.level.id:0,mode:archive?'daily':g.level?'puzzle':'zen',
  seed:archive?seed:g.level?1:seed>>>0,score:g.score,combo:g.maxCombo,clears:g.clears,
  moves:g.moves,won:g.state==='won',grid:Array.from(final.grid,c=>c.toString(16)).join('')}
 persist();host.submit(g.score);host.retain();haptic('long')
 sound.playCue(g.state==='won'?'win':'clear')
 summary()
 if(s.completedRuns===1&&!s.guideSeen&&!s.followGiftClaimed)autoTimer=setTimeout(()=>{
  if(screen==='summary'&&!dialog)follow()
 },1450)
}
function paintCard(){
 const card=poster(s.report,theme,s.star)
 card.id='card'
 $('#preview').innerHTML=''
 $('#preview').appendChild(card)
}
function summary(){
 const next=g.state==='won'&&!archive&&g.level.id<100
 page('summary',`<header>${round('leave','home')}<h2>${g.state==='won'?t.won:t.lost}</h2>${round('again','restart')}</header>
 <div><div class="serif">${number(g.score)} <small>分</small></div>
 <em>${g.clears} 次连壁　·　最高 ×${g.maxCombo}${archive?'　★ 连续 '+streak(s)+' 天':!g.level&&g.score>oldBest?'　新纪录':''}</em></div>
 <button id="preview" aria-label="放大战报卡"></button>
 <div class="flex"><button id="palette">换卡面配色</button><span id="poem">沙落成岸，心也慢了下来。</span></div>
 <div>${shares()}</div>
 ${button(next?'next':'retry',next?'下一关　'+(g.level.id+1)+'  ›':'再玩一次','primary')}
 <div class="foot">${rankButton()}${button('follow','关注 · 兑换码')}${newArt.length?button('gallery','新沙瓶 +'+newArt.length):''}</div>
 <small class="remind">作者主页还有更多免下载小游戏，点右上角可关注追更</small>`)
 paintCard()
 const el=$('#poem')
 host.review(s.report,el.textContent).then(text=>el.textContent=text)
}
function preview(canvas){
 sheet('poster','<h2>流沙战报</h2><div id="print"></div>'+button('album','保存到相册','primary'))
 $('#print').appendChild(canvas)
}
function update(){
 const quota=$('.quota')
 if(quota)quota.textContent='今日分享福利 '+s.shareRewardCount+'/3 · 三种道具各 +2'
 if($('#badge')&&s.star)$('#badge').textContent='✦ 星辉流沙'
 if(screen==='summary')paintCard()
 if(screen==='game')hud()
 return persist()
}
async function share(note){
 if(sharing)return
 sharing=true;clearTimeout(autoTimer)
 try{
  const r=s.report,card=poster(r,screen==='summary'?theme:s.theme,s.star)
  if(!note)await persist()
  const result=await host.distribute(note,card.toDataURL(),r||{level:1,seed:1,mode:'puzzle'},
   (r?'我在禅意流沙拿到了 '+r.score+' 分。':'一起把细沙连成一座桥。')+'你能连消几次？ #禅意流沙 #解压拼图')
  if(result==='preview')return preview(card)
  if(result==='saved')return toast('战报已保存，去评论区贴图晒战绩吧')
  if(!result)return toast('已取消，未计次数')
  refresh(s)
  if(s.shareRewardCount===3)return toast('今日分享福利已领满，明天继续')
  s.shareRewardCount++;grant(s)
  await update();toast('星辉流沙 · 三种道具各 +2')
 }catch(e){toast('分享未完成，未计次数')}
 finally{sharing=false}
}
let rankRequest=0
async function leaderboard(period='day'){
 if(!host.ranked())return
 const id=++rankRequest
 sheet('boards',`<h2>流沙排行榜</h2><div class="tabs">${['day','week','all'].map((k,i)=>button(k,['日榜','周榜','总榜'][i],period===k?'active':'')).join('')}</div>
 <div id="mine">正在取回成绩…</div><div id="scores"></div>`)
 try{
  let names=null
  const result=await host.ranks(period,rows=>{names=rows.map(r=>r.nickname)})
  if(dialog!=='boards'||id!==rankRequest)return
  $('#mine').textContent='我的排名　'+({EXACT:'第 '+result.rank+' 名',OVER_LIMIT:'500+',NO_SCORE:'本期暂无成绩',NOT_PARTICIPATING:'未参与'}[result.status]||'暂不可用')
  if(!result.rows.length)$('#scores').textContent='还没有成绩，来当第一名吧'
  for(const r of result.rows){
   const el=document.createElement('div')
   el.className='row'
   el.innerHTML='<b></b><span></span><em></em>'
   el.children[0].textContent=String(r.rank).padStart(2,'0')
   el.children[1].textContent=names&&names[$('#scores').childElementCount]||'第 '+r.rank+' 名'
   el.children[2].textContent=number(r.score)+' 分'
   $('#scores').appendChild(el)
  }
 }catch(e){
  if(dialog!=='boards'||id!==rankRequest)return
  if(!host.ranked()){close();return toast('排行榜暂未开放')}
  $('#mine').innerHTML='榜单暂未就绪，稍后再试'+button('againRank','重试','panel')
  $('#againRank').addEventListener('click',()=>leaderboard(period))
 }
}
const family=[
 ['禅意流沙·解压拼图','当前在玩'],['超级变色龙躲猫猫','变色藏身，躲开追捕'],
 ['猫躲狗找','藏好猫咪躲过狗狗'],['柴柴花园','给小柴犬找座位'],
 ['金球弹珠台','瞄准反弹，连击冲分'],['风车六角村','拼出自己的田园'],
 ['收纳日子','收好日常小物件'],['80亿分之10','看看人生的另一种可能'],
 ['复古修复工坊','打磨老物件，焕发新光'],['派对猜词','比划猜词，默契大考验']
]
function more(){
 sheet('family','<h2>更多游戏</h2><small>作者的免下载小游戏</small><div class="family">'+
 family.map(([name,desc],i)=>`<div><i style="background:${p[3+i%5]}"></i><b>${name}</b><small>${desc}</small></div>`).join('')+
 '</div>'+button('toAuthor','去主页看更多','primary'))
}
let away=null
function depart(){if(away===null)away=Date.now()}
function resume(){
 const left=away;away=null
 if(left!==null&&Date.now()-left>=1200)claim()
}
function visibility(){if(document.hidden)depart();else resume()}
function stopWatching(){
 away=null
 window.removeEventListener('blur',depart)
 window.removeEventListener('focus',resume)
 document.removeEventListener('visibilitychange',visibility)
}
function arrow(){
 if(dialog!=='guideSheet')return
 const c=host.capsule,el=$('#arrow')
 el.innerHTML=''
 if(!c){$('#point').textContent='从作者主页查看新作与福利';return}
 $('#point').textContent='点右上角 ··· 就能关注'
 const x=c.left+c.width/4,y=c.top+c.height/2
 const card=$('#guideSheet').getBoundingClientRect()
 const wide=innerWidth>innerHeight
 const a=wide?card.right-10:card.left+card.width*.43,b=wide?card.top+card.height*.55:card.top+2
 const d=`M${a} ${b} Q ${wide?x-42:a-65} ${y+101} ${x-5} ${y+33} l-34 -3 m34 3 l-17 32`
 el.innerHTML=`<div id="ring" style="left:${x}px;top:${y}px"></div><svg width="${innerWidth}" height="${innerHeight}"><path d="${d}" stroke="#ff7c2944" stroke-width="24"/><path d="${d}" stroke="#ff8e35" stroke-width="13"/><path d="${d}" stroke="#fff5cd" stroke-width="5"/></svg>`
}
function follow(){
 sheet('guideSheet',`<h2 id="point"></h2><small>点 ··· 进入作者主页，在简介或置顶笔记领福利码</small>
 <div class="gifts"><div>新作首发<br>抢先玩</div><div>主页不定时<br>放福利兑换码</div><div>🎁 关注就送<br>磁铁×2+漩涡×2+平整×2</div></div>
 <em>星辉流沙称号 · 见面礼单号限领 1 次</em>
 <label for="code">输入主页兑换码</label>
 <div class="flex"><input id="code" placeholder="输入作者主页获取的兑换码" maxlength="32" autocomplete="off" autocorrect="off" spellcheck="false">${button('redeem','兑换','panel')}</div>
 ${button('claim','我已点右上角关注 · 领见面礼','primary')}${button('later','稍后关注')}`)
 overlay.insertAdjacentHTML('afterbegin','<div id="arrow"></div>')
 arrow()
 if(!s.guideSeen){s.guideSeen=true;persist()}
 if(s.followGiftClaimed)return claimed()
 window.addEventListener('blur',depart)
 window.addEventListener('focus',resume)
 document.addEventListener('visibilitychange',visibility)
}
function claimed(){
 stopWatching()
 if($('#claim')){$('#claim').textContent='见面礼已领取';$('#claim').disabled=true}
}
async function claim(){
 if(dialog!=='guideSheet'||claiming||s.followGiftClaimed)return
 claiming=true
 try{
  s.followGiftClaimed=true;grant(s);claimed()
  await update();toast('已到账关注见面礼！三种道具各 +2')
 }finally{claiming=false}
}
function useTool(id){
 if(drag||paused)return
 let paid=false
 if(g.energy<COST&&s[id]>0){paid=true;g.energy+=COST}
 if(g.use(id)){
  if(paid){
   const snap=g.history[g.history.length-1]
   snap.energy-=COST;snap.refund=id
   s[id]--;persist()
  }
  selected=-1;tray();hud()
 }else{
  if(paid)g.energy-=COST
  toast('当前沙面无法使用此道具')
 }
}
const again=()=>start(g.level,archive?seed:null)
const actions={
 play:()=>s.taught?start():tutorial(()=>start()),
 help:()=>tutorial(screen==='settingsPage'?settings:home),
 settings:()=>{fromGame=screen==='game';settings()},
 back:()=>fromGame?game():home(),close,
 pause:()=>lesson?finishLesson():sheet('pauseSheet','<h2>禅意流沙</h2><p>'+t['hint'+(g.level?.chapter||1)]+'</p><small>'+t.tactics+'</small>'+button('settings',t.settings,'panel')+button('leave',t.home,'panel')+button('backGame',t.back,'primary')),
 backGame:close,leave:home,skip:finishLesson,
 undo:()=>{
  if(drag)return
  const id=g.history.length&&g.history[g.history.length-1].refund
  if(g.undo()){if(id){s[id]++;persist()}if(lesson)lesson=1;game()}
  else toast('暂时没有可撤销的操作')
 },
 restart:()=>{if(lesson){lesson=1;g=new SandEngine({level:g.level,mode:'lesson'});game()}else again()},
 again,retry:again,next:()=>start(levels[g.level.id]),
 gallery,chapters,puzzleDaily:daily,palette:showThemes,daily,
 track:()=>{s.track=1-s.track;sound.sync(background);persist();settings()},
 haptics:()=>{s.haptics=!s.haptics;persist();settings()},
 preview:()=>preview(poster(s.report,theme,s.star)),
 album:async()=>{try{toast(await host.sendCard($('#overlay canvas').toDataURL(),true))}catch(e){toast('暂时无法保存，仍可预览')}},
 comment:()=>share(false),note:()=>share(true),
 tip:()=>host.appreciate().catch(()=>toast('赞赏未完成')),
 rank:()=>leaderboard(),day:()=>leaderboard('day'),week:()=>leaderboard('week'),all:()=>leaderboard('all'),
 follow,toAuthor:follow,later:close,claim,more,
 redeem:()=>{
  const msg=redeem(s,$('#code').value)
  $('#code').value=''
  if(!msg)update()
  toast(msg||'星辉流沙 · 三种道具各 +2')
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b||b.disabled||!s||(dialog&&!overlay.contains(b)))return
 const id=b.id,n=Number(id.split('-')[1])
 if(id.startsWith('slot-'))return
 tap()
 if(!tools.includes(id)&&id!=='haptics')haptic('light')
 if(tools.includes(id))useTool(id)
 else if(['music','sound','colorblind','reduced'].includes(id)){
  s[id]=!s[id];sound.sync(background);apply();persist();settings()
 }else if(id.startsWith('art-')&&s.gallery.includes(n)){
  sheet('artView','<h2>流沙画廊</h2><canvas></canvas>'+button('album','保存到相册','primary'))
  bottle($('#artView canvas'),n,1080)
 }else if(id.startsWith('chapter-')){chapter=n;chapters()}
 else if(id.startsWith('theme-')){
  if(screen==='summary'){theme=n;close();paintCard();return}
  s.theme=n;apply();persist();screen==='home'?home():settings()
 }else if(id.startsWith('level-'))start(levels[n-1])
 else if(id.startsWith('date-'))start(dailyLevel(n),n)
 else if(typeof actions[id]==='function')actions[id]()
})
/* POINTER */
function loop(now){
 raf=0
 if(background)return
 if(!paused){
  if(screen==='game')frame(now)
  else if(hero&&!s.reduced&&now-last>=45){hero(now);last=now}
 }
 if(!background&&!raf)raf=requestAnimationFrame(loop)
}
function activity(hidden){
 background=hidden;last=0
 if(background&&drag)release({pointerId:drag.id})
 if(raf)cancelAnimationFrame(raf)
 raf=0
 if(sound)sound.sync(hidden)
 host.awake(!hidden&&screen==='game')
 if(!hidden&&s)raf=requestAnimationFrame(loop)
}
document.addEventListener('visibilitychange',()=>activity(document.hidden))
window.addEventListener('pagehide',()=>activity(true))
window.addEventListener('pageshow',()=>activity(document.hidden))
window.addEventListener('sandlayout',arrow)
window.addEventListener('orientationchange',host.layout)
window.addEventListener('resize',()=>{
 host.layout()
 if(screen==='game')g.tray.forEach((piece,i)=>{
  if(piece)$('#slot-'+i+' .piece').style.setProperty('--u',trayUnit(piece)+'px')
 })
})
async function boot(){
 const snapshot=await host.readHost()
 const {all,writable,hasLocal}=await host.records()
 s=merge(all);apply()
 chapter=Math.min(5,Math.max(1,Math.ceil(s.unlockedLevels/20)))
 sound=mixer(s)
 $('nav').innerHTML=button('more','✦　更多游戏')
 let r
 try{r=challenge(typeof snapshot==='string'?JSON.parse(snapshot):snapshot)}catch(e){}
 if(!r)home()
 else if(r.mode==='daily')start(dailyLevel(r.seed),r.seed)
 else if(r.mode==='puzzle')start(levels[r.level-1])
 else {seed=r.seed;g=new SandEngine({seed});game()}
 activity(document.hidden)
 if(!writable)toast('本次进度暂存内存')
 else if(all.length>1||all.some(d=>d.schemaVersion!==3))persist()
 else if(all.length&&!hasLocal&&!await host.save(s,false))toast('云端进度已恢复，本机暂未保存')
}
boot()
