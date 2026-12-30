'use strict'
const E=FP, $=selector=>document.querySelector(selector), stage=$('#stage'), main=$('main'), sheet=$('aside')
const difficulties=['novice','club','expert','master','gm'],boards=['walnut','pearl','onyx','marble']
const int=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max
function read(key){try{return JSON.parse(localStorage.getItem('fp1.'+key))}catch{return null}}
function write(key,v){try{localStorage.setItem('fp1.'+key,JSON.stringify(v))}catch{console.warn('Storage unavailable')}}
const prefs=read('options')||{}
let lang=I18N.codes.includes(prefs.lang)?prefs.lang:I18N.detect(navigator.language)
let music=int(prefs.music,0,100)?prefs.music:72,sound=int(prefs.sound,0,100)?prefs.sound:85
let level=int(prefs.level,0,4)?prefs.level:1, theme=int(prefs.theme,0,3)?prefs.theme:0
let reduced=typeof prefs.reduced==='boolean'?prefs.reduced:matchMedia('(prefers-reduced-motion: reduce)').matches
let pro=false,price='',phase='',modal='',origin='',game=null,saved=null,selected=null,options=[],heat={},markers={},busy=false,serial=0
let draft={two:false,real:false,target:1},completed=read('solved')
if(!Array.isArray(completed))completed=[]
const t=k=>I18N.dict[k][I18N.codes.indexOf(lang)]
const side=s=>t(s===1?'ivory':'slate')
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const icons={
 settings:'<circle cx="12" cy="12" r="3"/><path d="m10 2 4 0 1 3 2 1 3-1 2 4-2 2v2l2 2-2 4-3-1-2 1-1 3h-4l-1-3-2-1-3 1-2-4 2-2v-2L2 9l2-4 3 1 2-1z"/>',
 rules:'<path d="M7 8a5 5 0 1 1 8 4q-3 2-3 4M12 20v.1"/>',
 home:'<path d="M3 10 12 3l9 7v11h-7v-7h-4v7H3z"/>',
 undo:'<path d="M3 10h11a6 6 0 1 1 0 12h-3M9 4l-6 6 6 6"/>',
 close:'<path d="M5 5l14 14M19 5 5 19"/>',
 daily:'<circle cx="12" cy="12" r="5"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
 puzzles:'<path d="M12 2 22 12 12 22 2 12zM12 8l4 4-4 4-4-4z"/>',
 proof:'<path d="m12 2 9 4q0 12-9 16Q3 18 3 6Z M8 11l3 3 5-6"/>',
 pro:'<path d="M2 6l5 4 5-7 5 7 5-4-3 12H5zM6 21h12"/>',
 play:'<rect x="3" y="3" width="18" height="18" rx="4"/><path stroke-width="3.4" d="M8 8h.01M12 12h.01M16 16h.01"/>'
}
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8">'+icons[k]+'</svg>'
function btn(id,content,cls='',attr=''){
  return '<button data-do="'+id+'" class="'+cls+'" '+attr+'>'+content+'</button>'
}
const tool=id=>btn(id,icon(id),'icon','aria-label="'+t(id)+'"')
const row=(name,el)=>'<label class="row"><span>'+t(name)+'</span>'+el+'</label>'
const check=(id,x)=>'<input type="checkbox" id="'+id+'" '+(x?'checked':'')+'>'
function select(id,list,value,limit=99){
  return '<select id="'+id+'">'+list.map((k,i)=>'<option value="'+i+'" '+(value===i?'selected':'')+'>'+k+(!pro&&i>=limit?' · Pro':'')+'</option>').join('')+'</select>'
}
function applyPrefs(){
  document.documentElement.lang=lang
  document.documentElement.dir=lang==='ar'?'rtl':'ltr'
  stage.classList.toggle('reduced',reduced)
  Sound.levels(music/100,sound/100)
  write('options',{lang,music,sound,level,theme,reduced})
}
function native(action,data=''){
  const handler=window.webkit?.messageHandlers?.fairpip
  if(handler)handler.postMessage({action,data})
  else if(window.FairPipAndroid)FairPipAndroid.send(action,data)
  else if(action==='buy'||action==='restore')window.fairStore('unavailable')
  else return false
  return true
}
window.fairStore=(event,localPrice,owned)=>{
  if(typeof localPrice==='string'&&localPrice)price=localPrice
  if(typeof owned==='boolean')pro=owned
  if(event!=='products')phase=event
  else if(owned||phase!=='pending')phase=''
  if(modal==='shop')shop(false)
  else if(modal==='settings')settings()
  else if(!game&&!modal)home()
}
function show(id,title,html){
  modal=id;sheet.hidden=false
  sheet.innerHTML='<section role="dialog" aria-modal="true"><header><h2>'+title+'</h2>'+tool('close')+'</header><div class="scroll">'+html+'</div></section>'
}
function close(){
  sheet.hidden=true;sheet.innerHTML='';modal=''
}
function settings(){
  const range=(id,x)=>'<input type="range" min="0" max="100" id="'+id+'" value="'+x+'">'
  show('settings',t('settings'),
    row('language',select('language',I18N.names,I18N.codes.indexOf(lang)))+
    btn('privacy',t('privacy')+' ↗','flat')+
    row('music',range('music',music))+row('effects',range('sound',sound))+
    row('opponent',select('level',difficulties.map(t),pro?level:Math.min(1,level),2))+
    row('board',select('theme',boards.map(t),pro?theme:0,1))+
    row('motion',check('motion',reduced))+btn('shop','Pro '+esc(price)))
}
function shop(load=true){
  if(load)origin=modal
  show('shop','FairPip Pro',[
    ['gm','expert','master'],['risk','errors'],['puzzles','11–60'],['double','3 / 5 / 7'],['pearl','onyx','marble']
  ].map(list=>'<p>✦ '+list.map(k=>I18N.dict[k]?t(k):k).join(' · ')+'</p>').join('')+
    (pro?'<h2>✓ Pro</h2>':btn('buy',t('buy')+' · '+esc(price||'Pro'),'primary',phase==='pending'?'disabled':''))+
    btn('restore',t('restore'))+(I18N.dict[phase]?'<p class="gold">'+t(phase)+'</p>':'')+btn('privacy',t('privacy')+' ↗','flat'))
  if(load)native('products')
}
function rules(){
  show('rules',t('rules'),btn('learn',t('learn'),'primary')+['dir','both','strike','gate','read','finish','cube','score'].map(k=>'<p>◇ '+t(k)+'</p>').join('')+'<p>'+[1,2,3].map((n,i)=>t(['single','gammon','backgammon'][i])+' ×'+n).join(' · ')+'</p>')
}
function setup(){
  show('setup',t('new'),row('two',check('two',draft.two))+
    (!draft.two?row('opponent',select('level',difficulties.map(t),pro?level:Math.min(1,level),2)):'')+
    row('real',check('real',draft.real))+row('points',select('target',[1,3,5,7],[1,3,5,7].indexOf(draft.target),1))+
    (saved&&!saved.end?.over?'<p>'+t('replace')+'</p>':'')+btn('begin',t('play'),'primary'))
}
function catalog(){
  show('catalog',t('puzzles'),Puzzles.chapters.map((k,j)=>'<b>'+t(k)+'</b><div class="grid">'+
    Array.from({length:12},(_,i)=>{
      const n=j*12+i+1
      return btn('p'+n,n+(!pro&&n>10?'<small> ◇</small>':''),completed.includes(n)?'done':!pro&&n>10?'lock':'')
    }).join('')+'</div>').join(''))
}
function home(){
  serial++;busy=false;game=null;close()
  main.className='home'
  main.innerHTML='<nav>'+tool('rules')+btn('shop',icon('pro')+' Pro'+(pro?' ✓':''),'pro')+tool('settings')+'</nav>'+
   '<div class="hero"><canvas width="640" height="290"></canvas></div><div class="title"><h1>FairPip</h1><p>'+t('subtitle')+'</p></div>'+
   '<div class="menu '+(saved?'saved':'')+'">'+btn(saved?'resume':'new',icon('play')+t(saved?'resume':'play'),'primary')+
   btn('daily',icon('daily')+t('daily'))+btn('puzzles',icon('puzzles')+t('puzzles'))+
   btn('new',t('new'),'flat wide extra')+'</div>'
  const c=$('.hero canvas').getContext('2d')
  Art.stone(c,179,153,-1,100);Art.stone(c,424,144,1,106)
  Art.die(c,269,199,5,-.24,134);Art.die(c,407,199,3,.15,125)
}
function save(){
  if(!game||game.lesson||game.puzzle)return
  saved=game;write('game',game)
}
function restore(){
  try{
    const g=read('game'),m=g.m
    if(!E.valid(g.b)||![-1,1].includes(g.s)||![1,3,5,7].includes(m.target)||![1,2,4,8,16,32,64].includes(m.cube)||
       !Array.isArray(m.score)||m.score.length!==2||!m.score.every(n=>int(n,0,198))||![-1,0,1].includes(m.owner)||
       !['open','roll','move','offer','end'].includes(g.phase)||!Array.isArray(g.packs)||!g.packs.length||
       !g.packs.every(p=>p.log.every(pair=>pair.length===2&&pair.every(d=>int(d,1,6)))&&(g.real||Fair.verify(p,p.log)))||
       !g.pair.every(n=>int(n,1,6))||!g.roll.every(n=>int(n,1,6))||g.roll.length>4||
       !Array.isArray(g.moves)||!Array.isArray(g.stats.top)||!['turns','hits','chain','errors','humans'].every(k=>int(g.stats[k],0,1e6)))return null
    if(g.puzzle||g.lesson||typeof g.two!=='boolean'||typeof g.real!=='boolean'||
       (g.phase==='end')!==Boolean(g.end)||g.stats.top.length>3||
       g.stats.top.some(x=>!x||!int(x.turn,1,g.stats.turns)||!int(x.delta,0,100)||
       (x.side!=null&&![1,-1].includes(x.side))||!Number.isFinite(x.loss)||typeof x.path!=='string'||typeof x.best!=='string'))return null
    if(!g.real&&!g.packs.every((p,i)=>i===g.packs.length-1||p.log.length===256))return null
    const last=g.packs.at(-1).log.at(-1)||g.packs.at(-2)?.log.at(-1)
    if(g.pair.length&&g.pair.join()!==last?.join())return null
    if(g.phase==='offer'&&!E.canDouble(m,g.s))return null
    if(g.phase==='roll'&&(g.pair.length||g.moves.length||g.roll.length))return null
    delete g.plan
    delete g.manualReady
    if(g.phase==='move'){
      if(!E.valid(g.start)||g.pair.length!==2)return null
      let b=g.start,r=E.dice(...g.pair)
      for(const m of g.moves){
        if(!E.choices(b,g.s,r).some(x=>E.same(x,m)&&x.hit===m.hit))return null
        b=E.play(b,g.s,m);r.splice(r.indexOf(m.die),1)
      }
      if(b.join()!==g.b.join()||r.join()!==g.roll.join())return null
    }
    if(g.phase==='end'&&(!g.end||g.end.over!==(Math.max(...m.score)>=m.target)||!int(g.end.mult,1,3)||![-1,1].includes(g.end.winner)))return null
    return g
  }catch{return null}
}
function pack(real){return real?{log:[]}:{...Fair.make(),log:[]}}
function blank(){
  return {b:E.initial(),s:1,roll:[],pair:[],moves:[],m:E.match(),phase:'open',stats:{turns:0,hits:0,chain:0,errors:0,humans:0,top:[]}}
}
function begin(m=E.match(draft.target),two=draft.two,real=draft.real){
  game={...blank(),m,two,real,packs:[pack(real)]}
  loadTable()
}
function localDate(){
  const d=new Date()
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
function puzzle(id){
  if(id>10&&!pro)return shop()
  const p=id?Puzzles.get(id):Puzzles.daily(localDate())
  game={...blank(),two:true,puzzle:p,daily:!id,b:p.b,start:p.b,pair:p.roll,roll:p.roll.slice(),phase:'move'}
  loadTable()
}
function lesson(n){
  const [from,to,die,other,key]=[
    [13,9,4,{1:-2,18:-13,6:14},'dir'],[9,6,3,{6:-1,18:-14,5:14},'strike'],
    [8,5,3,{5:1,6:13,17:-15},'gate'],[7,5,2,{5:1,4:-1,18:-14,6:13},'read'],[3,-1,5,{19:-15},'finish']
  ][n-1]
  const b=Object.assign(Array(26).fill(0),other,{[from]:1})
  game={...blank(),two:true,lesson:n,from,to,key,b,start:b,pair:[die],roll:[die],phase:'move'}
  loadTable()
}
function loadTable(){
  close();serial++;busy=false;selected=game.lesson?game.from:null
  main.className='game'
  main.innerHTML='<nav></nav><div class="table"><div class="line"></div><canvas id="board" width="1560" height="1728" dir="ltr"></canvas></div><div class="dock"></div>'
  const c=$('#board')
  c.onpointerdown=down;c.onpointermove=drag;c.onpointerup=up;c.onpointercancel=()=>{pointer=null;draw()}
  update()
  if(game.end)summary()
  else if(game.phase==='offer')offer()
}
function resize(){
  if(!main.clientWidth||!main.clientHeight)return
  const table=$('.table')
  if(!table)return
  const wide=matchMedia('(min-aspect-ratio:6/5)').matches
  const h=main.clientHeight-(wide?44:$('nav').offsetHeight+$('.dock').offsetHeight+68)
  table.style.width=Math.max(130,Math.min(600,h*Art.W/Art.H,wide?main.clientWidth-Math.max(255,main.clientWidth*.32)-14:main.clientWidth))+'px'
}
new ResizeObserver(resize).observe(stage)
function viewport(){
  const vh = Math.round(window.visualViewport?.height || innerHeight || document.documentElement.clientHeight)
  const vw = Math.round(window.visualViewport?.width || innerWidth || document.documentElement.clientWidth)
  if(vh<100||vw<100){
    stage.style.height='100dvh'
    return
  }
  stage.style.height=vh+'px'
  resize()
}
window.fairResize = viewport
new ResizeObserver(viewport).observe(document.documentElement)
window.visualViewport?.addEventListener('resize',viewport)
window.addEventListener('resize',viewport)
viewport()
requestAnimationFrame(viewport)
setTimeout(viewport, 200)
const automated=()=>game&&!game.two&&game.s===-1
const current=()=>game.packs.at(-1)
const proofHash=()=>game.packs[0].hash.slice(0,10)
const canAct=()=>game&&!busy&&!modal&&!automated()&&game.phase==='move'&&options.length
const format=m=>(m.from===25||m.from===0?'▥':m.from)+'/'+(m.to<0?'↗':m.to)+(m.hit?'*':'')
const notation=path=>path.map(format).join(' ')
const chance=score=>Math.round(100/(1+Math.exp(-score/36)))
function draw(extra={}){
  if(!game)return
  const g=game,used=g.pair.map((d,i)=>g.pair[0]===g.pair[1]?g.moves.length>=2*(i+1):!g.roll.includes(d))
  Art.paint($('#board'),{...g,theme:pro?theme:0,selected,options:automated()?[]:options,heat,markers,used,focus:g.lesson&&!g.moves.length?[g.from,g.to]:null,...extra})
}
function update(){
  save()
  const g=game,s=g.s,m=g.m,practice=g.puzzle||g.lesson,auto=automated()
  options=g.phase==='move'?E.choices(g.b,s,g.roll):[]
  if(g.lesson)options=options.filter(m=>m.from===g.from&&m.to===g.to)
  const showRisk=g.lesson===4||(g.coach&&(pro||g.puzzle))
  heat=showRisk?E.risk(g.b,s):{};markers={}
  let compare=''
  if(showRisk&&selected!=null){
    for(const a of options.filter(m=>m.from===selected)){
      const b=E.play(g.b,s,a),risk=E.risk(b,s)
      if(a.to>0)markers[a.to]=risk[a.to]||0
      const score=E.evaluate(b,s,true)
      const delta=chance(score)-chance(E.evaluate(g.b,s,true))
      const before=heat[a.to]==null?'':heat[a.to]+'/36 → '
      compare+='<span><bdi dir="ltr">'+format(a)+' · '+before+(risk[a.to]||0)+'/36</bdi> · '+t('chance')+' <bdi dir="ltr">'+chance(score)+'% ('+(delta>0?'+':'')+delta+')</bdi></span>'
    }
  }
  $('nav').innerHTML=tool('home')+(practice?'<b>'+(g.lesson?g.lesson+' / 5':g.daily?t('daily'):g.puzzle.id+' / 60')+'</b>':
    btn('proof',g.real?icon('play'):icon('proof')+' <bdi dir="ltr">'+current().hash.slice(0,8)+'</bdi>','hash','aria-label="'+t('proof')+'"'))+
    (g.lesson?'':btn('risk','◉ 36',g.coach?'on':'','aria-label="'+t('risk')+'"'))+tool('rules')+tool('settings')
  const p=E.pip(g.b,1),q=E.pip(g.b,-1)
  const cube=m.crawford?'Crawford':'×'+m.cube+(m.owner===1?' ○':m.owner===-1?' ●':'')
  $('.line').innerHTML='<span class="'+(s===1?'active':'')+'">○ '+p+'</span><span>Δ '+(p-q>0?'+':'')+(p-q)+'</span>'+
    (m.target>1?'<b class="cube">'+cube+'</b>':'')+
    (practice?'':'<b>'+m.score.join(' – ')+' / '+m.target+'</b>')+'<span class="'+(s===-1?'active':'')+'">'+q+' ●</span>'
  let note='',action=''
  if(g.lesson)note=t(g.key)+' <bdi dir="ltr">'+g.from+' → '+(g.to<0?'↗':g.to)+'</bdi>'
  if(g.puzzle)note=t(g.puzzle.chapter)+(g.puzzle.goal?' · '+g.puzzle.goal:'')
  if(g.end)action=btn('summary',t('win'),'primary')
  else if(g.phase==='offer')action=btn('offer',t('double'))
  else if(g.phase==='open'||g.phase==='roll'){
    const key=g.phase==='open'?(g.tie?'tie':'start'):'roll'
    if(m.target>1)action+=btn('double',cube,'',g.phase==='roll'&&!auto&&E.canDouble(m,s)?'aria-label="'+t('double')+'"':'disabled')
    const thinking=auto&&(!g.real||!g.manualReady)
    action+=btn('roll',(thinking?'…':(g.phase==='open'?'':s===1?'○ ':'● ')+t(key)),'primary',thinking?'disabled':'')
  }else if(auto)action='<b>● '+t('cpu')+' …</b>'
  else{
    if(g.moves.length)action+=tool('undo')
    if(!options.length)action+=btn('confirm',t(g.moves.length?(g.lesson?'next':'confirm'):'pass'),'primary')
    else if(options.some(m=>m.from===selected&&m.to===-1))action+=btn('off',t('off')+' ↗','primary')
    else action+='<b>'+(s===1?'○ ':'● ')+t('move')+' · '+g.roll.join(' · ')+'</b>'
  }
  $('.dock').innerHTML=(note?'<div class="note">'+note+'</div>':'')+(compare?'<div class="compare">'+compare+'</div>':'')+'<div class="actions">'+action+'</div>'
  resize();draw();schedule()
}
let timer
function schedule(){
  clearTimeout(timer)
  if(busy||modal||!game||document.hidden||!automated())return
  const g=game
  timer=setTimeout(()=>{
    if(game!==g||busy||modal||document.hidden)return
    if(g.phase==='roll'){
      if(g.manualReady)return
      const score=E.evaluate(g.b,-1,true)
      if(E.canDouble(g.m,-1)&&score>34&&g.m.score[1]+g.m.cube<g.m.target)return propose()
      if(!g.real)roll()
      else{g.manualReady=true;update()}
    }else if(g.phase==='move'){
      if(!options.length)return confirmTurn()
      if(!g.plan?.length)g.plan=E.ai(g.b,-1,g.roll,pro?level:Math.min(1,level))
      move(g.plan.shift())
    }
  },reduced?120:550)
}
function animate(ms,frame,done){
  const id=serial
  busy=true
  if(reduced){busy=false;done();return}
  const start=performance.now()
  function tick(now){
    if(id!==serial)return
    const t=Math.min(1,(now-start)/ms)
    if(t<1){frame(Math.max(0,t));requestAnimationFrame(tick)}
    else{busy=false;done()}
  }
  requestAnimationFrame(tick)
}
let pointer=null
function local(e){
  const r=$('#board').getBoundingClientRect()
  const x=(e.clientX-r.left)*Art.W/r.width,y=(e.clientY-r.top)*Art.H/r.height
  return {x,y,i:Art.locate(x,y,game.s)}
}
function down(e){
  if(!canAct()||!e.isPrimary)return
  const p=local(e)
  pointer={...p,id:e.pointerId}
  e.target.setPointerCapture(e.pointerId)
}
function drag(e){
  if(!pointer||pointer.id!==e.pointerId||!canAct())return
  const p=local(e)
  if(Math.hypot(p.x-pointer.x,p.y-pointer.y)>14&&options.some(m=>m.from===pointer.i)){
    if(selected!==pointer.i){selected=pointer.i;update()}
    pointer.drag=true
    draw({fly:{...p,from:selected}})
  }
}
function up(e){
  if(!pointer||pointer.id!==e.pointerId||!canAct())return
  const p=local(e),dragged=pointer.drag
  pointer=null
  const a=options.find(m=>m.from===selected&&m.to===p.i)
  if(a)return move(a,dragged)
  if(!game.lesson)selected=options.some(m=>m.from===p.i)?p.i:null
  update()
}
function move(m,dragged=false){
  const g=game
  if(!m||!options.some(x=>E.same(m,x)))return
  const [x,y]=Art.pos(m.from,Math.min(4,Math.abs(g.b[m.from])-1))
  const [u,v]=Art.pos(m.to,m.to<0?0:Math.min(4,Math.max(0,g.b[m.to]*g.s)),g.s)
  animate(dragged?70:automated()?395:210,a=>{
    const f=dragged?1:a*a*(3-2*a)
    draw({fly:{from:m.from,x:x+(u-x)*f,y:y+(v-y)*f-38*Math.sin(f*Math.PI)}})
  },()=>{
    g.b=E.play(g.b,g.s,m);g.moves.push(m);g.roll.splice(g.roll.indexOf(m.die),1)
    Sound.effect(m.hit?'hit':m.to<0?'off':'move')
    selected=null;update()
  })
}
function undo(){
  const g=game
  if(g.phase!=='move'||automated()||!g.moves.length)return
  g.moves.pop();g.b=g.start;g.roll=g.lesson?g.pair.slice():E.dice(...g.pair)
  for(const m of g.moves){g.b=E.play(g.b,g.s,m);g.roll.splice(g.roll.indexOf(m.die),1)}
  selected=g.lesson?g.from:null;update()
}
function roll(pair){
  const g=game
  if(!['open','roll'].includes(g.phase))return
  if(g.real&&!pair){
    show('real',t('real'),'<p>'+ (g.phase==='open'?'○ × ●':side(g.s))+'</p><div class="grid">'+Array.from({length:36},(_,i)=>btn('d'+i,(1+Math.floor(i/6))+'·'+(i%6+1))).join('')+'</div>')
    return
  }
  close()
  const list=current()
  const [a,b]=pair||Fair.draw(list,list.log.length)
  Sound.effect('shake')
  animate(650,spin=>draw({pair:[a,b],spin,used:[]}),()=>{
    Sound.effect('dice')
    list.log.push([a,b])
    if(!g.real&&list.log.length===256)g.packs.push(pack(false))
    g.pair=[a,b]
    if(g.phase==='open'){
      if(a===b){g.tie=true;update();return}
      g.s=a>b?1:-1
    }
    delete g.manualReady;delete g.plan;g.roll=E.dice(a,b);g.start=g.b;g.moves=[];g.phase='move'
    update()
  })
}
function confirmTurn(){
  const g=game
  if(g.phase!=='move'||options.length)return
  if(g.lesson){
    if(g.lesson<5)return lesson(g.lesson+1)
    Sound.effect('win');home();return
  }
  if(g.puzzle){
    const win=Puzzles.won(g.puzzle,g.b)
    if(win){
      Sound.effect('win')
      if(!g.daily&&!completed.includes(g.puzzle.id)){completed.push(g.puzzle.id);write('solved',completed)}
    }
    show('solved',win?t('solved'):t('retry'),win?btn(g.daily?'home':g.puzzle.id<60?'p'+(g.puzzle.id+1):'puzzles',t('next'),'primary'):btn('retry',t('retry'),'primary'))
    return
  }
  const stats=g.stats
  stats.turns++;stats.hits+=g.moves.filter(m=>m.hit).length
  stats.chain=Math.max(stats.chain,E.prime(g.b,g.s))
  if(!automated()&&g.moves.length){
    stats.humans++
    const best=E.rank(g.start,g.s,E.dice(...g.pair),2)[0]
    const loss=best.score-E.evaluate(g.b,g.s,true)
    if(loss>6){
      stats.errors++
      stats.top.push({turn:stats.turns,side:g.s,path:notation(g.moves),best:notation(best.path),loss,delta:chance(best.score)-chance(best.score-loss)})
      stats.top.sort((a,b)=>b.loss-a.loss);stats.top.length=Math.min(3,stats.top.length)
    }
  }
  if(E.off(g.b,g.s)===15)return finish(g.s,E.result(g.b,g.s))
  g.s=-g.s;g.phase='roll';g.pair=[];g.moves=[];g.roll=[];delete g.plan
  selected=null;update()
}
function propose(){
  const g=game
  if(g.phase!=='roll'||!E.canDouble(g.m,g.s))return
  g.phase='offer';update();offer()
}
function offer(){
  const g=game
  if(!g.two&&g.s===1){
    const drop=E.evaluate(g.b,-1,true)<-52
    if(!drop)accept()
    busy=true
    const banner=document.createElement('div')
    banner.className='decision'
    banner.setAttribute('role','status')
    banner.textContent=t(drop?'cpuDrop':'cpuTake')+' · ×'+g.m.cube
    $('.actions').replaceChildren(banner)
    Sound.effect(drop?'hit':'off')
    setTimeout(()=>{
      if(game!==g)return
      busy=false
      if(drop)finish(1,1)
      else update()
    },1800)
    return
  }
  show('offer',t('double')+' ×'+g.m.cube*2,'<h2>'+side(-g.s)+'</h2>'+btn('take',t('take'),'primary')+btn('drop',t('drop')))
}
function accept(){
  const g=game;close()
  g.m=E.take(g.m,g.s);g.phase='roll';update()
}
function finish(winner,mult){
  const g=game
  close()
  g.m=E.award(g.m,winner,mult)
  g.end={winner,mult,over:g.m.over};g.phase='end'
  Sound.effect('win');update();summary()
  const count=(Number(read('finished'))||0)+1;write('finished',count)
  if(count===3||count===20||count===80)native('review')
}
function proof(){
  const g=game
  show('proof',t('proof'),g.packs.map(p=>{
    const valid=!g.real&&Fair.verify(p,p.log)
    return (g.real?'<b>'+t('real')+'</b>':'<b>SHA-256 · '+t(valid?'verified':'failed')+'</b><code>'+esc(p.hash)+'</code><details><summary>'+t('seed')+'</summary><code>'+esc(p.seed)+'</code></details><small>'+t('reveal')+'</small><small>'+p.log.length+' / 256</small>')+
      '<code>'+p.log.map(([a,b],i)=>(i+1)+'　'+a+' · '+b+(g.real?'':valid?' ✓':' ×')).join('<br>')+'</code>'+
      (g.real?'':'<details><summary>SHA-256 · 256</summary><code>'+esc(p.seed)+'|'+p.pairs.flat().join('')+'</code></details>')
  }).join(''))
}
const badge=()=>t(['single','gammon','backgammon'][game.end.mult-1])+' ×'+game.end.mult
const rate=()=>Math.round(100*game.stats.errors/Math.max(1,game.stats.humans))+'%'
// Older saves only recorded the turn. A drop happens before the next turn.
function mistakeSide(g,x){
  const last=E.off(g.b,g.end.winner)===15?g.s:-g.s
  return x.side??((g.stats.turns-x.turn)%2?-last:last)
}
function summary(){
  const g=game
  show('summary',side(g.end.winner)+' · '+t('win'),'<h2 dir="ltr">'+g.m.score.join(' – ')+' · <bdi>'+badge()+'</bdi></h2>'+
   '<div class="stats">'+['turns','hits','chain','errors'].map(k=>'<div>'+t(k)+'<b>'+g.stats[k]+(k==='errors'?' · '+rate():'')+'</b></div>').join('')+'</div>'+
   (pro?g.stats.top.map(x=>'<p>'+(g.two?(mistakeSide(g,x)===1?'○ ':'● '):'')+'#'+x.turn+' <bdi dir="ltr">'+esc(x.path)+'</bdi><br><b>'+t('best')+' <bdi dir="ltr">'+esc(x.best)+'　+'+x.delta+'%</bdi></b></p>').join(''):btn('shop',t('best')+' · Pro'))+
   btn('proof',g.real?t('real'):'SHA-256 · '+proofHash())+
   btn('share',t('share'))+btn('next',t(g.m.over?'new':'next'),'primary')+btn('home',t('home'),'flat'))
}
function card(){
  const g=game,canvas=document.createElement('canvas'),c=canvas.getContext('2d')
  canvas.width=1080;canvas.height=1350;canvas.id='card'
  c.fillStyle=Art.grad(c,0,0,1080,1350,'#502a17','#21100b','#412010');c.fillRect(0,0,1080,1350)
  Art.rect(c,23,23,1034,1304,34,null,'#d9ab71',4)
  const text=(v,y,z)=>Art.label(c,v,540,y,z,'#ffe4b0')
  text('FairPip',95,66)
  text(side(g.end.winner)+'  ·  '+g.m.score.join(' – ')+'  ·  '+badge(),184,42)
  const img=document.createElement('canvas');img.width=1560;img.height=1728
  Art.paint(img,{...g,theme:pro?theme:0})
  c.drawImage(img,130,230,820,908)
  text(t('errors')+'   '+rate(),1194,36)
  text(g.real?t('real'):'SHA-256   '+proofHash(),1264,32)
  show('card',t('share'),'<div id="preview"></div>'+btn('export',t('share'),'primary'))
  $('#preview').append(canvas)
}
async function share(){
  const canvas=$('#card')
  if(native('share',canvas.toDataURL().split(',')[1]))return
  const blob=await new Promise(cb=>canvas.toBlob(cb))
  const file=new File([blob],'FairPip.png',{type:'image/png'})
  if(navigator.canShare?.({files:[file]}))return navigator.share({files:[file]}).catch(()=>{})
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file.name;a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function back(){
  if(busy)return true
  if(modal){
    const prev=modal;close()
    if(prev==='shop'&&origin==='settings')settings()
    else if(prev==='shop'&&origin==='setup')setup()
    else if(prev==='shop'&&origin==='catalog')catalog()
    else if(prev==='card'||(game?.end&&['proof','shop'].includes(prev)))summary()
    else if(game)update()
    schedule();return true
  }
  if(game){home();return true}
  return false
}
window.fairBack=back
window.fairActive=on=>Sound.foreground(on)
document.addEventListener('visibilitychange',schedule)
document.addEventListener('keydown',e=>{if(e.key==='Escape')back()})
sheet.addEventListener('input',e=>{
  const x=e.target
  if(x.id==='music'||x.id==='sound'){
    if(x.id==='music')music=+x.value
    else sound=+x.value
    applyPrefs()
  }
})
sheet.addEventListener('change',e=>{
  const x=e.target,v=+x.value
  switch(x.id){
    case 'language':lang=I18N.codes[v];break
    case 'level':if(!pro&&v>1)return shop();level=v;break
    case 'theme':if(!pro&&v>0)return shop();theme=v;break
    case 'motion':reduced=x.checked;break
    case 'two':draft.two=x.checked;break
    case 'real':draft.real=x.checked;break
    case 'target':if(!pro&&v>0)return shop();draft.target=[1,3,5,7][v];break
    case 'sound':Sound.effect('move');return
    default:return
  }
  applyPrefs()
  if(modal==='settings'){if(game)update();else home();settings()}else setup()
})
stage.addEventListener('click',e=>{
  if(busy)return
  const el=e.target.closest('button')
  if(!el||el.disabled||modal&&!sheet.contains(el))return
  const id=el.dataset.do
  if(/^p\d+$/.test(id))return puzzle(+id.slice(1))
  if(/^d\d+$/.test(id)){const n=+id.slice(1);return roll([1+Math.floor(n/6),1+n%6])}
  switch(id){
    case 'close':return back()
    case 'settings':return settings()
    case 'privacy':if(!native('privacy'))window.open('https://bigpump.cc/privacy/','_blank','noopener');break
    case 'shop':return shop()
    case 'buy':case 'restore':phase='pending';shop(false);native(id);break
    case 'home':return home()
    case 'rules':return rules()
    case 'learn':return lesson(1)
    case 'new':draft={two:false,real:false,target:1};return setup()
    case 'begin':return begin()
    case 'resume':game=saved;return loadTable()
    case 'puzzles':return catalog()
    case 'daily':return puzzle(0)
    case 'retry':return puzzle(game.daily?0:game.puzzle.id)
    case 'risk':if(!pro&&!game.puzzle)return shop();game.coach=!game.coach;update();break
    case 'proof':return proof()
    case 'roll':return roll()
    case 'undo':return undo()
    case 'confirm':return confirmTurn()
    case 'off':return move(options.find(m=>m.from===selected&&m.to<0))
    case 'double':return propose()
    case 'offer':return offer()
    case 'take':return accept()
    case 'drop':return finish(game.s,1)
    case 'summary':return summary()
    case 'next':return game.m.over?begin(E.match(game.m.target),game.two,game.real):begin(E.nextGame(game.m),game.two,game.real)
    case 'share':return card()
    case 'export':return share()
  }
})
applyPrefs();saved=restore();if(!saved)write('game',null);home();native('products')
window.fairInsets=(...sides)=>{
  stage.style.padding=sides.map(x=>Math.max(8,x)+'px').join(' ')
  resize()
}
