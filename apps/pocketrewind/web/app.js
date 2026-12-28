import {contracts,devices,tools,inspectorData} from './engine/contracts.js'
import {stories,epilogues} from './engine/stories.js'
import {streak,guided,epilogueUnlocked,inTune,start,act,pending,startReplay,eligible,entitlement,product,practice} from './engine/repairEngine.js'
import {load,save} from './engine/storage.js'
import {languages,messages} from './engine/i18n.js'
import {resume,sound,audioRunning} from './engine/audio.js'
import {certificate} from './engine/shareCard.js'
import {preload,ensureDeviceArt,particles,paintGauge,paintVignette,turnEnd,alive,targets,render,nearestPart} from './deviceRenderer.js'

const app=document.querySelector('main'), privacy='https://bigpump.cc/privacy/'
let db
try{db=localStorage}catch{}
const p=load(db), persist=()=>save(db,p)
let screen='shelf',previous='shelf',returnPage='shelf',coachOrigin='shelf',training=0,afterTraining,chosen
let job,tool='',focus='',hint=false,feedback='',busy=false,notice='',attempt='buy',price=''
let fx={time:-10},started=0,seconds=0,pausedAt=0,storeTimer,paused=false,frame=0
const now=()=>performance.now()/1000
const reduced=()=>p.reduced||matchMedia('(prefers-reduced-motion: reduce)').matches
const t=k=>messages[p.language][k]
const pic=n=>'<img alt="" src="assets/'+n+'.png">'
const btn=(key,content,style='btn',attrs='')=>'<button data-action="'+key+'" class="'+style+'" '+attrs+'>'+content+'</button>'
const round=(key,content,cls='')=>btn(key,content,'round '+cls)
const top=(title,buttons='')=>'<header>'+round('back','‹')+'<h1>'+title+'</h1>'+buttons+'</header>'
const primary=(key,label)=>btn(key,label+' <b>→</b>','btn primary')
const toggle=key=>btn(key,t(key==='hideName'?'hide':key)+'<i class="toggle '+(p[key]?'yes':'')+'"></i>','row','aria-pressed="'+p[key]+'"')
const label=f=>t(f.id)+' · '+t(f.issue)
const owned=c=>c.free||p.isPro
const complete=id=>p.completedContracts.includes(id)
const deviceList=Object.keys(devices)
const today=()=>{
  const d=new Date()
  return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)
}
const mats=['brass','greenMat','night']
let envelopeOrigin,reading,gauge=0,stroke,cleaned={},overlay,revival
const personal=()=>!job.sandbox&&!job.daily
const collected=()=>contracts.filter(c=>complete(c.id)).map(c=>c.id).concat(epilogueUnlocked(p)?['epilogue']:[])
function mail(id,reply=false){
  const final=id==='epilogue',device=id.split('-')[0],n=id.slice(-1)
  const who=stories[p.language][device]
  const body=final?epilogues[p.language]:who.letters[Number(n)-1][Number(reply)]
  const stamp=final?'emblem':device
  return '<article class="paper"><canvas class="vignette" aria-hidden="true" data-device="'+device+'"></canvas>'+
    '<div class="postmark">'+pic(stamp)+'</div><small>'+
    t(final?'finale':reply?'postcard':'letter')+'</small><h2>'+(final?'Pocket Rewind':who.name)+'</h2>'+
    (final?'':'<div class="role">'+who.role+' · '+t(device)+' '+n+'/3</div>')+
    '<p>'+body+'</p><footer>✦　'+(final?t('shelf'):who.memory)+'</footer></article>'
}
function read(id){
  reading=id
  if(!p.lettersRead.includes(id)){p.lettersRead.push(id);persist()}
}
function letter(){
  return top(t('letter'))+mail(job.id)+primary('begin',t(envelopeOrigin==='work'?'bench':'begin'))
}
function book(){
  const pages=collected(),index=pages.indexOf(reading)
  const list=deviceList.map(id=>{
    const who=stories[p.language][id]
    return '<div class="entry">'+pic(id)+'<div><b>'+who.name+'</b><br><span>'+who.memory+'</span></div>'+
      [1,2,3].map(n=>{
        const k=id+'-'+n
        return btn('read:'+k,complete(k)?(p.lettersRead.includes(k)?'✓':'✉'):'·','seal',complete(k)?'aria-label="'+t(id)+' '+n+'"':'disabled')
      }).join('')+'</div>'
  }).join('')
  const pager=index<0?'':'<div class="pair">'+round('read:'+pages[(index+pages.length-1)%pages.length],'‹')+
    '<small>'+(index+1)+' / '+pages.length+'</small>'+round('read:'+pages[(index+1)%pages.length],'›')+'</div>'+mail(reading,true)
  return top(t('letterbook'),'<small>'+p.completedContracts.length+'/30</small>')+pager+
    (epilogueUnlocked(p)&&reading!=='epilogue'?primary('read:epilogue',t('finale')):'')+
    '<div class="panel">'+list+'</div>'+dailyBadges()
}
function dailyBadges(){
  if(!p.dailyDone.length)return ''
  return '<details class="panel"><summary>'+t('badges')+' · '+p.dailyDone.length+'</summary><div class="badges">'+
    [...p.dailyDone].sort().reverse().map(d=>'<small>✦ '+d+'</small>').join('')+'</div></details>'
}
function postcard(){
  return top(t('alive'),'<span class="ok">'+t('fixed')+'</span>')+
    '<div class="revival"><div class="print"><canvas id="revive"></canvas><canvas id="dust"></canvas></div></div>'+
    mail(job.id,true)+'<div class="pair">'+(epilogueUnlocked(p)?btn('book',t('finale')):'')+primary('certificate',t('cert'))+'</div>'
}
function bridge(action,value=''){
  const body={action,value}
  if(window.webkit?.messageHandlers?.workshop){window.webkit.messageHandlers.workshop.postMessage(body);return true}
  if(window.Workshop){window.Workshop.postMessage(JSON.stringify(body));return true}
  return false
}
function clickSound(name='click',device){
  if(!paused){resume(p.audio,p.music);if(p.audio)sound(name,device)}
  if(p.haptics)bridge('haptic',name)
}
function go(page){
  screen=page;draw();window.scrollTo(0,0)
}
function shelf(){
  const next=contracts.find(c=>owned(c)&&!complete(c.id))||contracts[0]
  const cards=deviceList.map(id=>{
    const n=p.completedContracts.filter(k=>k.startsWith(id+'-')).length
    const free=contracts.find(c=>c.device===id).free
    const badge=free&&!n?'<small class="free">'+t('free')+'</small>':
      '<span class="lock">'+(!free&&!p.isPro?pic('lock'):n?'<b class="done">✓</b> ':'')+n+'/3</span>'
    return btn('device:'+id,pic(id)+'<strong>'+t(id)+'</strong>'+badge,'device')
  }).join('')
  return '<header><div class="logo"><b>◀◀</b>Pocket Rewind</div>'+round('tutorial','?','gold')+round('settings','⚙')+
    '</header><div class="shortcuts">'+btn('book','✉ '+t('letterbook')+'<small>'+p.completedContracts.length+'/30</small>')+
    btn('daily','✦ '+t('daily')+'<small>'+(p.isPro?(p.dailyDone.includes(today())?'✓ ':'')+t('streak')+' · '+streak(p.dailyDone,today()):pic('lock'))+'</small>')+
    '</div><div class="line"><h1>'+t('shelf')+'</h1>'+btn('cycle','◐ '+t(mats[p.mat]),'hint')+'</div><div class="cabinet">'+cards+
    '</div><div class="line"><small>'+deviceList.length+' '+t('devices')+' ↓</small><span>'+t(next.device)+' · '+
    (p.mode==='master'?t('master'):label(next.faults[0]))+'</span></div>'+
    primary('job:'+next.id,t('next'))
}
function tickets(){
  return top(t(chosen),round('settings','⚙'))+'<img class="hero" src="assets/'+chosen+'.png" alt=""><div class="stack">'+
    contracts.filter(c=>c.device===chosen).map(c=>btn('job:'+c.id,'<b class="gold">'+t('job')+' '+c.id.slice(-1)+
    (complete(c.id)?' ✓':'')+'</b><span>'+(p.mode==='master'?stories[p.language][chosen].letters[Number(c.id.slice(-1))-1][0]:c.faults.map(label).join('<br>'))+'</span>','btn ticket')).join('')+'</div>'+
    btn('sandbox',(p.isPro?'':'◆ ')+t('sandbox'))
}
function coach(){
  const names=['unscrew','replace','on']
  const models=[
    training?'<i class="socket"></i>':pic('screw'),
    '<i class="glass '+(training>1?'new':'')+'"></i>',
    '<i class="switch '+(training===3?'powered':'')+'">⏻</i>'
  ]
  return top(t('practice'))+'<h2>'+Math.min(3,training+1)+'/3 · '+(training===3?t('ok'):t(names[training]))+
    '</h2><div class="practice">'+['screw','fuse','power'].map((k,i)=>btn('practice:'+k,'<span>'+models[i]+'</span>'+
    (training>i?'✓':t(names[i])),'step '+(training===i?'current':''),'aria-disabled="'+(training!==i)+'"')).join('')+'</div>'+
    primary('skip',training===3?t('next'):t('skip'))
}
function plan(){
  const f=pending(job)[0]
  if(job.stage==='diagnostic')return ['test','on']
  if(job.stage==='teardown')return job.out.every(Boolean)?['lift','lift']:['remove','screwdriver']
  if(job.stage==='calibration')return ['calibration','tune']
  if(f&&!guided(job))return [job.device+'Fail','deduce']
  if(f)return [f.id,f.tools[job.progress[f.id]]]
  if(job.coverRemoved)return ['close','close']
  if(job.out.some(Boolean))return ['tighten','screwdriver']
  return ['on','on']
}
function work(){
  const tuning=job.stage==='calibration',cozy=guided(job)
  const stage=tuning?3:['diagnostic','teardown','repair','reassemble'].indexOf(job.stage)+1
  const [task,required]=plan(),fault=pending(job).find(f=>f.id===focus)
  const info=job.coverRemoved&&inspectorData[focus]?.[p.language]
  const failed=fx.type==='power'&&fx.turn&&!reduced()
  const tag=feedback||(fault&&(cozy||job.progress[focus])?t(job.progress[focus]?'missing':fault.issue):
    job.stage==='teardown'?job.out.filter(Boolean).length+'/4':job.stage==='repair'?pending(job).length+' / '+job.faults.length:'')
  let detail=failed?t('diagnostic')+' · '+t(job.device):info&&!hint?info.description:
    tool==='inspect'&&job.coverRemoved?t('look'):t(required)+(task===required||!cozy&&job.stage==='repair'||tuning?'':' → '+t(task))
  if(job.stage==='repair'&&['brush','solder'].includes(tool))detail=t(tool==='brush'?'scrub':'heat')
  const slider=tuning?'<div class="gauge"><b>'+t('calibration')+' · '+t(({clock:'gear',camera:'lens',radio:'dial',turntable:'pulley',musicbox:'governor'})[job.device])+
    '</b><canvas id="wave" width="600" height="120"></canvas><input type="range" min="0" max="100" value="'+gauge+'" aria-label="'+t('tune')+'" style="--goal:'+job.calibration+'%"></div>':''
  const holes=targets(job).filter(([kind])=>kind!=='calibrate').map(([kind,id,x,y])=>{
    const title=kind==='power'?t('on'):kind==='cover'?t(job.coverRemoved?'close':'lift'):kind==='screw'?t('screwdriver')+' '+(id+1):t(id)
    return btn(kind+(id===null?'':':'+id),['power','cover'].includes(kind)?title:'','hot '+kind,
      'aria-label="'+title+'" style="left:'+x/3.9+'%;top:'+y/4.8+'%"')
  }).join('')
  return '<header>'+round('back','‹')+'<h2>'+t(job.device)+' · '+(job.daily?t('daily'):job.sandbox?t('sandbox'):t('job')+' '+job.id.slice(-1)+'/3')+
    '</h2>'+(personal()?btn('envelope','✉','round','aria-label="'+t('letter')+'"'):'')+round('inspect','ⓘ',tool==='inspect'?'active':'')+round('reset','↶')+'</header><div class="status"><span class="pill">'+
    stage+'/4 '+t(job.stage)+'</span><div class="meter">'+[1,2,3,4].map(n=>'<i class="'+(stage>=n?'lit':'')+'"></i>').join('')+
    '</div>'+(cozy?btn('hint','✧ '+t('hint'),'hint'):'<small>'+t('master')+'</small>')+btn('settings','⚙','hint')+'</div><div class="scene"><canvas id="bench"></canvas><canvas id="dust"></canvas>'+holes+slider+
    '</div><div class="inspector" aria-live="polite"><div class="line"><small>ⓘ '+t(info?'inspect':'bench')+
    '</small>'+(tag?'<em>'+tag+'</em>':'')+'</div><h2>'+(failed?t(job.device+'Fail'):info?info.title:t(task))+'</h2><p>'+detail+'</p></div><div class="dock">'+
    tools.map(id=>btn('tool:'+id,pic(id)+t(id),tool===id?'active':'','aria-pressed="'+(tool===id)+'"')).join('')+'</div>'
}
function result(){
  return top(t('alive'),'<span class="ok">'+t('ok')+'</span>')+'<div class="certificate"><canvas id="card" width="1080" height="1350"></canvas><canvas id="dust"></canvas></div>'+
    (job.daily?'<div class="ok">✦ '+t('daily')+' · '+job.daily+' · '+t('streak')+' '+streak(p.dailyDone,today())+'</div>':'')+
    '<div class="pair">'+toggle('hideName')+
    (!p.hideName?'<input maxlength="18" placeholder="'+t('name')+'">':'')+'</div>'+
    btn('share','⇧　'+t('share'))+btn('replay','↶　'+t('replay'))+primary('next',t('nextJob'))
}
function banner(){
  return notice?'<div class="line error">'+t(notice)+(notice==='offline'?btn('retry',t('retry'),''):'')+'</div>':''
}
function settings(){
  return top(t('settings'))+'<div class="panel"><div class="gold">◎　'+t('language')+'</div><div class="lang">'+
    Object.entries(languages).map(([k,v])=>btn('lang:'+k,v,k===p.language?'chosen':'')).join('')+'</div>'+
    btn('privacy',t('privacy')+'<span>'+privacy+' ↗</span>','row')+toggle('music')+toggle('audio')+
    '<div class="modes">'+['cozy','master'].map(k=>btn('mode:'+k,t(k),p.mode===k?'chosen':'','aria-pressed="'+(p.mode===k)+'"')).join('')+
    '</div><p class="caption">'+t(p.mode==='master'?'deduce':'guide')+'</p>'+toggle('haptics')+toggle('reduced')+
    '<div class="row">'+t(mats[p.mat])+'<div class="pair">'+['#b17032','#376349','#26304a'].map((color,i)=>
      btn('mat:'+i,i===p.mat?'✓':'','swatch '+(i===p.mat?'selected':''),'style="background:'+color+'" aria-label="'+t(mats[i])+'"')
    ).join('')+'</div></div>'+btn('tutorial',t('tutorial')+'　›','row')+btn('restore',t('restore')+'　↻','row')+'</div>'+
    banner()+(p.isPro?'<div class="ok">✓ '+t('buy')+'</div>':primary('unlock',price ? t('unlock')+' · '+price : t('unlock')))
}
function paywall(){
  return top('Pocket Rewind')+'<div class="pair store">'+pic('emblem')+'<div><h1>'+t('unlock')+'</h1>'+t('once')+
    '</div></div><div class="stack panel">'+['more','sandbox','daily','ads'].map(k=>'<div class="benefit">'+t(k)+'</div>').join('')+
    '</div>'+banner()+primary('buy',busy?'…':(price ? t('buy')+' · '+price : t('buy')))+btn('restore',t('restore'),'hint')
}
let context,card,last=0,artChanged=false,lamp=0,hand=0
function draw(){
  document.documentElement.lang=p.language
  app.dataset.mat=p.mat
  app.dataset.reduced=p.reduced
  app.dataset.screen=screen
  const views={shelf,book,letter,postcard,tickets,coach,work,result,settings,paywall}
  if(['work','postcard','result'].includes(screen))ensureDeviceArt(job.device)
  else if(screen==='shelf')ensureDeviceArt(null)
  // Release backing stores before replacing canvases, especially on high-DPI iPhones.
  for(const canvas of app.querySelectorAll('canvas'))canvas.width=0
  context=card=overlay=revival=null
  app.innerHTML='<section class="'+screen+'">'+views[screen]()+'</section>'
  for(const scene of app.querySelectorAll('.vignette'))paintVignette(scene,scene.dataset.device,screen!=='letter')
  stroke=null
  const canvas2d=(id,h=480)=>{
    const canvas=document.getElementById(id),d=Math.max(2,Math.min(3,devicePixelRatio))
    canvas.width=390*d;canvas.height=h*d
    const ctx=canvas.getContext('2d');ctx.scale(d,d)
    return ctx
  }
  if(screen==='work'||screen==='postcard'){
    overlay=canvas2d('dust',screen==='work'?480:230)
    if(screen==='work'){
      context=canvas2d('bench')
      if(fx.turn&&!reduced()){
        const scene=context.canvas.parentElement
        scene.dataset.turning=fx.type
        if(fx.type==='power')scene.style.pointerEvents='none'
      }
    }else revival=canvas2d('revive',230)
  }
  if(screen==='result'){
    overlay=canvas2d('dust')
    card=document.querySelector('#card')
    const input=app.querySelector('input')
    if(input){input.value=p.name;input.oninput=()=>{p.name=input.value;persist();paint()}}
  }
  paint()
}
function paint(){
  artChanged=false
  const time=now(),age=time-fx.time,quiet=reduced()
  if(screen==='work'){
    lamp=quiet?0:lamp+(hand-lamp)*.14
    render(context,job,time,fx,tool,focus,quiet,cleaned,stroke,lamp)
    if(job.stage==='calibration')paintGauge(document.querySelector('#wave').getContext('2d'),gauge,job.calibration,quiet?0:time)
  }
  if(screen==='postcard'){
    revival.clearRect(0,0,390,230)
    revival.save();revival.translate(195,115);revival.scale(.29,.29)
    alive(revival,job.device,quiet?1:age,true,job.id)
    revival.restore()
  }
  if(screen==='result')certificate(card,job,messages[p.language],seconds,quiet?1:age)
}
function effects(){
  if(screen==='work'||screen==='postcard'||screen==='result')particles(overlay,job,now(),fx,stroke,reduced())
}
function animate(ms){
  if(paused)return
  if(screen==='work'&&fx.turn&&(reduced()||now()-fx.time>=fx.turn)){
    const late=now()-fx.time-fx.turn
    fx.turn=0
    if(!reduced()&&late<.15)clickSound('flip')
    if(fx.type==='power')draw()
    else{
      // Keep an in-progress press on the final power button intact.
      delete context.canvas.parentElement.dataset.turning
      paint()
    }
  }
  if(stroke)advanceStroke()
  if(['work','postcard','result'].includes(screen)&&(artChanged||!reduced()||now()-fx.time<1.2||stroke)){
    if(artChanged||stroke||fx.turn||fx.type==='screw'&&now()-fx.time<.45||ms-last>32){paint();last=ms}
    effects()
  }
  frame=requestAnimationFrame(animate)
}
function shop(){
  returnPage=screen;notice='';go('paywall');bridge('price')
}
function enter(id,sandbox=false,replay=false,reset=false){
  const r=replay?startReplay(p,id):start(p,id,sandbox)
  if(!r.ok)return shop()
  if(!p.trained){coachOrigin=screen;afterTraining=()=>enter(id,sandbox,replay);training=0;return go('coach')}
  job=r.job;tool=focus=feedback='';hint=false;fx={time:-10};gauge=0;cleaned={}
  envelopeOrigin=screen;started=now()
  go(personal()&&!reset?'letter':'work')
}
function action(type,target){
  if(fx.type==='power'&&fx.turn&&!reduced())return
  feedback='';hint=false
  if(type==='part'&&(tool==='inspect'||!tool||!pending(job).some(f=>f.id===target)))type='inspect'
  const result=act(job,{type,target,tool})
  if(!result.ok){
    focus=guided(job)?pending(job)[0]?.id||'':''
    feedback=t('wrong');hint=true;clickSound('fail');draw();return
  }
  if(type==='inspect'){focus=target;persist();clickSound();draw();return}
  fx={time:now(),type,target,tool}
  fx.turn=reduced()?0:turnEnd(job,fx)
  if(type==='cover')tool=''
  if(['cover','part','calibrate'].includes(type))focus=guided(job)?pending(job)[0]?.id||'':''
  if(job.powerOk){
    seconds=Math.floor(now()-started)
    if(personal()&&eligible(p,Date.now())&&bridge('review',JSON.stringify({
      installed:p.installedAt,devices:new Set(p.completedContracts.map(k=>k.split('-')[0])).size
    })))p.reviewAt=Date.now()
    if(personal())read(job.id)
    persist();clickSound('alive',job.device);go(personal()?'postcard':'result')
  }else{
    clickSound(type==='power'?'fail':type==='part'?tool:type)
    draw()
  }
}
function store(action){
  if(busy)return
  busy=true;attempt=action;notice='';draw()
  storeTimer=setTimeout(()=>window.workshopEvent('offline',product),60000)
  if(!bridge(action,product))window.workshopEvent('offline',product)
}
window.workshopEvent=(status,id,value)=>{
  if(id!==product)return
  if(status==='price'){
    price=String(value).replace(/[<>&"]/g,'')
    if(screen==='paywall'||screen==='settings')draw()
    return
  }
  busy=false;clearTimeout(storeTimer)
  entitlement(p,status,id)
  notice=p.retryAvailable?'offline':['pending','none'].includes(status)?status:''
  persist()
  if(status==='revoked'&&job&&(!contracts.find(c=>c.id===job.id)?.free||job.sandbox))go('shelf')
  else if(p.isPro&&screen==='paywall')go('shelf')
  else draw()
}
function share(){
  const data=card.toDataURL('image/png')
  if(bridge('share',data.split(',')[1]))return
  card.toBlob(blob=>{
    const files=[new File([blob],'PocketRewind.png',{type:'image/png'})]
    if(navigator.canShare?.({files}))navigator.share({files}).catch(()=>{})
    else{const a=document.createElement('a');a.href=data;a.download='PocketRewind.png';a.click()}
  })
}
function finishTraining(){
  p.trained=true;persist()
  const run=afterTraining;afterTraining=null
  if(run)run();else go(coachOrigin)
}
// Pointer capture keeps a stroke bound to the original part across its edges.
function advanceStroke(){
  const s=stroke,elapsed=now()-s.start
  if(s.tool==='brush'){
    s.amount=Math.min(1,s.base+s.distance/126+Math.max(0,elapsed-.22)/1.12)
    cleaned[s.id]=s.amount
  }else s.amount=Math.min(1,elapsed/.65)
  if(s.amount===1){
    stroke=null
    action('part',s.id)
  }
}
app.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||stroke||screen!=='work')return
  const el=e.target.closest('.part')
  if(!el||!['brush','solder'].includes(tool))return
  const id=el.dataset.action.slice(5)
  const f=pending(job).find(f=>f.id===id)
  if(!f||f.tools[job.progress[id]]!==tool)return
  el.setPointerCapture(e.pointerId)
  stroke={id,tool,pointer:e.pointerId,x:e.clientX,y:e.clientY,start:now(),distance:0,
    dx:0,amount:cleaned[id]||0,base:cleaned[id]||0}
  paint()
}
app.onpointerleave=()=>{hand=0}
app.onpointermove=e=>{
  if(context&&e.isPrimary&&!reduced()){
    const b=context.canvas.getBoundingClientRect()
    hand=64*((e.clientX-b.left)/b.width-.5)
  }
  if(!stroke||e.pointerId!==stroke.pointer)return
  const dx=Math.max(-34,Math.min(34,e.clientX-stroke.x))
  if(Math.abs(e.clientY-stroke.y)>45||Math.abs(e.clientX-stroke.x)>70){
    stroke=null;paint();effects();return
  }
  stroke.distance+=Math.abs(dx-stroke.dx)
  stroke.dx=dx
  advanceStroke()
}
app.onpointercancel=e=>{
  if(stroke?.pointer===e.pointerId){stroke=null;paint();effects()}
}
app.onpointerup=e=>{
  if(!stroke||stroke.pointer!==e.pointerId)return
  const s=stroke
  if(s.tool==='brush'&&s.distance<6&&now()-s.start<.23)s.distance=43
  if(s.tool==='solder'&&now()-s.start<.18){
    // Short assisted taps keep heating for the remainder of the same cycle.
    s.pointer=null
    return
  }
  advanceStroke()
  stroke=null;paint();effects()
}
app.oninput=e=>{
  if(e.target.type!=='range')return
  gauge=Number(e.target.value)
  paint()
}
app.onchange=e=>{
  if(e.target.type==='range'&&inTune(job,gauge))action('calibrate',gauge)
}
app.onclick=e=>{
  const key=e.target.closest('button')?.dataset.action
  if(!key){
    if(e.target.id==='bench'&&job.coverRemoved&&job.stage!=='calibration'){
      const b=e.target.getBoundingClientRect(),id=nearestPart(job.device,(e.clientX-b.x)*390/b.width,(e.clientY-b.y)*480/b.height)
      if(id)action(['brush','solder'].includes(tool)?'inspect':'part',id)
    }
    return
  }
  const [a,v]=key.split(':')
  if(a==='part'&&e.detail&&['solder','brush'].includes(tool)){
    const f=pending(job).find(f=>f.id===v)
    if(f?.tools[job.progress[v]]===tool)return
  }
  if(['power','screw','cover','part'].includes(a))return action(a,a==='screw'?Number(v):v)
  if(!['music','audio','haptics'].includes(a))clickSound()
  switch(a){
    case 'device':chosen=v;return !p.isPro&&!contracts.find(c=>c.device===v).free?shop():go('tickets')
    case 'book':{
      const latest=collected().at(-1)
      if(latest)read(latest)
      return go('book')
    }
    case 'read':read(v);return go('book')
    case 'certificate':return go('result')
    case 'daily':return enter('daily-'+today())
    case 'envelope':envelopeOrigin='work';return go('letter')
    case 'begin':if(envelopeOrigin!=='work')started=now();return go('work')
    case 'job':return enter(v)
    case 'sandbox':return enter(chosen+'-1',true)
    case 'settings':previous=screen;notice='';go('settings');bridge('price');return
    case 'back':
      if(screen==='letter')return go(envelopeOrigin==='work'?'work':'shelf')
      if(screen==='coach'){afterTraining=null;return go(coachOrigin)}
      return go(screen==='settings'?previous:screen==='paywall'?returnPage:'shelf')
    case 'tutorial':training=0;afterTraining=null
      coachOrigin=screen
      return go('coach')
    case 'practice':
      if(training===3)return
      training=practice(training,v)
      if(training===3)clickSound('alive','torch')
      break
    case 'skip':return finishTraining()
    case 'reset':return enter(job.id,job.sandbox,false,true)
    case 'tool':tool=v;hint=false;feedback='';break
    case 'hint':hint=!hint;focus=pending(job)[0]?.id||'';feedback='';break
    case 'inspect':tool=tool==='inspect'?'':'inspect';hint=false;feedback='';break
    case 'lang':p.language=v;feedback='';break
    case 'privacy':if(!bridge('privacy'))window.open(privacy,'_blank','noopener');return
    case 'cycle':p.mat=(p.mat+1)%3;break
    case 'mat':p.mat=Number(v);break
    case 'mode':p.mode=v;focus='';hint=false;feedback='';break
    case 'music':case 'audio':case 'haptics':case 'reduced':case 'hideName':
      p[a]=!p[a];if(a==='audio'||a==='music')resume(p.audio,p.music);break
    case 'unlock':return shop()
    case 'retry':return store(attempt)
    case 'buy':case 'restore':return store(a)
    case 'share':return share()
    case 'replay':return enter(job.id,job.sandbox,personal())
    case 'next':if(job.daily)return go('shelf');return enter(contracts[(contracts.findIndex(c=>c.id===job.id)+1)%contracts.length].id)
  }
  persist();draw()
}
let nativePaused=false
function syncPause(){
  const hidden=document.hidden||nativePaused
  if(paused===hidden)return
  paused=hidden
  if(hidden){pausedAt=now();cancelAnimationFrame(frame);stroke=null;resume(false,false)}
  else{started+=now()-pausedAt;fx.time+=now()-pausedAt;resume(p.audio,p.music);frame=requestAnimationFrame(animate)}
}
window.workshopPause=hidden=>{nativePaused=hidden;syncPause()}
document.addEventListener('visibilitychange',syncPause)
function recover(error){
  console.error('Pocket Rewind',error)
  if(document.getElementById('recover'))return
  const retry=document.createElement('button')
  retry.id='recover'
  retry.className='btn primary'
  retry.textContent='↻ '+t('retry')
  retry.onclick=()=>location.reload()
  document.body.append(retry)
}
window.addEventListener('error',event=>recover(event.error||event.message))
window.addEventListener('unhandledrejection',event=>recover(event.reason))
function wakeAudio(){
  if(!paused&&(p.music||p.audio)&&!audioRunning())resume(p.audio,p.music)
}
document.addEventListener('pointerdown',wakeAudio,true)
document.addEventListener('touchstart',wakeAudio,{capture:true,passive:true})
// Some browsers grant touch activation only when the finger lifts.
document.addEventListener('pointerup',wakeAudio,true)
document.addEventListener('touchend',wakeAudio,{capture:true,passive:true})
draw()
bridge('sync',product)
resume(p.audio,p.music)
frame=requestAnimationFrame(animate)
preload(()=>{artChanged=true})
