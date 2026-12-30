(()=>{
'use strict'
const $=s=>document.querySelector(s), scene=$('#scene'),modal=$('#modal'),stage=$('#stage')
const {rank,suit,legal,show}=Oak
const product='com.wqs.oakpegs.full_unlock'
const supported=Object.keys(Locale.languages),lang=navigator.language
const defaults={lang:supported.includes(lang)?lang:lang.startsWith('zh')?(/TW|HK|Hant/.test(lang)?'zh-Hant':'zh-Hans'):lang.startsWith('pt')?'pt-BR':supported.includes(lang.split('-')[0])?lang.split('-')[0]:'en',
 night:false,large:false,auto:false,manual:false,hint:true,motion:matchMedia('(prefers-reduced-motion: reduce)').matches,vibrate:true,music:60,sound:75,difficulty:1,wood:0}
function read(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}}
function save(k,x){try{localStorage.setItem(k,JSON.stringify(x))}catch{}}
const settings={...defaults},prefs=read('settings')
for(const [k,v] of Object.entries(defaults)){
  const x=prefs?.[k]
  if(typeof x===typeof v&&(k!=='lang'||supported.includes(x))&&(typeof x!=='number'||Number.isInteger(x)&&x>=0&&x<=({wood:4,difficulty:3}[k]??100)))settings[k]=x
}
const t=k=>Locale.get(k,settings.lang), strength=()=>!pro&&settings.difficulty===3?2:settings.difficulty, tier=()=>t('tiers').split(',')[strength()]
const stamp=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function checksum(data){
  let n=0
  for(const c of JSON.stringify(data))n=Math.imul(n,31)+c.charCodeAt(0)|0
  return n
}
function restore(){
  const pack=read('oak.match'),data=pack?.data,s=data?.s
  if(pack?.version!==1||!s||pack.check!==checksum(data)||!['discard','cut','play','show','next','end'].includes(s.phase))return null
  if(s.scores?.length!==2||!s.scores.every(n=>Number.isInteger(n)&&n>=0&&n<=121)||!Array.isArray(data.log))return null
  if(JSON.stringify(s.six)!==JSON.stringify(Oak.deal(s.seed,s.dealer).six))return null
  return data
}
let match=restore(),stats=read('stats')
if(!stats||!Array.isArray(stats.done)||!Number.isSafeInteger(stats.games)||stats.games<0)stats={done:[],games:0}
stats.done=stats.done.filter(i=>Number.isInteger(i)&&i>=1&&i<=60)
let screen=match&&!match.parked?'game':'home',sheet='',selection=[],num=0,wrong=false,puzzle,date='',tutorial=-1,origin,group=0,timer
let pro=false,price='',storeState=''
function persist(){
  save('settings',settings);save('stats',stats)
  save('oak.match',match?{version:1,data:match,check:checksum(match)}:null)
}
function bridge(action,data=''){
  const msg=JSON.stringify({action,product,data})
  if(window.webkit?.messageHandlers?.oak)window.webkit.messageHandlers.oak.postMessage(msg)
  else if(window.OakNative)window.OakNative.send(msg)
  else return false
  return true
}
window.oakBack=()=>{
  if(sheet)open('')
  else if(screen==='home')return false
  else if(screen==='lessonMode'){tutorial=-1;advance()}
  else go('home')
  return true
}
window.oakLifecycle=flag=>{
  if(!flag)clearTimeout(timer)
  else if(screen==='game')render()
  Hearth.pause(!flag)
}
window.oakStore=state=>{
  if(state.product!==product)return
  if(typeof state.price==='string'&&state.price.length<40)price=state.price.replace(/[<>&"]/g,'')
  if(typeof state.owned==='boolean'){pro=state.owned}
  storeState=['empty','pending','offline'].includes(state.status)?state.status:''
  if(sheet==='store'||sheet==='settings')panel()
  else if(screen==='summary'||screen==='home'||screen==='levels')render()
}
function wood(){return {...settings,wood:pro?settings.wood:0}}
function vibrate(){if(settings.vibrate&&!bridge('haptic'))navigator.vibrate?.(16)}
function reset(){selection=[];num=0;wrong=false;group=0}
function open(name){
  sheet=name
  if(name==='store'){storeState='';if(!bridge('products'))storeState='offline'}
  render()
}
function go(where){
  sheet='';reset();screen=where
  if(match)match.parked=where!=='game'&&where!=='summary'
  persist();render()
}
function newGame(){
  const [seed,first]=crypto.getRandomValues(new Uint32Array(2))
  match={s:Oak.start(seed,first%2),best:0,pegging:0,log:[],pending:null,review:null,parked:false}
  go('game');Hearth.sound('deal')
}
function level(id){
  date=id?null:stamp()
  if(id>12&&!pro)return open('store')
  puzzle=id?Puzzles.level(id):Puzzles.daily(date)
  go('puzzle')
}
const icons={
 settings:'<path d="M10 2h4l.8 3 2 .8 2.8-1.2 2 3.5-2.2 2v3.8l2.2 2-2 3.5-2.8-1.2-2 .8-.8 3h-4l-.8-3-2-.8-2.8 1.2-2-3.5 2.2-2v-3.8l-2.2-2 2-3.5 2.8 1.2 2-.8Z"/><circle cx="12" cy="12" r="3.7"/>',
 levels:'<path d="M3 21h18M6 18V3l13 4-13 4"/><path d="M12 17h8m-3-3 3 3-3 3"/>',
 daily:'<circle cx="12" cy="12" r="5"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
 store:'<path d="m2 6 6 5 4-8 4 8 6-5-3 12H5Zm4 15h12"/>',
 home:'<path d="M2 11 12 3l10 8M5 9v12h5v-7h4v7h5V9"/>',
 share:'<path d="M12 15V2m-5 5 5-5 5 5M5 10H3v12h18V10h-2"/>',
 lock:'<rect x="5" y="10" width="14" height="12" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>'
}
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[k]+'</svg>'
function btn(action,body,cls='',disabled=false,label=''){
  return '<button data-do="'+action+'" class="'+cls+'" '+(disabled?'disabled ':'')+(label?'aria-label="'+label+'"':'')+'>'+body+'</button>'
}
const main=(action,text,disabled=false)=>btn(action,text,'main',disabled)
const toolbar=home=>'<header>'+(home?'':btn('home',icon('home'),'round',false,t('home')))+btn('rules','?','round',false,t('rules'))+'<span></span>'+btn('settings',icon('settings'),'round',false,t('settings'))+'</header>'
const branch='<path d="M75 41Q45 39 10 18M54 36C32 37 31 57 18 44Q11 50 4 38Q-4 35 3 31Q12 24 21 31Q27 25 34 31Q39 29 54 36ZM64 39Q48 30 49 23Q36 25 37 14Q26 13 30 7Q38 1 43 10Q52 6 54 19Q65 18 64 39Z"/>'
const crest='<svg class="crest" viewBox="0 0 200 60"><g transform="translate(7 0)">'+branch+'</g><g transform="translate(193 0) scale(-1 1)">'+branch+'</g><path d="M101 15Q97 5 109 3M86 29C85 8 115 8 114 29ZM88 32Q88 48 100 54Q112 48 112 32Z"/><path d="M92 26l4-6m2 6 5-7m1 7 4-5"/></svg>'
const board='<div class="board"><canvas></canvas></div>'
const symbols='♣♦♥♠',ranks=['A','2','3','4','5','6','7','8','9','10','J','Q','K']
const short=c=>ranks[rank(c)-1]+symbols[suit(c)]
function middlePips(n,sym){
  if(n===1||settings.large)return '<em>'+sym+'</em>'
  if(n>10)return '<div class="court">'+icon('store')+'<em>'+sym+'</em></div>'
  const positions=[]
  const rows=n<4?2:n<=5?2:n<=8?3:4
  for(const x of n<4?[50]:[19,81])for(let j=0;j<rows;j++)positions.push([x,10+80*j/(rows-1)])
  if(n===3||n===5||n===9)positions.push([50,50])
  if(n===7||n===8||n===10)positions.push([50,28])
  if(n===8||n===10)positions.push([50,72])
  return '<div class="pip-grid">'+positions.map(([x,y])=>'<em style="left:'+x+'%;top:'+y+'%">'+sym+'</em>').join('')+'</div>'
}
function card(c,active=false,blocked=false,highlight=false,full=false){
  const sym=symbols[suit(c)],r=ranks[rank(c)-1]
  const corner='<b>'+r+'<small>'+sym+'</small></b>'
  const pip='<em>'+sym+'</em>'
  const cls='card '+(r==='10'?'ten ':'')+([1,2].includes(suit(c))?'red ':'')+(selection.includes(c)?'chosen ':'')+(highlight?'lit ':'')
  const body=corner+((active||full)?middlePips(rank(c),sym):rank(c)===5?'<div class="pips">'+pip.repeat(5)+'</div>':pip)+corner
  return active?btn('card-'+c,body,cls,blocked,short(c)):'<span class="'+cls+'">'+body+'</span>'
}
function home(){
  return toolbar(true)+'<div class="home"><section class="brand">'+crest+'<h1>Oak Pegs</h1><div class="sub">'+t('subtitle')+'</div></section>'+
    '<section class="hero"><div class="fan">'+card(0)+card(17)+card(39)+'</div>'+board+'</section>'+
    '<section class="start">'+main('classic',t(match?'resume':'classic'))+
    '<nav>'+['levels','daily','store'].map(k=>btn(k,icon(k)+'<span>'+(k==='store'?'Pro'+(pro?' ✓':price?' '+price:''):t(k)+(k==='daily'&&stats.day===stamp()?' ✓':''))+'</span>')).join('')+'</nav></section></div>'
}
function panel(){
  modal.hidden=!sheet;scene.inert=!!sheet
  if(!sheet){modal.innerHTML='';return}
  const row=(key,content)=>'<label>'+t(key)+content+'</label>'
  const select=(key,values)=>'<select id="'+key+'">'+Object.entries(values).map(([k,v])=>'<option value="'+k+'" '+((key==='difficulty'?strength():key==='wood'?wood().wood:settings[key])==k?'selected':'')+'>'+v+(key!=='lang'&&!pro&&+k>=(key==='wood'?1:3)?' · Pro':'')+'</option>').join('')+'</select>'
  let body=''
  if(sheet==='settings'){
    body=row('language',select('lang',Locale.languages))+'<a href="https://bigpump.cc/privacy/" target="_blank" rel="noopener">'+t('privacy')+' ↗</a>'+
    ['music','sound'].map(k=>row(k,'<input id="'+k+'" type="range" min="0" max="100" value="'+settings[k]+'">')).join('')+
    row('difficulty',select('difficulty',t('tiers').split(',')))+row('wood',select('wood',t('woods').split(',')))+
    ['night','large','manual','hint','auto','motion','vibrate'].map(k=>row(k,'<input id="'+k+'" type="checkbox" '+(settings[k]?'checked':'')+'>')).join('')+
    btn('store','Pro'+(pro?' · '+t('owned'):price?' · '+price:''),'link')
  }else if(sheet==='rules'){
    body=main('learn','♣ '+t('learn'))+[0,1,2].map((i)=>'<p><strong>'+t(['discard','play','count'][i])+'</strong><br>'+t('r'+i)+'</p>').join('')
  }else{
    body=crest+'<p>'+t('free')+'</p><p>'+t('offer')+'</p>'+main('buy',pro?'✓ '+t('owned'):t('buy')+' · '+(price||t('localPrice')),pro||storeState==='pending')+
      btn('restore',t('restore'),'link',storeState==='pending')+(storeState?btn('store',t(storeState),'status'):'')
  }
  const old=modal.dataset.sheet===sheet?modal.querySelector('.scroll')?.scrollTop||0:0
  modal.dataset.sheet=sheet
  modal.innerHTML='<section class="paper"><div class="heading"><h2>'+(sheet==='store'?'Oak Pegs Pro':t(sheet))+'</h2>'+btn('close','×','round',false,t('close'))+'</div><div class="scroll">'+body+'</div></section>'
  const area=modal.querySelector('.scroll')
  area.scrollTop=old
  area.onscroll=()=>area.parentElement.classList.toggle('more',area.scrollHeight-area.clientHeight-area.scrollTop>2)
  area.onscroll()
}
modal.oninput=e=>{
  const el=e.target,k=el.id
  if(!Object.prototype.hasOwnProperty.call(settings,k))return
  const v=k==='lang'?el.value:el.type==='checkbox'?el.checked:Number(el.value)
  if(!pro&&((k==='wood'&&v)||(k==='difficulty'&&v===3)))return open('store')
  settings[k]=v;persist();Hearth.volume(settings)
  if(k==='auto'&&v&&screen==='game'&&match.pending)return land(pegTarget())
  if(el.type!=='range')render()
}
function scores(s,tag){
  const mark=p=>s.dealer===p?'<b class="dealer" aria-label="'+t('crib')+'">D</b>':'●'
  return '<div class="scores"><span>'+mark(0)+' '+t('you')+' '+s.scores[0]+'</span><small>'+tag+'</small><span>'+s.scores[1]+' '+tier()+' '+mark(1)+'</span></div>'
}
const stepper=()=>'<div class="stepper">'+btn('minus','−')+'<output>'+num+'</output>'+btn('plus','+')+btn('two','+2')+btn('ten','+10')+'</div>'
const handRow=(cards,allow,lights=[],active=true)=>'<div class="hand">'+cards.map(c=>card(c,active,!allow.includes(c),lights.includes(c),true)).join('')+'</div>'
function table(starter,stack,count,tag='',backs=0,mark=[]){
  const cut=starter==null?'<i class="back"></i>':card(starter,false,false,mark.includes(starter),true)
  const overlap=Math.max(11,43-164/Math.max(1,stack.length-1))
  const pile=stack.map(c=>card(c,false,false,false,rank(c)===5)).join('')
  const ring=count==null?'':'<div class="ring" style="--angle:'+count/31*360+'deg"><b>'+count+'</b><small>31</small></div>'
  return '<div class="table"><div class="starter">'+cut+'</div><div class="middle">'+
    '<div class="backs">'+'<i class="back"></i>'.repeat(backs)+'</div>'+
    '<div class="stack" style="--overlap:'+overlap+'">'+pile+'</div><small>'+tag+'</small></div>'+ring+'</div>'
}
function groups(e){
  const g=e.groups[group]
  return '<div class="groups">'+(g?btn('prev','‹')+'<span>'+t(g.key)+' +'+g.points+'　'+(group+1)+'/'+e.groups.length+'</span>'+btn('forward','›'):'0')+'</div>'
}
function pegTarget(){
  const next=match.review?.next
  return match.pending||(!settings.auto&&next?.event.p===0&&next.event.points?next:null)
}
function game(){
  const {s,preview,review}=match,pending=pegTarget()
  if(s.phase==='end'&&!pending&&!review)return summary()
  const staged=preview||pending||review?.next
  const e=staged?.event||s.event,phase=s.phase
  const owner=s.index===0?1-s.dealer:s.dealer
  const scoring=phase==='show'&&!pending
  const reporting=scoring&&settings.manual&&owner===0&&!review
  const showing=!!e?.hand&&(!!review||!!pending)
  const crib=showing?e.crib:scoring&&s.index===2
  const available=staged||scoring?[]:phase==='discard'?s.six[0]:phase==='play'&&!s.turn?legal(s.left[0],s.stack):[]
  const left=staged?.left||s.left
  const cards=showing?e.hand:scoring?crib?s.crib:s.hands[owner]:phase==='discard'?s.six[0]:left[0]
  const light=showing?e.groups[group]?.cards||[]:[]
  const dead=!pending&&(phase==='cut'||phase==='discard')
  const stack=scoring||showing?[]:staged?.event.stack||s.stack
  const resetCard=!staged&&e?.reset&&!scoring?short(e.stack[e.stack.length-1])+' ↻  ':''

  const labels=e?.groups.map(g=>t(g.key)+' +'+g.points).join(' · ')||''
  const ai=phase==='play'&&s.turn===1&&!staged
  const info=scoring?(crib?t('crib'):t('count'))+' · '+(owner?tier():t('you')):dead?t('crib')+' · '+(s.dealer?tier():t('you')):resetCard+labels+(e?.pass?' · '+t('go'):'')
  const action=pending?'peg':review?'next':reporting?'confirm':phase==='show'?'count':phase
  const disabled=!!preview||ai||(action==='discard'&&selection.length!==2)||(action==='play'&&selection.length!==1)
  if(preview&&!sheet&&!document.hidden)timer=setTimeout(()=>land(preview),750)
  if(ai&&!sheet&&!document.hidden)timer=setTimeout(()=>transition(Oak.play(s,Oak.publicMove(s,strength()))),e?.points?1350:780)
  const feedback=review?.wrong&&settings.hint?'<strong class="miss">'+t('miss')+'　'+review.num+' → '+e.points+'</strong>':''
  const tag=preview?'<b class="play-score">'+labels+'</b>':showing?(crib?t('crib'):t('count'))+' · '+(e.p?tier():t('you'))+' +'+e.points:info
  return toolbar()+scores(s,'#'+s.seed)+board+table(dead&&!pending?null:s.starter,stack,phase==='play'?Oak.sum(stack):null,tag,scoring||showing?0:(left?.[1].length??6),light)+
    '<div class="bottom">'+feedback+(reporting?stepper():showing?groups(e):'')+handRow(cards,available,light,!scoring&&!showing&&!pending)+
    main(action,ai||preview?'•••':t(action)+(pending?' +'+e.points:''),disabled)+'</div>'
}
function puzzleView(){
  const p=puzzle,report=p.type==='count',strike=p.type==='strike'
  const e=report&&wrong?show(p.hand,p.starter):null,lights=e?.groups[group]?.cards||[]
  return toolbar()+scores(p,date||'№ '+p.id)+board+table(p.starter,p.stack,strike?Oak.sum(p.stack):null,t(p.type),0,lights)+
    '<div class="bottom">'+(wrong?'<strong class="miss">'+t(e?'miss':'retry')+(e?' '+num+' → '+e.points:'')+'</strong>':'')+
    (report?e?groups(e):stepper():'')+handRow(p.hand,strike?legal(p.hand,p.stack):p.hand,lights,!report)+
    main(wrong?'retry':'answer',t(wrong?'retry':'confirm'),!wrong&&!report&&selection.length!==(strike?1:2))+'</div>'
}
function tutorialView(){
  const i=tutorial,h=[4,17,30,49],a=i===0?[...h,12,25]:h
  const content=i===0?handRow(a,[12,25]):i===1?main('tcut',t('cut')):i===2?handRow(h,h.slice(0,3)):i===4?stepper()+main('tcount',t('confirm')):''
  return '<header><span></span>'+btn('skip',t('skip'),'skip')+'</header>'+scores({scores:[i===4?17:15,12]},'♠')+
    '<div class="'+(i===3?'spot':'')+'">'+board+'</div>'+(i===3?'':table(i<2?null:43,i===2?[9]:[],i===2?10:null))+
    '<div class="lesson '+(i===3?'up':'')+'"><b>'+['♣','♦','♥','●','♠'][i]+'　'+(i+1)+' / 5</b><p>'+t('t'+i)+'</p></div>'+
    (i===3?table(43,[9,4],15):'')+
    '<div class="bottom">'+(i===4?'<div class="perfect">'+handRow(h,[],[],false)+'</div>':'')+(content?'<div class="spot">'+content+'</div>':'')+'</div>'
}
function levels(){
  return toolbar()+'<section class="list"><h2>'+t('levels')+'</h2><div class="legend">'+t('legend')+'</div>'+Array.from({length:5},(_,i)=>'<h3>'+['I','II','III','IV','V'][i]+' · '+t('chapters').split(',')[i]+'</h3><div class="grid">'+Array.from({length:12},(_,j)=>{
    const n=i*12+j+1
    return btn('level-'+n,n+'<small>'+(i&&!pro?icon('lock'):stats.done.includes(n)?'✓':['♦','♠','♣'][j%3])+'</small>')
  }).join('')+'</div>').join('')+'</section>'
}
function headline(){
  if(screen==='solved')return (date||t('levels')+' '+puzzle.id)+' · '+t('won')
  const s=match.s
  return t(s.winner?'lost':'won')+' · '+t(Oak.result(s.scores[1-s.winner]))
}
const coaching=new WeakMap()
function fillCoach(){
  const box=$('.coach')
  if(!box)return
  const log=match.log
  function add(i){
    if(!box.isConnected||i>=log.length)return
    const entry=log[i]
    if(!coaching.has(entry))coaching.set(entry,Oak.coach(entry.six,entry.mine))
    const arr=coaching.get(entry),mine=arr.find(x=>x.drop.every(c=>entry.drop.includes(c)))
    const info=x=>x.drop.map(short).join(' ')+'  '+x.net.toFixed(2)
    const row=document.createElement('p')
    row.textContent='#'+(i+1)+'  '+info(mine)+' → '+info(arr[0])
    box.append(row)
    setTimeout(()=>add(i+1),0)
  }
  setTimeout(()=>add(0),0)
}
function summary(){
  const solved=screen==='solved',s=solved?puzzle:match.s
  let body=''
  if(!solved&&pro){
    body='<h3>'+t('coach')+'</h3><small>'+t('ev')+'</small><div class="coach"></div>'
  }else if(!solved)body=btn('store',t('coach')+' · Pro','link')
  else body='<p>'+t(puzzle.type)+'</p>'+handRow(puzzle.hand,[],[],false)
  const result=solved?puzzle:match
  const values={hands:solved?1:match.log.length,best:result.best??'—',pegging:result.pegging??'—',seed:'#'+s.seed}
  const numbers='<dl class="stats">'+Object.entries(values).map(([k,v])=>'<dt>'+t(k)+'</dt><dd>'+v+'</dd>').join('')+'</dl>'
  return toolbar()+'<section class="summary">'+crest+'<h2>'+headline()+'</h2><h1>'+(solved?121:s.scores[0])+' · '+s.scores[1]+'</h1>'+
    btn('share',icon('share')+' '+t('share'),'link')+main(solved?'another':'again',t(solved?'next':'again'))+numbers+body+'</section>'
}
function render(){
  clearTimeout(timer)
  document.documentElement.lang=settings.lang
  document.body.className=['night','large','motion'].filter(k=>settings[k]).join(' ')
  if(screen==="game"&&match.s.phase==="end")screen="summary"
  scene.className=screen
  scene.innerHTML=({home,game,puzzle:puzzleView,levels,lessonMode:tutorialView,summary,solved:summary})[screen]()
  if(screen==='summary'&&pro)fillCoach()
  const root=scene.querySelector('.board')
  if(root){
    const demo=screen==='lessonMode',target=demo?tutorial===3?17:null:screen==='game'?pegTarget()?.scores[0]:null
    const state=demo?{scores:[tutorial===4?17:15,12],rear:[10,7]}:screen==='game'?match.s:screen==='puzzle'?{...puzzle,rear:puzzle.scores.map(x=>x-4)}:{scores:[56,0],rear:[51,0]}
    Board.render(root,state,wood(),target,()=>demo?advance():land(pegTarget()),screen==='home')
  }
  panel()
}
function land(next){
  if(!next)return
  const e=next.event
  if(e?.p===0){
    if(e.hand&&!e.crib)match.best=Math.max(match.best||0,e.points)
    if(e.stack)match.pegging=(match.pegging||0)+e.points
  }
  match.s=next;match.pending=null;match.review=null;match.preview=null
  reset()
  if(e?.points){
    Hearth.sound('peg');vibrate()
    if(e.points===29)Hearth.sound('win')
    else if(e.groups.some(g=>g.key==='run'||g.key==='fifteen'))Hearth.sound('chime')
  }
  if(next.phase==='end'){
    stats.games++;Hearth.sound('win')
    if([3,18,60].includes(stats.games))bridge('review')
  }
  persist();render()
  if(e?.points)Board.burst($('.board'),next.scores[e.p],e.p)
}
function transition(next){
  reset();match.review=null
  if(next.event?.p===1&&next.event.stack&&(next.event.reset||next.phase!=='play')){
    match.preview=next;persist();render()
  }else if(next.event?.p===0&&next.event.points&&!settings.auto){
    match.pending=next;persist();render()
  }else land(next)
}
function advance(){
  if(tutorial===3){Hearth.sound('peg');vibrate()}
  if(tutorial===4||tutorial<0){
    tutorial=-1;screen=origin.screen;selection=origin.selection;num=origin.num;wrong=origin.wrong;group=origin.group
    origin=null;render();return
  }
  tutorial++;reset();render()
}
function chooseCard(c){
  const two=screen==='lessonMode'?tutorial===0:screen==='puzzle'?puzzle.type==='keep':match.s.phase==='discard'
  if(selection.includes(c))selection=selection.filter(x=>x!==c)
  else selection=selection.slice(two?-1:selection.length).concat(c)
  if(screen==='lessonMode'&&selection.length===(two?2:1))return advance()
  render()
}
function tryAnswer(){
  const a=puzzle.type==='count'?num:puzzle.type==='keep'?selection:selection[0]
  if(!Puzzles.solve(puzzle,a)){wrong=true;render();return}
  const strike=puzzle.type==='strike'
  puzzle.pegging=strike?Oak.peg(puzzle.stack,a).points:0
  puzzle.best=strike?0:show(puzzle.type==='keep'?puzzle.hand.filter(c=>!a.includes(c)):puzzle.hand,puzzle.starter).points
  if(date)stats.day=date
  else if(!stats.done.includes(puzzle.id))stats.done.push(puzzle.id)
  Hearth.sound('win');go('solved')
}
function onClick(k){
  if(!['peg','next'].includes(k))Hearth.sound('tap')
  if(['rules','store','settings'].includes(k))return open(k)
  if(k==='close')return open('')
  if(k==='home'||k==='levels')return go(k)
  if(k==='daily')return level(0)
  if(k.startsWith('level-'))return level(+k.slice(6))
  if(k==='classic')return match?go('game'):newGame()
  if(k==='again')return newGame()
  if(k==='share')return share()
  if(k==='learn'){
    origin={screen,selection,num,wrong,group}
    sheet='';screen='lessonMode';tutorial=0;reset();render();return
  }
  if(k==='skip'){tutorial=-1;return advance()}
  if(k==='tcut'){Hearth.sound('cut');return advance()}
  if(k==='tcount'){
    if(num===29){Hearth.sound('win');return advance()}
    $('output').classList.add('miss');return
  }
  if(k==='restore'||k==='buy'){
    if(storeState==='pending')return
    storeState='pending'
    if(!bridge(k))storeState='offline'
    panel();return
  }
  if(k.startsWith('card-'))return chooseCard(+k.slice(5))
  if(['minus','plus','two','ten'].includes(k)){
    num=Math.min(29,Math.max(0,num+({minus:-1,plus:1,two:2,ten:10}[k])))
    $('output').textContent=num;$('output').className='';return
  }
  if(k==='prev'||k==='forward'){
    const n=screen==='puzzle'?show(puzzle.hand,puzzle.starter).groups.length:(match.pending||match.review.next).event.groups.length
    group=(group+n+(k==='forward'?1:-1))%n;render();return
  }
  if(k==='answer')return tryAnswer()
  if(k==='retry'){reset();render();return}
  if(k==='another')return date?go('home'):puzzle.id<60?level(puzzle.id+1):go('levels')
  const s=match.s
  if(k==='discard'){
    const drop=Oak.choose(s.six[1],strength(),!!s.dealer,[s.scores[1],s.scores[0]])
    match.log.push({six:s.six[0],mine:!s.dealer,drop:selection})
    Hearth.sound('deal');transition(Oak.discard(s,[selection,drop]))
  }else if(k==='cut'){Hearth.sound('cut');transition(Oak.cut(s))}
  else if(k==='play')transition(Oak.play(s,selection[0]))
  else if(k==='peg')land(pegTarget())
  else if(k==='count'||k==='confirm'){
    const next=Oak.reveal(s)
    match.review={next,num,wrong:k==='confirm'&&next.event.points!==num}
    reset();persist();render()
  }else if(k==='next'){
    if(match.review)transition(match.review.next)
    else {Hearth.sound('deal');transition(Oak.next(s))}
  }
}
stage.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b||b.disabled||!stage.contains(b)||(!modal.hidden&&!modal.contains(b)))return
  onClick(b.dataset.do)
})
async function share(){
  const c=document.createElement('canvas');c.width=1080;c.height=1350
  const g=c.getContext('2d'),s=screen==='solved'?{...puzzle,scores:[121,puzzle.scores[1]],rear:puzzle.scores}:match.s
  const bg=g.createRadialGradient(510,520,10,510,630,1000)
  bg.addColorStop(0,'#28604b');bg.addColorStop(1,'#071e16')
  g.fillStyle=bg;g.fillRect(0,0,1080,1350)
  g.strokeStyle='#d4aa65';g.lineWidth=4;g.strokeRect(38,38,1004,1274);g.strokeRect(51,51,978,1248)
  g.textAlign='center'
  const text=(str,y,size,color='#f8e6c2')=>{g.fillStyle=color;g.font='bold '+size+'px Georgia,serif';g.fillText(str,540,y,940)}
  text('♣　♦　♠　♥',165,55,'#deb36b');text('Oak Pegs',340,158)
  text(headline(),505,65);text(s.scores.join('  ·  '),720,160,'#eac175')
  g.save();g.translate(65,825);g.scale(.95,.95);g.drawImage(Board.face(wood().wood),0,0,1000,356)
  for(const p of [1,0])for(const n of [s.scores[p],s.rear[p]])Board.pin(g,...Board.point(n,p*2),p)
  g.restore();text('#'+s.seed,1250,42)
  const url=c.toDataURL('image/png')
  if(bridge('share',url.split(',')[1]))return
  const blob=await new Promise(r=>c.toBlob(r))
  const files=[new File([blob],'OakPegs.png',{type:'image/png'})]
  if(location.protocol!=='file:'&&navigator.canShare?.({files})){
    try{await navigator.share({files});return}catch(e){if(e.name==='AbortError')return}
  }
  const a=document.createElement('a');a.download='OakPegs.png';a.href=url;a.click()
}
function size(){
  const w=Math.round(window.visualViewport?.width||innerWidth||document.documentElement.clientWidth||stage.clientWidth)
  const h=Math.round(window.visualViewport?.height||innerHeight||document.documentElement.clientHeight)
  if(w<100||h<100){
    stage.style.height='100dvh'
    stage.style.setProperty('--unit','1px')
    return
  }
  stage.style.height=h+'px'
  stage.style.setProperty('--unit',Math.max(0.55,Math.min(w/390,h/745,1.52))+'px')
  modal.querySelector('.scroll')?.onscroll()
}
window.oakResize=size
new ResizeObserver(size).observe(document.documentElement)
new ResizeObserver(size).observe(stage)
window.visualViewport?.addEventListener('resize',size)
window.addEventListener('resize',size)
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearTimeout(timer);else render()})
size();persist();render();Hearth.boot(settings);bridge('products')
requestAnimationFrame(size)
setTimeout(size,200)
})()
