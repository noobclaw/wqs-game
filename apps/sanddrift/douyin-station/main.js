/// <reference path="./.dy/dy.d.ts" />
import {createLayerCache} from './layer-cache.js'
import {resolveSafeRegions,isPointInteractive} from './safe-layout.js'
import {pointerToCanvasUV} from './pointer-coordinates.js'
import {createPlay} from './play.js'
import {world,text,ink} from './view.js'
import {createScene as feed} from './scenes/feed.js'

const ready=dy.deferFeedReady()
const canvas=document.createElement('canvas')
document.body.appendChild(canvas)
const c=canvas.getContext('2d'),cache=createLayerCache()
const play=createPlay(invalidate)
const app={play,art:{},regions:null,font:'sans-serif',invalidate}
let scene=null,wanted=null,snapshot=null,visible=false,assets=false,failed=false
let frameId=null,previous=0,reported=false,scale=1,h=1560,serial=0
function schedule(){
 if(visible&&frameId===null)frameId=requestAnimationFrame(frame)
}
function invalidate(){cache.invalidate();schedule()}
function onLayout(){
 const dpr=Math.min(2,window.devicePixelRatio||1)
 const w=Math.round(window.innerWidth*dpr),height=Math.round(window.innerHeight*dpr)
 if(!w||!height)return
 if(canvas.width!==w)canvas.width=w
 if(canvas.height!==height)canvas.height=height
 scale=w/720;h=height/scale
 const k=dpr/scale
 app.regions=resolveSafeRegions({left:0,top:0,right:720,bottom:h},snapshot,wanted,
  {transformRect:r=>({left:r.left*k,right:r.right*k,top:r.top*k,bottom:r.bottom*k})})
 const f=Math.min(1,2048/Math.max(w,height))
 cache.resize(Math.round(w*f),Math.round(height*f),1)
 scene?.cancel();scene?.layout(app.regions)
 invalidate()
}
function frame(now){
 frameId=null
 if(!visible)return
 if(failed){
  c.setTransform(scale,0,0,scale,0,0)
  c.fillStyle='#f3ebd4';c.fillRect(0,0,720,h)
  text(c,'加载中断，轻点重试',360,h/2,500,36,ink,app.font)
  return
 }
 if(!assets||!scene)return
 const dt=previous?Math.min(100,Math.max(0,now-previous)):0
 previous=now
 const moving=scene.update?.(dt)
 const b=scene.board
 const repaint=b&&play.step(dt,cache.dirty,wanted==='feed')
 if(cache.dirty){
  cache.render(c,(pen,w,height)=>{
   world(pen,app.art,w,height,play.palette,wanted==='feed')
   const k=w/720
   pen.setTransform(k,0,0,k,0,0)
   scene.draw(pen)
  })
  if(cache.width!==canvas.width||cache.height!==canvas.height){
   c.setTransform(1,0,0,1,0,0)
   c.drawImage(cache.canvas,0,0,canvas.width,canvas.height)
  }
 }else if(repaint){
  const k=cache.width/720
  c.setTransform(scale,0,0,scale,0,0)
  c.drawImage(cache.canvas,(b.x-6)*k,(b.y-1)*k,(b.width+12)*k,(b.height+2)*k,
    b.x-6,b.y-1,b.width+12,b.height+2)
 }
 if(b&&repaint){
  c.setTransform(scale,0,0,scale,0,0)
  play.draw(c,b)
 }
 if(!reported){reported=true;ready()}
 if((b&&!play.done)||moving)schedule()
}
async function switchScene(name){
 const ticket=++serial
 scene?.cancel();scene=null;wanted=name;previous=0
 if(!play.g)play.start(name==='feed'?'practice':'puzzle')
 try{
  const make=name==='detail'?(await import('./scenes/detail.js')).createScene:feed
  if(ticket!==serial)return
  scene=make(app)
  snapshot=dy.refreshSafeArea()??snapshot
  onLayout()
 }catch(error){
  if(ticket===serial){failed=true;console.warn('场景加载失败',error);invalidate()}
 }
}
async function font(path,name){
 let family=dy.loadFont(path)
 if(!family&&typeof FontFace==='function'&&document.fonts){
  const face=await new FontFace(name,'url('+path+')').load()
  document.fonts.add(face);family=face.family
 }
 return family?JSON.stringify(family):'sans-serif'
}
async function load(){
 try{
  const images=['coast','stone','emblem'].map(key=>new Promise((resolve,reject)=>{
   const image=new Image()
   image.onload=()=>{app.art[key]=image;resolve()}
   image.onerror=()=>reject(new Error(key))
   image.src='art/'+key+'.png'
  }))
  const fonts=Promise.all([font('fonts/SandSC.ttf','SandSC'),font('fonts/NotoSansSC-Subset.ttf','NotoSC')])
   .then(list=>{app.font=list.join(',')+', sans-serif'}).catch(error=>console.warn('改用系统字体',error))
  await Promise.all([...images,fonts])
  assets=true;invalidate()
 }catch(error){failed=true;console.warn('素材加载失败',error);invalidate()}
}
function pointer(e){
 if(!visible)return
 const uv=pointerToCanvasUV(e,canvas)
 const point=uv&&{x:uv.x*720,y:uv.y*h}
 const p=isPointInteractive(point,app.regions)?point:null
 if(failed&&p&&e.type==='pointerup'){
  failed=false
  if(!assets)void load()
  if(!scene)void switchScene(wanted)
  return
 }
 if(!scene||!assets||failed)return
 scene.input(e.type,p,e.pointerId)
 schedule()
}
for(const type of ['pointerdown','pointermove','pointerup','pointercancel'])canvas.addEventListener(type,pointer)
const subscription=dy.watchSafeArea(next=>{snapshot=next;onLayout()})
window.addEventListener('resize',onLayout)
function lifecycle(state){
 visible=state.visible
 play.audio.sync(visible)
 if(!visible){
  scene?.cancel()
  if(frameId!==null)cancelAnimationFrame(frameId)
  frameId=null;previous=0
  return
 }
 const name=state.scene??'feed'
 if(wanted!==name)void switchScene(name)
 else onLayout()
 void play.archive.start()
 schedule()
}
dy.onLifecycleChange(lifecycle)
window.addEventListener('pagehide',event=>{
 if(!event.persisted){
  visible=false;subscription.unsubscribe();dy.offLifecycleChange(lifecycle)
  play.audio.sync(false)
 }
})
void load()
