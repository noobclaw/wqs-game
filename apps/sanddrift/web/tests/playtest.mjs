// game-playtest-qa real-input driver. The localhost response alone exposes the observer.
import {chromium} from 'playwright'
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
const observer=`
window.render_game_to_text=()=>JSON.stringify({
  screen,dialog,language:s.language,lesson,pro:s.isPro,moves:g?.moves,grains:g?.grains,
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
  res.end(path==='/app.js'?body+'\n'+observer:body)
 }catch{res.writeHead(404);res.end()}
})
await new Promise((ok,fail)=>server.on('error',fail).listen(0,'127.0.0.1',ok))
const url='http://127.0.0.1:'+server.address().port
const report={sha:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),errors:[],shots:[],checks:[]}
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
async function drag(valid=true){
 step='drag'
 const slot=await page.locator('#slot-0').boundingBox(),well=await page.locator('#board').boundingBox()
 assert.ok(slot.height>=64&&slot.width>=64)
 await page.mouse.move(slot.x+slot.width/2,slot.y+slot.height/2)
 await page.mouse.down()
 await page.mouse.move(valid?well.x+well.width/2:3,well.y+well.height*.4,{steps:18})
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
 await capture('02-gameplay-start')
 await drag(false);assert.equal((await state()).moves,0)
 await drag()
 await page.waitForTimeout(900)
 await wait({moves:1,phase:'idle',grains:256})
 assert.notEqual(await hash(),before)
 await capture('03-after-drop')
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
 await capture('04-settings-ja')
 await click('unlock');await wait({dialog:'paywall',pro:false})
 assert.equal(await page.innerText('#retry'),'再試行')
 assert.match(await page.innerText('.error'),/ストアに接続できません/)
 await click('retry');assert.equal(await page.isVisible('#retry'),true)
 await capture('05-paywall')
 await click('close');await click('back');await wait({screen:'game',moves:1})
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
  for(const sel of ['#board','#tray','#slot-2','#undo']){
   const b=await page.locator(sel).boundingBox()
   assert.ok(b!==null,JSON.stringify({sel,width,height,b}))
   assert.ok(b.x>=0&&b.y>=0&&b.x+b.width<=width+1&&b.y+b.height<=height+1,JSON.stringify({sel,width,height,b}))
  }
 }
 assert.deepEqual(report.errors,[])
 assert.equal(report.shots.length,5)
 await context.close()
 if(video){
  const path=await page.video().path()
  assert.ok((await stat(path)).size>5000)
 }
 report.passed=true
 console.log('PASS',out,report.shots)
}catch(e){
 report.failedStep=step;report.failure=String(e)
 if(page&&!page.isClosed())await page.screenshot({path:join(out,'_failure.png')}).catch(()=>{})
 throw e
}finally{
 await browser?.close()
 server.close()
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2))
}
