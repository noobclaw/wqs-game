// Inserted into the temporary app module. Screen transitions still use the original controller.
import * as host from './host.js'
import {merge,validTicket,balance,resetDay} from './profile.js'
import {resume,sound} from './sound.js'
import {art} from './deviceRenderer.js'
import {poster} from './poster.js'
const app=document.querySelector('main'),modal=document.querySelector('#modal'),bubble=document.querySelector('#toast')
let p=merge([]),toastTimer,claiming=false,away=null,sharing=false,rankSeq=0,autoTimer,playing=false
let combo=0,bestRun=0,mistakes=0,precise='',quote='',cardImage,cardKey=''
const reminder='<footer class="remind">作者主页还有更多免下载小游戏，点右上角可关注追更</footer>'
const shareBar=()=>'<div class="sharing">'+btn('comment','评论区晒战报')+btn('note','发图文笔记')+'</div>'
function toast(s){
  bubble.textContent=s;bubble.hidden=false
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>bubble.hidden=true,2350)
}
function persist(){
  return host.save(Object.assign({},p,{name:''})).then(ok=>{if(!ok&&window.xhs)toast('本次进度暂未保存');return ok})
}
function clickSound(name='click'){
  if(paused)return
  sound(name)
  if(p.haptics)host.vibrate(name==='alive'?'long':['fail','calibrate'].includes(name)?'heavy':name==='click'?'light':'medium')
}
function keep(){
  const on=screen==='work'&&!paused
  if(on!==playing){playing=on;host.awake(on)}
}
function toolbar(){
  return '<nav>'+btn('more','▦ 更多游戏','mini')+btn('gift',p.followGiftClaimed?'主页福利':'关注有礼','mini gift')+
    (host.ranked()?btn('rank','修复榜','mini','data-ranking'):'')+
    btn('inventory','✧ '+p.hints+'　✪ '+p.stamps,'inventory','id="balance" aria-label="提示与印章"')+'</nav>'
}
function shelf(){
  resetDay(p)
  const next=contracts.find(c=>!complete(c.id))||contracts[0]
  const cards=deviceList.map(id=>{
    const n=p.completedContracts.filter(k=>k.startsWith(id+'-')).length
    return btn('device:'+id,pic(id)+'<strong>'+t(id)+'</strong><small>'+(n===3?'✓ ': '')+n+'/3</small>','device')
  }).join('')
  return '<header><div class="logo"><b>◀◀</b>复古修复工坊<span>解压物语</span></div>'+round('tutorial','?','gold')+round('settings','⚙')+
    '</header><div class="shortcuts">'+btn('book','✉ '+t('letterbook')+'<small>'+p.completedContracts.length+' / 30 份回信</small>')+
    btn('daily','✦ 每日盲盒修复<small>'+(p.dailyDone.includes(today())?'✓ ':'')+t('streak')+' · '+streak(p.dailyDone,today())+'</small>')+
    '</div><div class="line"><h1>'+t('shelf')+'</h1>'+btn('cycle','◐ '+t(mats[p.mat]),'hint')+'</div><div class="cabinet">'+cards+
    '</div><div class="line"><small>10 台设备 · 上滑查看</small>'+btn('preview',p.latest?'查看最近战报 ›':'预览挑战卡 ›','hint')+'</div>'+
    primary('job:'+next.id,'接单修复 · '+t(next.device))+shareBar()
}
function result(){
  return top(t('cert'),'<span class="ok">'+p.latest.score+' 分</span>')+
    '<div class="certificate"><canvas id="card" width="1080" height="1440"></canvas><canvas id="dust"></canvas></div>'+
    (job.daily?'<small>✦ '+job.daily+' · '+t('streak')+' '+streak(p.dailyDone,today())+'</small>':'')+
    '<div class="pair">'+toggle('hideName')+(!p.hideName?'<input maxlength="18" placeholder="'+t('name')+'">':'')+'</div>'+
    shareBar()+'<div class="pair">'+btn('replay','↶ '+t('replay'))+primary('next',t('nextJob'))+'</div>'+reminder
}
function finish(){
  const accuracy=Math.round(job.steps*100/(job.steps+mistakes))
  const score=p.completedContracts.length*10000+job.faults.length*500+bestRun*50+accuracy*10
  const r=p.latest={id:job.id,sandbox:job.sandbox,seconds,score,combo:bestRun,accuracy,fixed:job.faults.length,steps:job.steps}
  p.best=Math.max(p.best,score)
  quote='旧时光又转起来了，谢谢你让它陪我走得更远。'
  host.submit(score);host.retain()
  host.review(messages['zh-Hans'][job.device],score,quote).then(s=>{
    if(p.latest!==r)return
    quote=s
    const el=app.querySelector('.quote')
    if(el)el.textContent=s
    if(screen==='result')paint()
  })
  clearTimeout(autoTimer)
  if(!p.followShown)autoTimer=setTimeout(autoGift,1800)
}
function autoGift(){
  if(p.followShown||!['postcard','result'].includes(screen))return
  if(!modal.hidden||paused||sharing){autoTimer=setTimeout(autoGift,1000);return}
  showGift()
}
function hintTarget(){
  const fault=pending(job)[0]
  if(job.stage==='calibration')return ['','校准至 '+job.calibration+'，松开滑块']
  if(job.stage==='repair'&&fault){
    const key=fault.tools[job.progress[fault.id]]
    return ['part:'+fault.id,t(key)+' → '+t(fault.id)]
  }
  const first=targets(job).find(a=>a[0]!=='part')
  return [first[0]+(first[1]===null?'':':'+first[1]),t(plan()[0])]
}
function useHint(){
  if(precise)return toast('已标记本步操作')
  if(!p.hints){
    if(!guided(job))return toast('精准提示已用完，可在设置中切换治愈模式')
    hint=!hint;focus=pending(job)[0]?.id||'';feedback='';draw()
    return toast(t(plan()[1])+' → '+t(plan()[0]))
  }
  p.spent++;balance(p);persist()
  const [target,text]=hintTarget()
  precise=target||'gauge';feedback=text;hint=true;focus=pending(job)[0]?.id||'';draw()
  toast(text)
}
function report(){
  const r=p.latest||{id:'cassette-1'},d=start(p,r.id,!!r.sandbox).job
  const key=JSON.stringify([p.latest,p.hideName,p.name,quote,art[d.device]?.naturalWidth])
  if(cardKey!==key){
    cardKey=key
    cardImage=poster(d,p.latest,messages['zh-Hans'],quote)
  }
  return cardImage
}
function preview(){
  show('preview','<div class="panel preview"><img alt="工坊明信片" src="'+report().toDataURL()+'">'+
    '<div class="pair">'+(host.has('saveImageToPhotosAlbum',9420)?btn('album','存相册'):'')+
    (host.has('share',9530)?btn('friend','发好友'):'')+btn('dismiss','返回')+'</div></div>')
}
async function distribute(note){
  if(sharing)return
  sharing=true
  try{
    const r=p.latest||{id:'cassette-1'}
    const snapshot={id:r.id,sandbox:!!r.sandbox}
    const image=art[start(p,r.id,!!r.sandbox).job.device]
    if(!image?.naturalWidth)return toast('正在装裱画面，请稍后再试')
    const png=report().toDataURL('image/png')
    if(!note&&host.has('interactionOpenApi',9490))await persist()
    const outcome=await host.distribute(note,png,snapshot,(p.latest?'我的修复成绩是 '+r.score+' 分。':'今天接到了一份旧物委托。')+'来听听旧物的故事吧！ #复古修复工坊 #解压小游戏')
    if(outcome==='preview')return preview()
    if(outcome==='saved')return toast('战报已保存，去评论区贴图晒战绩吧')
    if(!outcome)return toast('本次分享未确认')
    resetDay(p)
    if(p.shareRewardCount>=3)return toast('今日分享福利已领满，明天继续')
    p.shareRewardCount++;p.shared++;grant('分享福利到账')
  }catch(e){toast('未完成分享，可稍后重试')}finally{sharing=false}
}
function grant(label){
  balance(p);persist();clickSound('alive')
  app.querySelector('#balance').textContent='✧ '+p.hints+'　✪ '+p.stamps
  const b=app.querySelector('[data-action="gift"]')
  if(p.followGiftClaimed)b.textContent='主页福利'
  toast(label+' · 精准提示 +3，匠心收藏印章 +1')
}
function dismiss(){
  listenGift(false);rankSeq++;modal.hidden=true;modal.dataset.view='';modal.innerHTML=''
}
function show(view,html){
  dismiss();bubble.hidden=true;modal.dataset.view=view;modal.innerHTML=html;modal.hidden=false
}
function sheet(title,body){
  return '<div class="panel sheet"><header><h2>'+title+'</h2>'+round('dismiss','×')+'</header>'+body+'</div>'
}
function more(){
  const rows=[['📻','复古修复工坊·解压物语','修旧物，读回信'],['🐕','柴柴花园·灯笼解谜','帮小柴犬找座位'],['🦎','超级变色龙躲猫猫','变色藏身，躲开追捕'],['🧺','收纳日子','把小物件归回原位'],['🚜','暴走割草机','一口气割出整片草坪']]
  show('more',sheet('更多免下载小游戏',rows.map(([icon,name,desc],i)=>'<div class="game"><i>'+icon+'</i><div>'+name+'<p>'+desc+'</p></div>'+(i?'':'<small>当前在玩</small>')+'</div>').join('')+
    btn('gift','去主页看更多 ↗','btn primary')))
}
function leave(){if(!away)away=Date.now()}
function back(){
  const elapsed=away?Date.now()-away:0;away=null
  if(elapsed>=1200)claim()
}
function visibility(){if(document.hidden)leave();else back()}
function listenGift(on){
  const f=on?'addEventListener':'removeEventListener'
  window[f]('blur',leave);window[f]('focus',back);document[f]('visibilitychange',visibility)
  away=null
}
function claim(){
  if(claiming||p.followGiftClaimed||modal.dataset.view!=='gift')return
  claiming=true
  try{
    p.followGiftClaimed=true;listenGift(false)
    const button=modal.querySelector('[data-action="claim"]')
    button.disabled=true;button.textContent='见面礼已领取'
    grant('已到账关注见面礼！')
  }finally{claiming=false}
}
function aim(){
  if(modal.dataset.view!=='gift')return
  const c=host.capsule,art=modal.querySelector('.aim')
  art.innerHTML=''
  if(!c)return
  const x=c.left+c.width/4,y=c.top+c.height/2
  const box=modal.querySelector('.sheet').getBoundingClientRect()
  const horizontal=innerHeight<innerWidth
  const sx=horizontal?box.right-15:box.left+box.width*.32,sy=horizontal?box.top+box.height*.58:box.top+3
  const mid=sy-(sy-y)*.46
  const path='M '+sx+' '+sy+' C '+sx+' '+mid+' '+(x-50)+' '+(mid+20)+' '+x+' '+(y+30)+' M '+(x-29)+' '+(y+55)+' L '+x+' '+(y+30)+' '+(x+12)+' '+(y+67)
  art.innerHTML='<svg width="100%" height="100%">'+[32,22,14,6].map((w,i)=>'<path d="'+path+'" fill="none" stroke="'+['#ff83132e','#ff83135c','#ff7811','#fff5a9'][i]+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round"/>').join('')+'</svg><i style="left:'+x+'px;top:'+y+'px"></i>'
}
function showGift(){
  if(!p.followShown){p.followShown=true;persist()}
  show('gift','<div class="aim"></div>'+sheet('点右上角 ··· 就能关注',
    '<div class="perks"><span>新作首发<br>抢先玩</span><span>主页不定时<br>放福利兑换码</span><span>🎁 关注就送<br>精准提示×3<br>+ 复古金章</span></div>'+
    '<p>点右上角 ··· → 进作者主页简介或置顶笔记领福利码</p>'+
    btn('redeemOpen','输入主页兑换码','hint')+
    '<div id="redeem" class="pair" hidden><input autocomplete="off" maxlength="24" placeholder="输入作者主页获取的兑换码">'+btn('redeem','兑换','mini')+'</div>'+
    btn('claim',p.followGiftClaimed?'见面礼已领取':'我已点右上角关注 · 领见面礼','btn primary',p.followGiftClaimed?'disabled':'')+
    '<div class="pair"><small>单号限领 1 次</small>'+btn('dismiss','稍后关注','hint')+'</div>'))
  listenGift(!p.followGiftClaimed);aim()
}
function redeem(){
  const input=document.querySelector('#redeem input')
  const value=input.value.trim().toUpperCase()
  let hash=0
  for(const ch of value)hash=(Math.imul(hash,131)+ch.charCodeAt(0))>>>0
  const id=hash===1100909467?'brass':hash===2454502133?'rose':''
  input.value=''
  if(!id||!/^[A-Z0-9]{7,8}$/.test(value))return toast('兑换码无效，请到作者主页核对')
  if(p.redeemedCodes.includes(id))return toast('这份礼物已领取')
  p.redeemedCodes.push(id);grant('主页福利到账')
}
async function rank(period='day'){
  if(!host.ranked())return
  const tabs=['day','week','all'].map((k,i)=>btn('rank:'+k,['日榜','周榜','总榜'][i],k===period?'btn primary':'btn')).join('')
  show('rank',sheet('工坊修复榜','<div class="pair">'+tabs+'</div><div id="rows">正在整理成绩…</div>'))
  const seq=rankSeq
  try{
    const r=await host.ranks(period)
    if(seq!==rankSeq)return
    const me={EXACT:'第 '+Number(r.rank)+' 名',OVER_LIMIT:'500+',NO_SCORE:'本期暂无成绩',NOT_PARTICIPATING:'未参与'}[r.status]
    if(!me)throw Error()
    document.querySelector('#rows').innerHTML='<p>我的排名　'+me+'</p>'+(r.rows.map(o=>'<div class="row"><b>第 '+Number(o.rank)+' 名</b><strong>'+Number(o.score)+' 分</strong></div>').join('')||'还没有修复记录')
  }catch(e){
    if(seq!==rankSeq)return
    if(!host.ranked()){dismiss();return toast('榜单暂未开放')}
    document.querySelector('#rows').innerHTML=(Date.now()<host.cooldown?'稍后再试':'未能加载')+btn('rank:'+period,'重试','hint')
  }
}
function inventory(){
  resetDay(p)
  show('inventory',sheet('我的工坊收藏',
    '<div class="row">✧ 精准提示<b>'+p.hints+' 次</b></div>'+
    '<div class="row">✪ 匠心收藏印章<b>'+p.stamps+' 枚</b></div>'+
    '<div class="row">今日分享福利<b>'+p.shareRewardCount+' / 3</b></div>'+
    '<p>评论战报与图文笔记共用次数，每次可领 3 次精准提示和 1 枚印章。在工作台点精准提示，查看下一步要用的工具和位置。</p>'+
    btn('gift','查看主页福利','btn primary')))
}
const commands={inventory,rank,gift:showGift,more,claim,dismiss,redeem,preview,comment:()=>distribute(false),note:()=>distribute(true),
  redeemOpen:()=>{document.getElementById('redeem').hidden=false;aim()},
  tip:()=>host.appreciate().catch(()=>toast('赞赏暂不可用')),
  album:()=>send(true),friend:()=>send(false)}
function send(album){
  host.sendCard(report().toDataURL(),album).then(s=>{if(s)toast(s)}).catch(()=>toast('暂未完成，仍可预览战报'))
}
modal.onclick=e=>{
  const key=e.target.closest('button')?.dataset.action
  if(!key)return
  clickSound()
  const [name,v]=key.split(':')
  commands[name](v)
}
async function boot(){
  const raw=await host.readHost()
  const {all,writable}=await host.records()
  p=merge(all)
  preload(()=>{artChanged=true})
  draw();resume(p.audio,p.music);syncPause()
  if(!paused)frame=requestAnimationFrame(animate)
  if(!writable&&window.xhs)toast('本次进度暂未保存')
  if(writable&&(all.length>1||all.some(d=>d.schemaVersion===1)))persist()
  try{
    const snap=JSON.parse(raw)
    if(validTicket(snap.id)&&typeof snap.sandbox==='boolean'&&!(snap.sandbox&&snap.id.startsWith('daily-')))enter(snap.id,snap.sandbox)
  }catch(e){}
}
