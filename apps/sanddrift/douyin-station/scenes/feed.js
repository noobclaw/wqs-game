import {band,row,board,well,contains,column,button,text,ink,round,rect} from '../view.js'

export function createScene(app){
 const {play}=app
 let b,entry,press,last=-Infinity,busy=false
 function layout(r){
  const top=r.safe.top
  entry=row(r,r.safe.bottom-86,1,100,468,36)[0]
  b=board(r,top+121,entry.y-22)
 }
 function draw(c){
  const r=app.regions,y=r.safe.top+42
  const title=band(r,y,80)
  c.save()
  c.font='bold 60px '+app.font;c.textAlign='center';c.textBaseline='middle'
  c.strokeStyle='#f5edda';c.lineWidth=7;c.lineJoin='round'
  c.strokeText('禅 意 流 沙',title.cx,y)
  c.restore()
  text(c,'禅 意 流 沙',title.cx,y,title.width,60,ink,app.font)
  const subtitle=band(r,y+57)
  const hint=play.done?'轻点沙盘，再来一次':play.news||'轻点落沙 · 同色连通两壁'
  round(c,rect(subtitle.cx,y+57,Math.min(subtitle.width,390),46),23,'#19343aed')
  text(c,hint,subtitle.cx,y+57,subtitle.width-8,28,'#fff3cd',app.font)
  well(c,b,app.art,play.palette)
  // Sun and concentric ripples echo the coast art behind the live sand.
  const x=b.x+b.width*.74,v=b.y+b.height*.34,radius=b.width*.116
  c.save();c.strokeStyle='#b4814559';c.lineWidth=1.3
  for(let i=0;i<6;i++){
   c.beginPath();c.arc(x,v,radius+7+i*5,0,Math.PI*2);c.stroke()
  }
  c.beginPath();c.arc(x,v,radius,0,Math.PI*2);c.fillStyle='#efac476b';c.fill()
  c.restore()
  button(c,entry,busy?'正在开启…':entry.width>=362?'开启 100 关流沙禅境':'开启百关',true,app.font)
 }
 function input(type,p,id){
  const now=performance.now()
  if(type==='pointerdown'){
   if(press){press=null;return}
   if(p&&!busy)press={...p,id,at:now}
   return
  }
  if(!press||press.id!==id)return
  const from=press
  if(!p||type==='pointercancel'||Math.hypot(p.x-from.x,p.y-from.y)>14){press=null;return}
  if(type!=='pointerup')return
  press=null
  if(now-from.at>420)return
  if(contains(entry,from)&&contains(entry,p)){
   busy=true;app.invalidate();play.audio.cue('tap')
   dy.enterDetail().then(()=>{busy=false;app.invalidate()},()=>{
    busy=false;play.message('暂未打开，请再点一次')
   })
  }else if(contains(b,from)&&contains(b,p)&&now-last>=310){
   last=now
   if(play.done)play.start('practice')
   play.drop(column(b,p),true)
  }
 }
 return {layout,draw,input,get board(){return b},cancel(){press=null;busy=false}}
}
