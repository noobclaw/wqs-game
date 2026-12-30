import {SandEngine,tools,COST,W,H} from './engine/sandEngine.js'
import {levels,dailyLevel} from './engine/levels.js'
import {palettes,painter,effects} from './engine/paint.js'
import {progress,utcDay} from './engine/storage.js'
import {soundBank} from './sound.js'

function surface(){
 const canvas=document.createElement('canvas')
 canvas.width=W*4;canvas.height=H*4
 return canvas
}

// A live practice bed. The slopes and first falling block use the same grains,
// gravity and wall test as a fresh round. Practice never awards records.
function shoreline(){
 const g=new SandEngine({mode:'practice',seed:247})
 for(let x=0;x<W;x++){
  const depth=H-36-Math.round(4*Math.sin(x*.075)+2*Math.cos(x*.12))
  for(let y=depth;y<H;y++){
   const band=Math.floor((y-depth+3*Math.sin(x*.14+y*.07))/9)
   const color=band<=0?(x>32&&x<48?4:2):1+((band+Math.floor((x+8*band)/33))%5)
   g.place(y*W+x,color)
  }
 }
 while(g.gravity()){}
 g.drop(2,80)
 return g
}

export function createPlay(invalidate){
 const sand=surface(),overlay=surface()
 const archive=progress(()=>{style();audio.sync();invalidate()})
 const {s}=archive,audio=soundBank(s)
 let g,fx,paint,date=null,selected=0,aim=48,preview=false,queued=null
 let time=0,ending=0,done=false,news='',until=0,result=null,lastPaint=-100
 const message=(str,ms=1600)=>{news=str;until=time+ms;invalidate()}
 function style(){
  paint=painter(sand,palettes[s.theme],s.colorblind)
 }
 function resetEffects(){
  overlay.getContext('2d').clearRect(0,0,384,576)
  fx=effects(overlay,false)
 }
 function start(mode='puzzle',id=1,when=utcDay()){
  date=mode==='daily'?when:null
  const level=mode==='puzzle'?levels[id-1]:mode==='daily'?dailyLevel(date):null
  g=mode==='practice'?shoreline():new SandEngine({mode,level})
  resetEffects();style()
  selected=0;aim=48;preview=false;queued=null;news='';ending=0;done=false;result=null
  lastPaint=-100
  invalidate()
 }
 function choose(i){
  if(!g.tray[i]||g.phase!=='idle')return
  selected=i;preview=true;aim=48
  invalidate()
 }
 function drop(x,queue=false){
  aim=x
  if(queue&&g.phase!=='idle'&&g.state==='playing'){
   queued=x;preview=true;invalidate();return
  }
  preview=false
  if(g.drop(selected,x)){
   audio.cue('sand')
   selected=Math.max(0,g.tray.findIndex(Boolean))
   news=''
  }else message(g.phase==='idle'?'这里放不下，换一列':'等沙粒落稳再放')
  invalidate()
 }
 function use(k){
  if(g.phase!=='idle')return message('请等沙粒落稳')
  const reserve=g.energy<COST
  if(reserve&&!s[k])return message('连通两壁，积攒 40 能量')
  if(reserve)g.energy+=COST
  if(g.use(k)){
   if(reserve){
    const prev=g.history.at(-1)
    prev.energy-=COST;prev.refund=k
    s[k]--;archive.changed()
   }
   preview=false;news='';invalidate()
  }else{
   if(reserve)g.energy-=COST
   message('当前沙面不适用')
  }
 }
 function undo(){
  const refund=g.history.at(-1)?.refund
  if(!g.undo())return message('暂无可撤回的操作')
  if(tools.includes(refund)){s[refund]++;archive.changed()}
  resetEffects();preview=false;selected=Math.max(0,g.tray.findIndex(Boolean));news=''
  invalidate()
 }
 function step(ms,force,feed){
  time+=ms
  if(news&&time>=until){news='';invalidate()}
  if(done)return force
  const dt=fx.step(ms),moving=g.phase!=='idle',active=fx.active
  g.advance(dt)
  for(const e of g.events.splice(0)){
   fx.emit(e)
   if(e.type==='bridge'){
    if(g.mode==='zen'&&g.score>s.bestScore){
     s.bestScore=g.score
     archive.changed()
    }
    audio.cue(e.combo>=3?'aurora':'clear')
    message('×'+e.combo+(e.combo>=3?' 极光沙瀑':' 连壁')+'   +'+e.combo*e.amount,1150)
   }else if(e.type!=='spark')audio.cue(e.type==='ice'?'ice':e.type==='vortex'?'aurora':'sand')
  }
  fx.render(dt/1000)
  if(moving&&g.phase==='idle'){
   if(queued!==null&&g.state==='playing')drop(queued)
   queued=null;invalidate()
  }
  if(g.state!=='playing'){
   if(!result){
    result=g.mode==='practice'?{art:[]}:archive.finish(g,date)
    if(g.state==='won')audio.cue('win')
   }
   ending+=dt
   if(ending>=(g.combo>=3?1100:480)){done=true;invalidate()}
  }
  if(force||preview||moving||active||fx.active||time-lastPaint>66){
   const ready=feed&&g.phase==='idle'&&g.state==='playing'
   paint(g,preview||ready?g.tray[selected]:null,preview?aim:48,time)
   lastPaint=time
   return true
  }
  return false
 }
 function setting(key){
  archive.change(key,key==='theme'?(s.theme+1)%5:key==='track'?1-s.track:!s[key])
  style();audio.sync();invalidate()
 }
 return {
  get g(){return g},get date(){return date},get news(){return news},get result(){return result},
  get selected(){return selected},get done(){return done},get palette(){return palettes[s.theme]},
  s,audio,archive,start,step,setting,choose,drop,use,undo,message,
  aim(x){aim=x;preview=true},
  cancel(){preview=false;invalidate()},
  draw(c,b){
   const dx=fx.offset*b.width/384
   c.drawImage(sand,b.x+dx,b.y,b.width,b.height)
   c.drawImage(overlay,b.x+dx,b.y,b.width,b.height)
  }
 }
}
