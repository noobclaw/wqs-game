import {contracts,devices,tools,inspectorData} from './engine/contracts.js'
import {start,act,pending,startReplay,eligible,entitlement,product,practice} from './engine/repairEngine.js'
import {load,save} from './engine/storage.js'
import {languages,messages} from './engine/i18n.js'
import {resume,sound} from './engine/audio.js'
import {certificate} from './engine/shareCard.js'
import {preload,targets,render,nearestPart} from './deviceRenderer.js'

const app=document.querySelector('main'), privacy='https://bigpump.cc/privacy/'
let db
try{db=localStorage}catch{}
const p=load(db), persist=()=>save(db,p)
let screen='shelf',previous='shelf',returnPage='shelf',coachOrigin='shelf',training=0,afterTraining,chosen
let job,tool='',focus='',hint=false,feedback='',busy=false,notice='',attempt='buy',price='$3.99'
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
function bridge(action,value=''){
  const body={action,value}
  if(window.webkit?.messageHandlers?.workshop){window.webkit.messageHandlers.workshop.postMessage(body);return true}
  if(window.Workshop){window.Workshop.postMessage(JSON.stringify(body));return true}
  return false
}
function clickSound(name='click',device){
  if(p.audio&&!paused){resume(true);sound(name,device)}
  if(p.haptics)bridge('haptic',name)
}
function go(page){
  screen=page;draw();window.scrollTo(0,0)
}
function shelf(){
  const next=contracts.find(c=>owned(c)&&!complete(c.id))||contracts[0]
  const cards=deviceList.map((id,i)=>{
    const n=p.completedContracts.filter(k=>k.startsWith(id+'-')).length
    const badge=i<2&&!n?'<small class="free">'+t('free')+'</small>':
      '<span class="lock">'+(i>=2&&!p.isPro?pic('lock'):n?'<b class="done">✓</b> ':'')+n+'/3</span>'
    return btn('device:'+id,pic(id)+'<strong>'+t(id)+'</strong>'+badge,'device')
  }).join('')
  return '<header><div class="logo"><b>◀◀</b>Pocket Rewind</div>'+round('tutorial','?','gold')+round('settings','⚙')+
    '</header><div class="line"><h1>'+t('shelf')+'</h1><small>06 '+t('devices')+'</small></div><div class="cabinet">'+cards+
    '</div><div class="line"><small>'+t('bench')+'</small><span>'+t(next.device)+' · '+label(next.faults[0])+'</span></div>'+
    primary('job:'+next.id,t('next'))
}
function tickets(){
  return top(t(chosen),round('settings','⚙'))+'<img class="hero" src="assets/'+chosen+'.png" alt=""><div class="stack">'+
    contracts.filter(c=>c.device===chosen).map(c=>btn('job:'+c.id,'<b class="gold">'+t('job')+' '+c.id.slice(-1)+
    (complete(c.id)?' ✓':'')+'</b><span>'+c.faults.map(label).join('<br>')+'</span>','btn ticket')).join('')+'</div>'+
    btn('sandbox',(p.isPro?'':'◆ ')+t('sandbox'))
}
function coach(){
  const names=['unscrew','replace','on']
  const models=[
    training?'<i class="socket"></i>':pic('screw'),
    '<i class="glass '+(training>1?'new':'')+'"></i>',
    '<i class="switch '+(training===3?'powered':'')+'">⏻</i>'
  ]
  return top(t('practice'))+'<h2>'+Math.min(3,training+1)+'/3 · '+(training===3?'POWER OK':t(names[training]))+
    '</h2><div class="practice">'+['screw','fuse','power'].map((k,i)=>btn('practice:'+k,'<span>'+models[i]+'</span>'+
    (training>i?'✓':t(names[i])),'step '+(training===i?'current':''),'aria-disabled="'+(training!==i)+'"')).join('')+'</div>'+
    primary('skip',training===3?t('next'):t('skip'))
}
function plan(){
  const f=pending(job)[0]
  if(job.stage==='diagnostic')return ['test','on']
  if(job.stage==='teardown')return job.out.every(Boolean)?['lift','lift']:['remove','screwdriver']
  if(f)return [f.id,f.tools[job.progress[f.id]]]
  if(job.coverRemoved)return ['close','close']
  if(job.out.some(Boolean))return ['tighten','screwdriver']
  return ['on','on']
}
function work(){
  const stage=['diagnostic','teardown','repair','reassemble'].indexOf(job.stage)+1
  const [task,required]=plan(),fault=pending(job).find(f=>f.id===focus)
  const info=job.coverRemoved&&inspectorData[focus]?.[p.language]
  const failed=fx.type==='power'&&job.stage==='teardown'&&now()-fx.time<1.05
  const tag=feedback||(fault?t(job.progress[focus]?'missing':fault.issue):job.stage==='teardown'?job.out.filter(Boolean).length+'/4':'')
  const detail=failed?t('diagnostic')+' · '+t(job.device):info&&!hint?info.description:
    (tool==='inspect'&&job.coverRemoved?t('look'):t(required)+(task===required?'':' → '+t(task)))
  const holes=targets(job).map(([kind,id,x,y])=>{
    const title=kind==='power'?t('on'):kind==='cover'?t(job.coverRemoved?'close':'lift'):kind==='screw'?t('screwdriver')+' '+(id+1):t(id)
    return btn(kind+(id===null?'':':'+id),['power','cover'].includes(kind)?title:'','hot '+kind,
      'aria-label="'+title+'" style="left:'+x/3.9+'%;top:'+y/4.8+'%"')
  }).join('')
  return '<header>'+round('back','‹')+'<h2>'+t(job.device)+' · '+(job.sandbox?t('sandbox'):t('job')+' '+job.id.slice(-1)+'/3')+
    '</h2>'+round('inspect','ⓘ',tool==='inspect'?'active':'')+round('reset','↶')+'</header><div class="status"><span class="pill">'+
    stage+'/4 '+t(job.stage)+'</span><div class="meter">'+[1,2,3,4].map(n=>'<i class="'+(stage>=n?'lit':'')+'"></i>').join('')+
    '</div>'+btn('hint','✧ '+t('hint'),'hint')+btn('settings','⚙','hint')+'</div><div class="scene"><canvas id="bench"></canvas>'+holes+
    '</div><div class="inspector" aria-live="polite"><div class="line"><small>ⓘ '+t(info?'inspect':'bench')+
    '</small>'+(tag?'<em>'+tag+'</em>':'')+'</div><h2>'+(failed?t(job.device+'Fail'):info?info.title:t(task))+'</h2><p>'+detail+'</p></div><div class="dock">'+
    tools.map(id=>btn('tool:'+id,pic(id)+t(id),tool===id?'active':'','aria-pressed="'+(tool===id)+'"')).join('')+'</div>'
}
function result(){
  return top(t('alive'),'<span class="ok">POWER OK</span>')+'<canvas id="card" width="1080" height="1350"></canvas>'+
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
    btn('privacy',t('privacy')+'<span>'+privacy+' ↗</span>','row')+toggle('audio')+toggle('haptics')+toggle('reduced')+
    '<div class="row">'+t('mat')+'<div class="pair">'+['#376349','#374657','#91532d'].map((color,i)=>
      btn('mat:'+i,i===p.mat?'✓':i&&!p.isPro?pic('lock'):'','swatch '+(i===p.mat?'selected':''),'style="background:'+color+'" aria-label="'+t('mat')+' '+(i+1)+'"')
    ).join('')+'</div></div>'+btn('tutorial',t('tutorial')+'　›','row')+btn('restore',t('restore')+'　↻','row')+'</div>'+
    banner()+(p.isPro?'<div class="ok">✓ '+t('buy')+'</div>':primary('unlock',t('unlock')+' · '+price))
}
function paywall(){
  return top('Pocket Rewind')+'<div class="pair store">'+pic('emblem')+'<div><h1>'+t('unlock')+'</h1>'+t('once')+
    '</div></div><div class="stack panel">'+['more','sandbox','mats','ads'].map(k=>'<div class="benefit">'+t(k)+'</div>').join('')+
    '</div>'+banner()+primary('buy',busy?'…':t('buy')+' · '+price)+btn('restore',t('restore'),'hint')
}
let context,card,last=0
function draw(){
  document.documentElement.lang=p.language
  app.dataset.mat=p.mat
  app.dataset.reduced=p.reduced
  app.dataset.screen=screen
  const views={shelf,tickets,coach,work,result,settings,paywall}
  app.innerHTML='<section class="'+screen+'">'+views[screen]()+'</section>'
  if(screen==='work'){
    const canvas=document.querySelector('#bench'),d=Math.max(2,Math.min(3,devicePixelRatio))
    canvas.width=390*d;canvas.height=480*d
    context=canvas.getContext('2d');context.scale(d,d)
  }
  if(screen==='result'){
    card=document.querySelector('#card')
    const input=app.querySelector('input')
    if(input){input.value=p.name;input.oninput=()=>{p.name=input.value;persist();paint()}}
  }
  paint()
}
function paint(){
  if(screen==='work')render(context,job,now(),fx,tool,focus,reduced())
  if(screen==='result')certificate(card,job,messages[p.language],seconds,reduced()?1:now()-fx.time)
}
function animate(ms){
  if(paused)return
  if(ms-last>33&&((screen==='work'&&(!reduced()||now()-fx.time<1.2))||
    (screen==='result'&&!reduced()))){paint();last=ms}
  frame=requestAnimationFrame(animate)
}
function shop(){
  returnPage=screen;notice='';go('paywall');bridge('price')
}
function enter(id,sandbox=false,replay=false){
  const r=replay?startReplay(p,id):start(p,id,sandbox)
  if(!r.ok)return shop()
  if(!p.trained){coachOrigin=screen;afterTraining=()=>enter(id,sandbox,replay);training=0;return go('coach')}
  job=r.job;tool=focus=feedback='';hint=false;fx={time:-10};started=now();go('work')
}
function action(type,target){
  if(fx.type==='power'&&now()-fx.time<1.05)return
  feedback='';hint=false
  if(type==='part'&&(tool==='inspect'||!tool||!pending(job).some(f=>f.id===target)))type='inspect'
  const result=act(job,{type,target,tool})
  if(!result.ok){
    focus=pending(job)[0]?.id||''
    feedback=t('wrong');hint=true;clickSound('fail');draw();return
  }
  if(type==='inspect'){focus=target;persist();clickSound();draw();return}
  fx={time:now(),type,target,tool}
  if(type==='cover'){tool='';focus=pending(job)[0]?.id||''}
  if(type==='part')focus=pending(job)[0]?.id||''
  if(job.powerOk){
    seconds=Math.floor(now()-started)
    if(!job.sandbox&&eligible(p,Date.now())&&bridge('review',JSON.stringify({
      installed:p.installedAt,devices:new Set(p.completedContracts.map(k=>k.split('-')[0])).size
    })))p.reviewAt=Date.now()
    persist();clickSound('alive',job.device);go('result')
  }else{
    clickSound(type==='power'?'fail':type==='part'?tool:type)
    draw()
    if(type==='power'){
      const test=fx
      document.querySelector('.scene').style.pointerEvents='none'
      setTimeout(()=>{if(fx===test&&screen==='work')draw()},1060)
    }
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
  if(status==='revoked'&&job&&(!contracts.find(c=>c.id===job.id).free||job.sandbox))go('shelf')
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
app.onclick=e=>{
  const key=e.target.closest('button')?.dataset.action
  if(!key){
    if(e.target.id==='bench'&&job.coverRemoved){
      const b=e.target.getBoundingClientRect(),id=nearestPart(job.device,(e.clientX-b.x)*390/b.width,(e.clientY-b.y)*480/b.height)
      if(id)action('part',id)
    }
    return
  }
  const [a,v]=key.split(':')
  if(['power','screw','cover','part'].includes(a))return action(a,a==='screw'?Number(v):v)
  if(a!=='audio'&&a!=='haptics')clickSound()
  switch(a){
    case 'device':chosen=v;return !p.isPro&&deviceList.indexOf(v)>1?shop():go('tickets')
    case 'job':return enter(v)
    case 'sandbox':return enter(chosen+'-1',true)
    case 'settings':previous=screen;notice='';go('settings');bridge('price');return
    case 'back':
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
    case 'reset':return enter(job.id,job.sandbox)
    case 'tool':tool=v;hint=false;feedback='';break
    case 'hint':hint=!hint;focus=pending(job)[0]?.id||'';feedback='';break
    case 'inspect':tool=tool==='inspect'?'':'inspect';hint=false;feedback='';break
    case 'lang':p.language=v;feedback='';break
    case 'privacy':if(!bridge('privacy'))window.open(privacy,'_blank','noopener');return
    case 'mat':if(Number(v)&&!p.isPro)return shop();p.mat=Number(v);break
    case 'audio':case 'haptics':case 'reduced':case 'hideName':
      p[a]=!p[a];if(a==='audio')resume(p.audio);break
    case 'unlock':return shop()
    case 'retry':return store(attempt)
    case 'buy':case 'restore':return store(a)
    case 'share':return share()
    case 'replay':return enter(job.id,job.sandbox,!job.sandbox)
    case 'next':return enter(contracts[(contracts.findIndex(c=>c.id===job.id)+1)%contracts.length].id)
  }
  persist();draw()
}
window.workshopPause=hidden=>{
  if(paused===hidden)return
  paused=hidden
  if(hidden){pausedAt=now();cancelAnimationFrame(frame);resume(false)}
  else{started+=now()-pausedAt;fx.time+=now()-pausedAt;resume(p.audio);frame=requestAnimationFrame(animate)}
}
document.addEventListener('visibilitychange',()=>window.workshopPause(document.hidden))
preload().then(()=>{draw();frame=requestAnimationFrame(animate);bridge('sync',product)})
