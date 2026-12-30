import {band,row,board,well,contains,column,button,text,round,rect,piece,gold,paper} from '../view.js'
import {tools,COST} from '../engine/sandEngine.js'
import {bottle} from '../engine/gallery.js'
import {streak} from '../engine/storage.js'

const chapters=['海岸沙丘','岩石分流','冰壳碎裂','漏斗闸口','变色棱晶']
const labels=['磁铁','漩涡','平整']
const palettes=['海岸','抹茶','碧海','樱暮','曜金']
const plates=[document.createElement("canvas"),document.createElement("canvas"),document.createElement("canvas")]
let plateId=0
function artwork(id){
 if(id!==plateId){
  bottle(plates[0],id,plates[1],plates[2])
  plateId=id
 }
 return plates[0]
}
export function createScene(app){
 const {play}=app,{s}=play
 let page=play.done?'end':'play',chapter=play.g.level?.chapter||1,art=1
 let regions,press,b,buttons=[],statusY,fade=0
 const go=next=>{
  press=null;page=next;fade=135
  layout(regions);app.invalidate()
 }
 function begin(mode,id,when){
  play.start(mode,id,when)
  chapter=play.g.level?.chapter||chapter
  go('play')
 }
 function again(){
  const g=play.g
  begin(g.mode,g.level?.id,play.date)
 }
 function layout(r){
  regions=r;buttons=[];b=null
  const {top,bottom}=r.safe,span=bottom-top,mid=(top+bottom)/2
  function line(y,names,actions,primary=-1,height=92,width=560){
   row(r,y,names.length,height,width).forEach((box,i)=>{
    buttons.push({box,name:names[i],action:actions[i],accent:primary===i})
   })
  }
  if(page==='play'){
   const nav=top+50
   line(nav,['选关',s.sound?'静音':'开声','配色','撤回'],[
    ()=>go('map'),()=>play.setting('sound'),()=>{play.setting('theme');play.message(palettes[s.theme]+'配色')},()=>play.undo()
   ],-1,90)
   statusY=top+134
   const trayY=bottom-64,toolsY=trayY-118
   b=board(r,top+206,toolsY-98)
   line(toolsY,labels,tools.map(key=>()=>play.use(key)),-1,94)
   row(r,trayY,3,112).forEach((box,slot)=>buttons.push({box,slot}))
  }else if(page==='map'){
   line(top+53,['继续','重来','画廊'],[()=>go(play.done?'end':'play'),again,()=>go('gallery')])
   const gridY=mid-36,step=Math.min(111,(span-505)/4)
   const turn=dir=>()=>{chapter=(chapter-1+dir+5)%5+1;go('map')}
   line(gridY-2.5*step,['上章',chapters[chapter-1],'下章'],[turn(-1),()=>begin('puzzle',(chapter-1)*20+1),turn(1)])
   const middle=buttons[4].box
   if(middle.width<160){
    const side=middle.width-(160-middle.width)/2
    buttons[3].box=rect(middle.cx-90-side/2,middle.cy,side,92)
    buttons[4].box=rect(middle.cx,middle.cy,160,92)
    buttons[5].box=rect(middle.cx+90+side/2,middle.cy,side,92)
   }
   for(let j=0;j<4;j++){
    const ids=Array.from({length:5},(_,i)=>(chapter-1)*20+5*j+i+1)
    line(gridY+(j-1.5)*step,ids,ids.map(id=>()=>begin('puzzle',id)),-1,88)
   }
   line(bottom-179,['无尽禅境','每日一关'],[()=>begin('zen'),()=>begin('daily')],1)
   line(bottom-60,[s.colorblind?'关纹理':'开纹理',s.track?'曲 · 风':'曲 · 潮'],[
    ()=>{play.setting('colorblind');go('map')},()=>{play.setting('track');go('map')}])
  }else if(page==='gallery'){
   line(bottom-56,['上一瓶','选关','下一瓶'],[
    ()=>{art=(art+8)%10+1;go('gallery')},()=>go('map'),()=>{art=art%10+1;go('gallery')}])
  }else{
   const g=play.g
   const next=g.mode==='puzzle'&&g.state==='won'&&g.level.id<100
   if(next)line(mid+124,['下一关'],[()=>begin('puzzle',g.level.id+1)],0)
   line(mid+246,['再玩一次','选关'],[again,()=>go('map')],next?-1:0)
  }
 }
 function draw(c){
  const {top,bottom}=regions.safe,mid=(top+bottom)/2
  const g=play.g
  const label=(str,y,size=30,color=paper)=>{
   const a=band(regions,y,size*1.4)
   text(c,str,a.cx,y,a.width-10,size,color,app.font)
  }
  c.save();c.globalAlpha=1-.55*fade/135
  if(page==='play'){
   const kind=g.mode==='daily'?'每日一关':g.level?'第 '+g.level.id+' 关':g.mode==='practice'?'海岸试玩':'无尽禅境'
   const target=g.level?'/'+g.level.targetBridges:''
   label(kind+'    '+g.score+' 分    连壁 '+g.clears+target,statusY,32)
   const left=g.level?'剩 '+(g.level.queue.length-g.moves)+' 步':'第 '+g.moves+' 步'
   label(play.news||left+'    能量 '+g.energy+' / 100',statusY+44,28,gold)
   well(c,b,app.art,play.palette)
   const guide=g.mode==='practice'?'点选关挑战百关 · 拖动落沙':'选沙块，轻点或拖动落沙'
   label(g.phase==='idle'?guide:'同色连通两壁即可消除',bottom-254,28,'#cbdddc')
   buttons[1].name=s.sound?'静音':'开声'
  }else if(page==='map'){
   label('流沙之旅  '+s.completed.length+' / 100',(top+100+buttons[3].box.y)/2,40,gold)
   label('最高 '+s.bestScore+' 分    每日连胜 '+streak(s)+' 天',(buttons[25].box.y+88+bottom-225)/2,28)
  }else if(page==='gallery'){
   label('流沙瓶画廊',top+63,54,gold)
   label('第 '+art+' 瓶     珍藏 '+s.gallery.length+' / 10',top+131,30)
   const y=(top+175+bottom-202)/2
   const w=Math.min(band(regions,y,bottom-top-350).width-12,(bottom-top-390)*.8,540)
   const open=s.gallery.includes(art)
   c.globalAlpha=open?1:.65
   c.drawImage(artwork(art),360-w/2,y-w*.625,w,w*1.25)
   c.globalAlpha=1
   label(open?'已收藏':art<=5?'通过第 '+art*20+' 关解锁':art<=8?'达成 ×'+(art-4)+' 连消解锁':
    '连消局数 '+s.chains+' / '+(art===9?5:12),bottom-164,30,gold)
  }else{
   const won=g.state==='won'
   const title=won?(play.date!==null?'每日挑战成功':'第 '+g.level.id+' 关通过'):g.level?'沙块用尽':'沙面到顶'
   round(c,rect(360,mid-316,316,196),4,'#30454c','#d4ab68')
   c.drawImage(app.art.emblem,205,mid-411,310,190)
   label(title,mid-160,54,gold)
   label(g.score+' 分    连壁 '+g.clears+'    最高 ×'+g.maxCombo,mid-78,32)
   const outcome=play.result
   label(outcome?.reward?'三种道具各 +1':outcome?.art.length?'流沙瓶解锁 +'+outcome.art.length:
    play.date!==null?'每日连胜 '+streak(s)+' 天':g.level?'已完成 '+s.completed.length+' / 100 关':'无尽最佳 '+s.bestScore+' 分',mid-10,30,gold)
  }
  for(const btn of buttons){
   const {box,slot,name,accent}=btn
   if(slot!==undefined){
    const active=play.selected===slot&&g.tray[slot]
    round(c,box,25,active?'#314f53':'#122229',active?gold:'#4b6368',active?4:2)
    piece(c,box,g.tray[slot],play.palette,s.colorblind)
   }else if(page==='play'&&labels.includes(name)){
    const key=tools[labels.indexOf(name)]
    button(c,box,name+(s[key]?' '+Math.min(99,s[key]):''),g.energy>=COST||!!s[key],app.font)
   }else button(c,box,name,accent||s.completed.includes(name),app.font)
  }
  c.restore()
 }
 function input(type,p,id){
  if(type==='pointercancel'||!p){
   if(press?.id===id)cancel()
   return
  }
  if(type==='pointerdown'){
   if(press)return
   const btn=buttons.find(t=>contains(t.box,p))
   if(btn?.action)press={id,btn}
   else if(b&&(contains(b,p)||btn?.slot!==undefined)&&play.g.state==='playing'){
    if(btn&&play.g.phase!=='idle'){play.message('请等沙粒落稳');return}
    if(btn){
     if(!play.g.tray[btn.slot])return
     play.choose(btn.slot);play.audio.cue('tap')
    }else play.aim(column(b,p))
    press={id,aiming:true,btn}
   }
  }else if(press&&id===press.id){
   if(type==='pointermove'){
    if(press.aiming)play.aim(column(b,p))
    return
   }
   const {btn,aiming}=press
   press=null
   if(aiming){
    if(contains(b,p))play.drop(column(b,p),true)
    else if(!btn||!contains(btn.box,p))play.cancel()
   }else if(contains(btn.box,p)){
    play.audio.cue('tap');btn.action();app.invalidate()
   }
  }
 }
 function cancel(){if(press?.aiming)play.cancel();press=null}
 function update(dt){
  if(page==='play'&&play.done)go('end')
  if(fade>0){fade=Math.max(0,fade-dt);app.invalidate()}
  return fade>0
 }
 return {draw,input,layout,cancel,update,get board(){return b}}
}
