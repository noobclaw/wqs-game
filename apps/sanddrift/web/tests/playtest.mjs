// game-playtest-qa real-input driver. The localhost response alone exposes the observer.
import {solutions} from './solutions.mjs'
const playwright=await import('playwright').catch(e=>{
 if(e.code!=='ERR_MODULE_NOT_FOUND')throw e
 return null
})
const {chromium}=playwright??await import('./chrome.mjs')
import {createServer} from 'node:http'
import {readFile,mkdir,writeFile,stat} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {resolve,join,extname,sep} from 'node:path'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'

const root=fileURLToPath(new URL('../',import.meta.url))
const out=join(root,'test-results',String(Date.now()))
const flag=k=>process.argv.includes('--'+k)
const video=flag('video')
await mkdir(out,{recursive:true})
// The local test server supplies a receipt only in response to a Restore click.
// Production app code and all game input paths are shared with the native build.
const observer=`
let shared=false
const frames=[]
let previous=0
function measure(now){
 if(screen==='game'&&g.phase!=='idle'&&previous)frames.push(now-previous)
 previous=now
 requestAnimationFrame(measure)
}
requestAnimationFrame(measure)
window.SandDrift={send(action,data){
 if(action==='share')shared=data.startsWith('iVBORw0KGgo')&&data.length>5000
 if(action==='restore')window.sandStore({product:'com.wqs.sanddrift.full_unlock',verified:true})
 if(action==='price')window.sandStore({error:'offline'})
}}
window.render_game_to_text=()=>JSON.stringify({
  screen,dialog,shared,days:s.dailyDone.length,audio:window.audioState(),
  frameCount:frames.length,frameTime:frames.reduce((a,b)=>a+b,0),
  stream:g?.phase==='fall'&&g.grid.subarray(79*96,89*96).some(c=>c>0&&c<6),
  converted:g?.phase==='fall'&&g.grid.subarray(50*96,105*96).some(c=>c===g.level?.color),
  language:s.language,lesson,pro:s.isPro,moves:g?.moves,grains:g?.grains,
  energy:g?.energy,combo:g?.combo,level:g?.level?.id,clears:g?.clears,
  track:s.track,music:s.music,sound:s.sound,colorblind:s.colorblind,gallery:s.gallery.length,
  phase:g?.phase,undo:g?.undoRemaining,score:g?.score,slots:g?.tray,grid:g?.grid.join('')
})`
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname
  const file=resolve(root,path==='/'?'index.html':'.'+path)
  const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.png':'image/png'}[extname(file)]
  if(!mime||!file.startsWith(root)||file.includes(sep+'tests'+sep))throw Error()
  const body=await readFile(file)
  res.writeHead(200,{'Content-Type':mime,'Cache-Control':'no-store'})
  if(path==='/engine/audio.js')res.end(body+'\nwindow.audioState=()=>ctx?.state')
  else res.end(path==='/app.js'?body+'\n'+observer:body)
 }catch{res.writeHead(404);res.end()}
})
await new Promise((ok,fail)=>server.on('error',fail).listen(0,'127.0.0.1',ok))
const url='http://127.0.0.1:'+server.address().port
const report={driver:playwright?'Playwright':'Chrome CDP',store:'local restore fixture',sha:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),errors:[],shots:[],checks:[]}
let browser,context,page,step
const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
const click=async id=>{
 step=id
 await page.locator('#'+id).click({timeout:5000})
}
const wait=async expected=>{
 await page.waitForFunction(e=>{
  const s=JSON.parse(window.render_game_to_text())
  return Object.entries(e).every(([k,v])=>v===s[k])
 },expected,{timeout:5000})
 report.checks.push(expected)
}
const hash=()=>page.locator('#board').evaluate(c=>{
 const bytes=c.getContext('2d').getImageData(0,0,c.width,c.height).data
 return bytes.reduce((h,b)=>Math.imul(h^b,16777619),2166136261)
})
async function capture(name){
 step=name
 const png=await page.screenshot({path:join(out,name+'.png')})
 const stats=await page.evaluate(async base64=>{
  const bitmap=await createImageBitmap(await (await fetch('data:image/png;base64,'+base64)).blob())
  const canvas=document.createElement('canvas')
  canvas.width=96;canvas.height=180
  const c=canvas.getContext('2d')
  c.drawImage(bitmap,0,0,96,180)
  const d=c.getImageData(0,0,96,180).data
  const colors=new Set(),values=[]
  for(let i=0;i<d.length;i+=4){
   colors.add((d[i]>>4)*256+(d[i+1]>>4)*16+(d[i+2]>>4))
   values.push((d[i]+d[i+1]+d[i+2])/3)
  }
  const mean=values.reduce((a,b)=>a+b)/values.length
  return {colors:colors.size,variance:values.reduce((a,b)=>a+(b-mean)**2,0)/values.length}
 },png.toString('base64'))
 assert.ok(stats.colors>=24&&stats.variance>160,'blank or solid '+name)
 assert.deepEqual(report.errors,[])
 report.shots.push({name,...stats})
}
async function drag(valid=true,move=48){
 step='drag'
 const slot=await page.locator('#slot-'+Math.floor(move/100)).boundingBox(),well=await page.locator('#board').boundingBox()
 assert.ok(slot.height>=64&&slot.width>=64)
 await page.mouse.move(slot.x+slot.width/2,slot.y+slot.height/2)
 await page.mouse.down()
 await page.mouse.move(valid?well.x+well.width*(move%100)/96:3,well.y+well.height*.4,{steps:18})
 await page.mouse.up()
}
try{
 browser=await chromium.launch({headless:true})
 const viewport={width:390,height:844}
 context=await browser.newContext({viewport,hasTouch:true,isMobile:true,deviceScaleFactor:1,
  recordVideo:video?{dir:out,size:viewport}:undefined})
 page=await context.newPage()
 page.on('pageerror',e=>report.errors.push(String(e)))
 page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())})
 page.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())})
 page.on('requestfailed',r=>report.errors.push(r.url()))
 if(flag('show-cursor'))await page.addInitScript(()=>{
  let marker
  function mark(e){
   if(!marker){
    marker=document.createElement('aside')
    marker.style.cssText='position:fixed;pointer-events:none;z-index:99999;width:26px;height:26px;border:3px solid #ff2d55;box-shadow:0 0 0 2px white;border-radius:50%;transform:translate(-50%,-50%);font:10px monospace;color:white;text-shadow:0 1px 2px black;padding-top:26px'
    document.documentElement.appendChild(marker)
   }
   marker.style.left=e.clientX+'px';marker.style.top=e.clientY+'px'
   marker.style.background=e.buttons?'#ff2d55aa':'#ff2d5533'
   marker.textContent=Math.round(e.clientX)+','+Math.round(e.clientY)
  }
  for(const kind of ['pointermove','pointerdown','pointerup'])addEventListener(kind,mark,true)
 })
 await page.goto(url)
 await page.waitForFunction(()=>document.querySelector('#hero')?.getContext('2d').getImageData(500,330,1,1).data[3]===255)
 assert.equal(await page.textContent('h1'),'SandDrift')
 assert.match(await page.innerText('#play'),/Play Zen Endless/)
 await capture('01-home')
 await click('play');await wait({lesson:1})
 await drag();await wait({lesson:3});assert.ok((await state()).score>0)
 await click('skip');await wait({lesson:0,grains:0,moves:0,score:0})
 assert.equal(await page.locator('.slot .piece').count(),3)
 assert.match(await page.locator('#board').evaluate(c=>getComputedStyle(c).backgroundColor),/239, 233, 221/)
 const before=await hash(),original=await state()

 await drag(false);assert.equal((await state()).moves,0)
 await drag()

 await wait({moves:1,phase:'idle',grains:256})
 assert.notEqual(await hash(),before)

 await click('undo');await wait({moves:0,grains:0,undo:2})
 assert.deepEqual((await state()).slots,original.slots)
 assert.equal(await hash(),before)
 await page.tap('#slot-1');await page.tap('#board')
 await wait({moves:1,grains:256,phase:'idle'})
 const live=await state()
 await click('pause');await click('settings');await click('lang-ja')
 await wait({language:'ja',moves:1})
 assert.equal(await page.textContent('h1'),'設定')
 assert.equal((await state()).grid,live.grid)
 assert.equal(await page.locator('#languages button').count(),10)

 await click('unlock');await wait({dialog:'paywall',pro:false})
 assert.equal(await page.innerText('#retry'),'再試行')
 assert.match(await page.innerText('.error'),/ストアに接続できません/)
 await click('retry');assert.equal(await page.isVisible('#retry'),true)
 assert.equal(await page.innerText('#buy'),'永久に解除')
 await click('close');await wait({dialog:''});await click('back');await wait({screen:'game',moves:1})
 assert.equal((await state()).grid,live.grid)
 for(let i=0;i<10;i++){
  await click('restart');await wait({moves:0,grains:0,undo:3})
  await page.tap('#slot-0');await page.tap('#board');await wait({moves:1,grains:256})
 }
 await page.reload();await page.waitForSelector('#play')
 await wait({language:'ja',screen:'home'})
 await click('play');await wait({lesson:0,grains:0})
 await page.locator('#slot-0').click({delay:640});await click('board');await wait({moves:1,grains:256})
 await click('pause');await click('leave');await click('chapters');await click('level-1')
 await drag();await wait({screen:'summary'})
 assert.deepEqual(await page.locator('#card').evaluate(c=>[c.width,c.height]),[1080,1350])
 await click('again');await wait({moves:0,score:0})
 for(const [width,height] of [[1280,720],[1024,600],[844,390]]){
  await page.setViewportSize({width,height})
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(resolve)))
  for(const sel of ['#board','#tray','#slot-2','#undo','#tools','#magnet','#leveler','#vortex']){
   const b=await page.locator(sel).boundingBox()
   assert.ok(b!==null,JSON.stringify({sel,width,height,b}))
   assert.ok(b.x>=0&&b.y>=0&&b.x+b.width<=width+1&&b.y+b.height<=height+1,JSON.stringify({sel,width,height,b}))
  }
 }
 await page.setViewportSize(viewport)
 await click('pause');await click('leave')
 await click('chapters');await click('chapter-2');await wait({dialog:'paywall',pro:false})
 await click('restore');await wait({dialog:'',pro:true})
 await click('settings')
 for(const language of ['en','zh-Hant','ko','de','fr','es','pt-BR','it','zh-Hans']){
  await click('lang-'+language)
  await wait({language})
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,language)
 }
 await click('track');await click('sound');await click('music');await click('colorblind')
 await wait({language:'zh-Hans',audio:'suspended',music:false,track:1,sound:false,colorblind:true})
 await click('music');await click('sound')
 await wait({audio:'running',music:true,sound:true})
 await capture('02-settings')
 await click('back')
 const openLevel=async id=>{
  await click('chapters');await click('chapter-'+Math.ceil(id/20))
  await click('level-'+id);await wait({level:id,phase:'idle',moves:0})
 }
 const leave=async()=>{await click('pause');await click('leave')}
 await openLevel(52)
 await capture('03-ice')
 const moves=solutions[51]
 for(let i=0;i<3;i++){
  await drag(true,moves[i])
  if(i<2)await wait({moves:i+1,phase:'idle'})
 }
 await wait({combo:4,phase:'clear'})
 await capture('04-aurora')
 await wait({phase:'idle',energy:100,clears:4})
 await drag(true,48);await wait({moves:4,phase:'idle',grains:256})
 await click('vortex');await wait({phase:'idle',energy:60})
 assert.ok((await state()).grains<256)
 await capture('05-vortex')
 await click('undo');await wait({energy:100,grains:256,phase:'idle'})
 await click('leveler');await wait({energy:60,grains:256,phase:'idle'})
 await click('undo');await wait({energy:100,grains:256})
 for(const [i,move] of [148,48].entries()){
  await drag(true,move);await wait({moves:5+i,phase:'idle'})
 }
 const beforeMagnet=await state()
 await click('magnet');await wait({energy:60,grains:768,phase:'idle'})
 assert.notEqual((await state()).grid,beforeMagnet.grid)
 await click('undo');await wait({moves:6,energy:100})
 assert.equal((await state()).grid,beforeMagnet.grid)
 for(let i=5;i>=3;i--){await click('undo');await wait({moves:i})}
 await wait({moves:3,energy:100,grains:0})
 for(let i=3;i<moves.length;i++){
  await drag(true,moves[i])
  if(i<moves.length-1)await wait({moves:i+1,phase:'idle'})
 }
 await wait({screen:'summary',gallery:3})
 await click('gallery');await wait({screen:'collection'})
 await capture('06-gallery')
 await click('art-8');await wait({dialog:'artView'})
 assert.deepEqual(await page.locator('#card').evaluate(c=>[c.width,c.height]),[1080,1350])
 await click('share');await wait({shared:true})
 await click('close');await click('leave')
 await openLevel(72);await drag(true,45);await wait({moves:1,phase:'fall',stream:true})
 await capture('07-gates')
 await leave();await openLevel(96);await drag(true,49);await wait({moves:1,phase:'fall',converted:true})
 await capture('08-prisms')
 await leave();await click('daily');await wait({dialog:'archive'})
 assert.equal(await page.locator('#archive .panel').count(),30)
 const day=await page.evaluate(()=>document.querySelector('#archive .panel').id)
 await click(day);await wait({screen:'game',moves:0})
 const sequence=solutions[(await state()).level-1]
 for(const [i,move] of sequence.entries()){
  await drag(true,move)
  if(i+1<sequence.length)await wait({moves:i+1,phase:'idle'})
 }
 await wait({screen:'summary',days:1})
 const {frameCount,frameTime,gallery}=await state()
 report.activeFrames=frameCount
 report.meanFPS=Math.round(frameCount*10000/frameTime)/10
 assert.ok(frameCount>100&&frameTime>0)
 await page.reload();await wait({gallery,days:1,pro:true,track:1,music:true,colorblind:true})
 assert.deepEqual(report.errors,[])
 assert.equal(report.shots.length,8)
 await context.close()
 if(video){
  const path=await page.video().path()
  assert.ok((await stat(path)).size>5000)
 }
 report.passed=true
 console.log('PASS',out,report.shots)
}catch(e){
 console.error(step,report.errors);report.failedStep=step;report.failure=String(e)
 if(page&&!page.isClosed())await page.screenshot({path:join(out,'_failure.png')}).catch(()=>{})
 throw e
}finally{
 server.close()
 await browser?.close()
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2))
}
