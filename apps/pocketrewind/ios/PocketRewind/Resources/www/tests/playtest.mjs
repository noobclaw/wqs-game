// Install Playwright outside web/; NODE_PATH may point at its node_modules.
import {tmpdir} from 'node:os'
import {createServer} from 'node:http'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {readFile,mkdir,mkdtemp,writeFile,stat} from 'node:fs/promises'
import {resolve,extname,sep,join} from 'node:path'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'

const require=createRequire(import.meta.url)
let offline=process.argv.includes('--offline')
if(!offline){
  try{require.resolve('playwright')}
  catch(error){
    if(error.code!=='MODULE_NOT_FOUND')throw error
    offline=true
    console.log('Using the bundled offline Chromium driver (Playwright unavailable)')
  }
}
const root=fileURLToPath(new URL('../',import.meta.url))
const parent=join(tmpdir(),'pocketrewind-qa')
await mkdir(parent,{recursive:true})
const out=await mkdtemp(join(parent,'run-'))
const video=process.argv.includes('--video'),cursor=process.argv.includes('--show-cursor')
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'}
const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost')
    const file=resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname))
    if(!file.startsWith(resolve(root)+sep)||!mime[extname(file)])throw Error()
    const data=await readFile(file)
    res.writeHead(200,{'Content-Type':mime[extname(file)]});res.end(data)
  }catch{res.writeHead(404);res.end()}
})
const faults=[],shots=[]
let browser,context,page,step='launch',recording
try{
  const viewport={width:390,height:844}
  if(offline){
    assert.ok(!video,'Video requires the Playwright runner')
    const {launch}=await import('../../shared/offline_chromium.mjs')
    page=browser=await launch({root,mime,faults,viewport})
  }else{
    const {chromium}=require('playwright')
    await new Promise((ok,no)=>server.once('error',no).listen(0,'127.0.0.1',ok))
    browser=await chromium.launch()
    context=await browser.newContext({viewport,hasTouch:true,isMobile:true,deviceScaleFactor:1,
      recordVideo:video?{dir:out,size:viewport}:undefined})
    page=await context.newPage()
    page.setDefaultTimeout(6000)
    recording=page.video()
    page.on('pageerror',e=>faults.push(String(e)))
    page.on('console',m=>{if(m.type()==='error')faults.push(m.text())})
    page.on('requestfailed',r=>faults.push(r.url()))
    page.on('response',r=>{if(r.status()>=400)faults.push(r.status()+' '+r.url())})
  }
  if(cursor)await page.addInitScript(()=>{
    addEventListener('pointerdown',e=>{
      const dot=document.createElement('div')
      const x=Math.round(e.clientX),y=Math.round(e.clientY)
      dot.style.cssText='pointer-events:none;position:fixed;z-index:9999;border:3px solid #ff4839;background:#ff543339;border-radius:50%;width:34px;height:34px;left:'+(x-17)+'px;top:'+(y-17)+'px'
      const label=document.createElement('span');label.textContent=x+', '+y
      label.style.cssText='position:absolute;top:-22px;background:#9d231a;color:white;padding:2px 4px;white-space:nowrap;font:11px monospace;'+(x>300?'right:0':'left:0')
      dot.append(label);document.body.append(dot)
      dot.animate([{opacity:1},{opacity:.85},{opacity:0}],{duration:690}).onfinish=()=>dot.remove()
    })
  })
  const button=id=>page.locator('[data-action="'+id+'"]')
  const tap=async id=>{
    step=id
    await button(id).tap()
    if(video)await page.waitForTimeout(160) // keep pointer feedback visible in the recording
    assert.deepEqual(faults,[])
  }
  const check=async (sel,text)=>assert.equal((await page.locator(sel).innerText()).trim(),text)
  const screen=async id=>page.locator('main[data-screen="'+id+'"]').waitFor()
  async function capture(name){
    step=name
    await page.evaluate(async()=>{await Promise.all([...document.images].map(i=>i.decode()))
      await Promise.all([...document.querySelectorAll('.paper')].flatMap(el=>el.getAnimations().map(a=>a.finished)))})
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth),true)
    assert.doesNotMatch(await page.locator('main').innerText(),/\$3\.99/)
    const file=join(out,name+'.png')
    await page.screenshot({path:file})
    execFileSync('python3',[resolve(root,'../shared/check_screen.py'),file])
    shots.push(name)
  }
  // Count distinct opaque colors after quantizing to 4 bits per component.
  function uniqueColors(el){
    const {width,height}=el
    if(width<640||width*104!==height*320)return 0
    const data=el.getContext('2d').getImageData(0,0,width,height).data
    const palette=new Set()
    for(let i=0;i<data.length;i+=28){
      if(data[i+3]>240)palette.add((data[i]>>4)*256+(data[i+1]>>4)*16+(data[i+2]>>4))
    }
    return palette.size
  }
  async function checkMail(name){
    await capture(name)
    const colors=await page.locator('.vignette').evaluate(uniqueColors)
    assert.ok(colors>=20,name+' uniqueColors '+colors)
    console.log(name,'uniqueColors',colors)
    for(const [width,height] of [[390,844],[375,667],[360,640]]){
      await page.setViewportSize({width,height})
      const metrics=await page.evaluate(()=>{
        const doc=document.documentElement
        const overflow=[...document.querySelectorAll('header,.paper,.vignette,.revival,.pair,button')].filter(el=>{
          const b=el.getBoundingClientRect()
          return b.left<-.5||b.right>innerWidth+.5||el.scrollWidth>el.clientWidth+1
        }).map(el=>el.className)
        return [doc.scrollWidth,doc.scrollHeight,overflow]
      })
      assert.deepEqual(metrics,[width,height,[]],name+' overflow at '+width+'x'+height)
      if(width!==390)await capture(name+'-'+width)
    }
    await page.setViewportSize(viewport)
  }
  async function pixels(sel){
    return page.locator(sel).evaluate(el=>{
      const c=document.createElement('canvas');c.width=144;c.height=180
      const g=c.getContext('2d');g.drawImage(el,0,0,144,180)
      const data=g.getImageData(0,0,144,180).data
      return Array.from(data)
    })
  }
  const delta=(a,b)=>a.reduce((n,x,i)=>n+(Math.abs(x-b[i])>18?1:0),0)
  await page.goto(offline?'http://127.0.0.1/':'http://127.0.0.1:'+server.address().port+'/')
  await screen('shelf')
  assert.equal(await page.locator('.device').count(),10)
  assert.equal(await page.locator('.device .free').count(),3)
  assert.equal(await page.locator('.device .lock img').count(),7)
  await capture('01-shelf')
  const startup=await page.evaluate(()=>[...new Set(performance.getEntriesByType('resource')
    .map(r=>new URL(r.name).pathname).filter(path=>path.endsWith('.png')))].sort())
  const shelf=await page.evaluate(()=>[...document.querySelectorAll('.device')].map(b=>b.dataset.action.split(':')[1]))
  assert.deepEqual(startup,[...shelf,'walnut','mat','lock','emblem'].map(id=>'/assets/'+id+'.png').sort())
  let bytes=0
  for(const name of startup){
    const data=await readFile(join(root,name))
    bytes+=data.readUInt32BE(16)*data.readUInt32BE(20)*4
  }
  assert.ok(startup.length<=15&&bytes<=12*1024*1024)
  console.log('Decoded shelf RGBA bytes',bytes)
  const playing=async()=>(await import('./engine/audio.js')).audioRunning()
  const autoplay=await page.evaluate(playing)
  await page.locator('.logo').tap() // no button or click sound to unlock the context
  await page.waitForFunction(playing)
  console.log('Shelf PNGs',startup.length,'BGM running',autoplay?'before input':'after first touch')
  await tap('device:cassette');await tap('job:cassette-1')
  await screen('coach')
  for(const name of ['screw','fuse','power'])await tap('practice:'+name)
  assert.match(await page.locator('.coach h2').innerText(),/POWER OK/)
  await tap('skip');await screen('letter')
  await check('.paper h2','Mira')
  await checkMail('02-letter')
  await tap('begin');await screen('work')
  await tap('envelope');await screen('letter');await tap('begin')
  await check('.pill','1/4 TEST')
  const before=await pixels('#bench')
  await tap('power')
  assert.ok(delta(before,await pixels('#bench'))>1400)
  await check('.pill','2/4 OPEN')
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('.scene')).pointerEvents!=='none')
  await tap('tool:solder');await tap('screw:0')
  assert.equal(await page.locator('.screw').count(),4)
  await check('.inspector em','TRY ANOTHER TOOL')
  async function turnFour(){
    await tap('tool:screwdriver')
    for(let i=0;i<4;i++){
      await tap('screw:'+i)
      assert.equal(await page.locator('.screw').count(),3-i)
    }
  }
  await turnFour();await tap('cover')
  await check('.pill','3/4 REPAIR')
  await tap('inspect');await tap('part:belt')
  await check('.inspector h2','Rubber Drive Belt')
  await check('.inspector p','Transfers motor torque to tape reels.')
  await tap('tool:tweezers')
  await page.waitForTimeout(440) // settle the lid before inspecting alignment
  await capture('03-opened-cassette')
  const snapped=await pixels('#bench')
  await tap('part:belt')
  await check('.inspector em','REMOVED')
  await tap('tool:parts');await tap('part:belt')
  await check('.pill','4/4 REFIT')
  assert.ok(delta(snapped,await pixels('#bench'))>100)
  await tap('cover');await turnFour()
  assert.equal(await page.locator('.scene[data-turning="screw"]').count(),1)
  await page.waitForFunction(()=>!document.querySelector('.scene').hasAttribute('data-turning'))
  const closed=await pixels('#bench')
  await tap('power');await screen('postcard')
  assert.match(await page.locator('.paper p').innerText(),/both fists/)
  await checkMail('04-postcard')
  await tap('certificate');await screen('result')
  await check('.ok','POWER OK')
  assert.deepEqual(await page.locator('#card').evaluate(c=>[c.width,c.height]),[1080,1350])
  const alive=await pixels('#card')
  assert.ok(delta(closed,alive)>8000)
  await capture('05-resurrected')
  await page.waitForTimeout(180)
  assert.ok(delta(alive,await pixels('#card'))>45,'reels must keep moving')
  await tap('hideName')
  await page.locator('input').fill('Rin')
  const named=await pixels('#card')
  await tap('hideName')
  assert.ok(delta(named.slice(0,144*21*4),(await pixels('#card')).slice(0,144*21*4))>30)
  await tap('replay');await tap('begin');await check('.pill','1/4 TEST')
  for(let i=0;i<10;i++){
    await tap('reset')
    await check('.pill','1/4 TEST')
    assert.equal(await button('power').count(),1)
  }
  await tap('back');await screen('shelf')
  assert.match(await button('device:cassette').innerText(),/✓\s*1\/3/)
  await page.reload();await screen('shelf')
  assert.match(await button('device:cassette').innerText(),/✓\s*1\/3/)
  await tap('book');await screen('book')
  assert.match(await page.locator('.paper p').innerText(),/both fists/)
  assert.equal(await page.locator('.seal:enabled').count(),1)
  assert.ok(await page.locator('.book .vignette').evaluate(uniqueColors)>=20)
  assert.deepEqual(await page.evaluate(async()=>{
    const {paintVignette}=await import('./deviceRenderer.js')
    const {devices}=await import('./engine/contracts.js')
    const canvas=document.createElement('canvas'),bad=[]
    for(const id of [...Object.keys(devices),'epilogue']){
      for(const reply of [false,true]){
        paintVignette(canvas,id,reply)
        const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
        const colors=new Set()
        for(let i=0;i<data.length;i+=64)if(data[i+3]>240)colors.add((data[i]>>4)*256+(data[i+1]>>4)*16+(data[i+2]>>4))
        if(colors.size<20)bad.push([id,reply])
      }
    }
    return bad
  }),[])
  await tap('back');await tap('daily');await screen('paywall');await tap('back')
  async function teardown(device,n){
    await tap('device:'+device);await tap('job:'+device+'-'+n)
    await tap('begin');await tap('power')
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('.scene')).pointerEvents!=='none')
    await turnFour();await tap('cover')
    await check('.pill','3/4 REPAIR')
  }
  async function center(el){
    const b=await el.boundingBox()
    return [b.x+b.width/2,b.y+b.height/2]
  }
  await teardown('cassette',3)
  await tap('tool:solder')
  await page.mouse.move(...await center(button('part:joint')))
  await page.mouse.down()
  await page.waitForTimeout(300)
  await check('.inspector h2','Solder Joint')
  await capture('06-solder')
  await page.waitForFunction(()=>document.querySelector('.inspector h2').textContent!=='Solder Joint')
  await page.mouse.up()
  await tap('tool:brush')
  const [x,y]=await center(button('part:head'))
  await page.mouse.move(x,y);await page.mouse.down()
  for(const dx of [-29,29,-29])await page.mouse.move(x+dx,y,{steps:4})
  await page.mouse.up()
  await check('.inspector h2','Rubber Drive Belt')
  await tap('tool:tweezers');await tap('part:belt')
  await tap('tool:parts');await tap('part:belt')
  await check('.pill','4/4 REFIT')
  await tap('cover');await turnFour();await tap('power');await screen('postcard')
  await tap('back');await tap('settings');await tap('mode:master');await tap('back')
  await teardown('clock',3)
  assert.equal(await button('hint').count(),0)
  await check('.inspector h2','Hands jammed')
  await tap('inspect');await tap('part:hub')
  await check('.inspector small','Ⓘ COMPONENT INSPECTOR')
  for(const id of ['gear','coil']){
    await tap('tool:tweezers');await tap('part:'+id)
    await tap('tool:parts');await tap('part:'+id)
  }
  await tap('tool:screwdriver');await tap('part:striker')
  await check('.pill','3/4 CALIBRATION')
  const slider=page.locator('input[type=range]'),box=await slider.boundingBox()
  async function drag(from,to){
    const pos=v=>box.x+16+(box.width-32)*v
    await page.mouse.move(pos(from),box.y+22);await page.mouse.down()
    await page.mouse.move(pos(to),box.y+22,{steps:10});await page.mouse.up()
  }
  await drag(0,.25)
  assert.equal(await slider.count(),1)
  assert.equal(await button('cover').count(),0)
  await capture('07-calibration')
  await drag(.25,.62)
  await check('.pill','4/4 REFIT')
  await tap('cover');await turnFour();await tap('power');await screen('postcard')
  await tap('back');await tap('settings');await tap('lang:zh-Hans');await tap('back');await tap('book')
  assert.equal(await page.locator('.seal:enabled').count(),3)
  assert.match(await page.locator('.paper p').innerText(),/[一-龥]/)
  await capture('08-book')
  await tap('back');await tap('cycle')
  await tap('settings');await tap('music')
  assert.equal(await button('music').evaluate(el=>el.getAttribute('aria-pressed')),'false')
  assert.equal(await button('audio').evaluate(el=>el.getAttribute('aria-pressed')),'true')
  for(const code of ['zh-Hant','ja','ko','fr','es','pt-BR','it','de']){
    await tap('lang:'+code)
    assert.equal(await page.evaluate(()=>document.documentElement.lang),code)
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390)
    assert.doesNotMatch(await page.locator('main').innerText(),/undefined/)
  }
  await check('header h1','Einstellungen')
  assert.equal(await page.locator('.lang button').count(),10)
  await capture('09-settings-de')
  await tap('back');await tap('device:camera');await screen('paywall')
  const beforePrice=await button('buy').innerText()
  assert.match(beforePrice,/Dauerhaft freischalten/)
  assert.doesNotMatch(beforePrice,/\$3\.99/)
  assert.doesNotMatch(beforePrice,/3,99 €/)
  await page.evaluate(()=>window.workshopEvent('price','com.wqs.pocketrewind.full_unlock','3,99 €'))
  assert.match(await button('buy').innerText(),/3,99 €/)
  await tap('buy');await check('.error button','Erneut')
  await tap('retry');await check('.error button','Erneut')
  await capture('10-paywall')
  await tap('back');await screen('shelf')
  await tap('settings');await tap('reduced');await tap('back')
  await tap('device:cassette');await tap('job:cassette-1');await tap('begin')
  await tap('power')
  assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('.scene')).pointerEvents),'auto')
  assert.equal(await page.locator('[data-turning]').count(),0)
  await tap('tool:screwdriver');await tap('screw:0')
  await tap('settings');await tap('lang:en');await tap('back')
  await check('.pill','2/4 OPEN')
  assert.equal(await page.locator('.screw').count(),3)
  await tap('back')
  await tap('cycle')
  assert.equal(await page.evaluate(()=>document.querySelector('main').dataset.mat),'2')
  for(const [width,height] of [[844,390],[1024,600],[1280,720]]){
    await page.setViewportSize({width,height})
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
    assert.equal(await page.locator('.device').count(),10)
    await tap('device:clock');await tap('job:clock-1');await tap('begin')
    await check('.pill','1/4 TEST')
    const scene=await page.locator('.scene').boundingBox()
    assert.ok(Math.abs(scene.width/scene.height-390/480)<.001)
    assert.ok(scene.x>=0&&scene.x+scene.width<=width)
    await tap('back')
  }
  assert.equal(shots.length,14)
  assert.deepEqual(faults,[])
  console.log('Real input OK',shots,out)
}catch(error){
  if(page)await page.screenshot({path:join(out,'_failure.png')}).catch(()=>{})
  console.error('Failed at',step,faults)
  throw error
}finally{
  await context?.close()
  await browser?.close()
  if(server.listening)server.close()
  await writeFile(join(out,'report.json'),JSON.stringify({step,shots,faults},null,2))
  if(recording)assert.ok((await stat(await recording.path())).size>1000)
}
