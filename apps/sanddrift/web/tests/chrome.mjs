// Dependency-free local driver for the same interactions as CI. Chrome's
// debugging pipe is private to the child process, with a fresh test profile.
import {spawn} from 'node:child_process'
import {mkdtemp,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {EventEmitter,once} from 'node:events'
import {setTimeout as sleep} from 'node:timers/promises'

export const chromium={launch:async()=>{
 const profile=await mkdtemp(join(tmpdir(),'sanddrift-'))
 const child=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless=new','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--log-level=3','--disable-background-networking','--no-first-run','--no-default-browser-check',
   '--user-data-dir='+profile,'--remote-debugging-pipe','about:blank'],
  {stdio:['ignore','ignore','inherit','pipe','pipe']})
 let seq=0,buffer='',sessionId
 const pending=new Map(),events=new EventEmitter()
 child.stdio[4].setEncoding('utf8').on('data',chunk=>{
  buffer+=chunk
  let end
  while((end=buffer.indexOf('\0'))!==-1){
   const m=JSON.parse(buffer.slice(0,end));buffer=buffer.slice(end+1)
   if(m.id)pending.get(m.id)?.(m)
   else if(m.sessionId===sessionId)events.emit(m.method,m.params)
  }
 })
 child.on('exit',()=>{for(const cb of pending.values())cb({error:{message:'Chrome exited'}})})
 const send=(method,params={},session=sessionId)=>new Promise((resolve,reject)=>{
  const id=++seq
  const timer=setTimeout(()=>{pending.delete(id);reject(Error('Chrome timeout '+method))},12000)
  pending.set(id,m=>{
   clearTimeout(timer);pending.delete(id)
   if(m.error)reject(Error(method+' '+m.error.message))
   else resolve(m.result)
  })
  child.stdio[3].write(JSON.stringify({method,params,id,sessionId:session??undefined})+'\0')
 })
 const {targetId}=await send('Target.createTarget',{url:'about:blank'})
 ;({sessionId}=await send('Target.attachToTarget',{targetId,flatten:true}))
 for(const name of ['Runtime','Page','Network','Log'])await send(name+'.enable')
 const evaluate=async(fn,arg)=>{
  const {result,exceptionDetails}=await send('Runtime.evaluate',{expression:'('+fn+')('+JSON.stringify(arg)+')',returnByValue:true,awaitPromise:true})
  if(exceptionDetails)throw Error(exceptionDetails.exception?.description||exceptionDetails.text)
  return result.value
 }
 const viewport=({width,height})=>send('Emulation.setDeviceMetricsOverride',{width,height,mobile:true,deviceScaleFactor:1})
 let x,y,down=false
 const dispatch=(type,extra={})=>send('Input.dispatchMouseEvent',{type,x,y,buttons:down?1:0,...extra})
 const mouse={
  async move(a,b,{steps=1}={}){
   const x0=x??a,y0=y??b
   for(let i=1;i<=steps;i++){
    x=x0+(a-x0)*i/steps;y=y0+(b-y0)*i/steps
    await dispatch('mouseMoved')
   }
  },
  down(){down=true;return dispatch('mousePressed',{button:'left',clickCount:1})},
  up(){down=false;return dispatch('mouseReleased',{button:'left',clickCount:1})}
 }
 async function center(sel){
  return evaluate(async sel=>{
   const el=document.querySelector(sel)
   if(!el)throw Error('Missing '+sel)
   el.scrollIntoView({block:'nearest'})
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
   const r=el.getBoundingClientRect()
   const x=r.left+r.width/2,y=r.top+r.height/2
   const hit=document.elementFromPoint(x,y)
   if(!el.contains(hit))throw Error('Obstructed '+sel+' by '+hit?.outerHTML.slice(0,100))
   return {x,y}
  },sel)
 }
 const locator=sel=>({
  boundingBox:()=>evaluate(s=>document.querySelector(s)?.getBoundingClientRect().toJSON(),sel),
  count:()=>evaluate(s=>document.querySelectorAll(s).length,sel),
  evaluate:fn=>evaluate('s=>('+fn+')(document.querySelector(s))',sel),
  async click({delay}={}){
   const pos=await center(sel)
   await mouse.move(pos.x,pos.y);await mouse.down()
   if(delay)await sleep(delay)
   await mouse.up()
  }
 })
 async function waitForFunction(fn,arg,{timeout=5000}={}){
  const end=Date.now()+timeout
  while(Date.now()<end){
   if(await evaluate(fn,arg))return
   await sleep(15)
  }
  throw Error('Wait failed '+(JSON.stringify(arg)||fn))
 }
 async function navigate(method,params={}){
  const loaded=once(events,'Page.loadEventFired')
  await send(method,params);await loaded
 }
 const page=Object.assign(new EventEmitter(),{
  evaluate,mouse,locator,waitForFunction,
  goto:url=>navigate('Page.navigate',{url}),reload:()=>navigate('Page.reload'),
  setViewportSize:viewport,isClosed:()=>child.exitCode!==null,
  async tap(sel){
   const pt=await center(sel)
   await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pt]})
   await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  },
  waitForSelector:s=>waitForFunction(s=>!!document.querySelector(s),s),
  isVisible:s=>evaluate(s=>!!document.querySelector(s)?.offsetHeight,s),
  textContent:s=>evaluate(s=>document.querySelector(s).textContent,s),
  innerText:s=>evaluate(s=>document.querySelector(s).innerText,s),
  addInitScript:fn=>send('Page.addScriptToEvaluateOnNewDocument',{source:'('+fn+')()'}),
  async screenshot({path}){
   const {data}=await send('Page.captureScreenshot',{format:'png',fromSurface:true})
   const png=Buffer.from(data,'base64');await writeFile(path,png);return png
  }
 })
 events.on('Runtime.exceptionThrown',({exceptionDetails:e})=>page.emit('pageerror',e.exception?.description||e.text))
 events.on('Runtime.consoleAPICalled',m=>page.emit('console',{type:()=>m.type,text:()=>JSON.stringify(m.args)}))
 events.on('Log.entryAdded',({entry})=>{if(entry.level==='error')page.emit('pageerror',entry.text)})
 events.on('Network.responseReceived',({response:r})=>page.emit('response',{status:()=>r.status,url:()=>r.url}))
 events.on('Network.loadingFailed',e=>page.emit('requestfailed',{url:()=>e.errorText}))
 return {async newContext(options){
  if(options.recordVideo)throw Error('Video capture requires Playwright')
  await viewport(options.viewport)
  await send('Emulation.setTouchEmulationEnabled',{enabled:true})
  return {newPage:async()=>page,close:async()=>{}}
 },close:async()=>{
  if(child.exitCode===null){
   const stopped=once(child,'exit')
   await send('Browser.close',{},null)
   await stopped
  }
  await rm(profile,{recursive:true,force:true,maxRetries:3})
 }}
}}
