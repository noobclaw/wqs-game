// Install Playwright outside web/; NODE_PATH may point at its node_modules.
import {createServer} from 'node:http'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {readFile,mkdir,mkdtemp,writeFile,stat} from 'node:fs/promises'
import {resolve,extname,sep,join} from 'node:path'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'

const {chromium}=createRequire(import.meta.url)('playwright')
const root=fileURLToPath(new URL('../',import.meta.url))
const parent=resolve(root,'../shared/test-results')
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
  await new Promise((ok,no)=>server.once('error',no).listen(0,'127.0.0.1',ok))
  browser=await chromium.launch()
  const viewport={width:390,height:844}
  context=await browser.newContext({viewport,hasTouch:true,isMobile:true,deviceScaleFactor:1,
    recordVideo:video?{dir:out,size:viewport}:undefined})
  page=await context.newPage()
  page.setDefaultTimeout(6000)
  recording=page.video()
  page.on('pageerror',e=>faults.push(String(e)))
  page.on('console',m=>{if(m.type()==='error')faults.push(m.text())})
  page.on('requestfailed',r=>faults.push(r.url()))
  page.on('response',r=>{if(r.status()>=400)faults.push(r.status()+' '+r.url())})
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
    await page.waitForTimeout(240) // keep pointer feedback visible in the recording
    assert.deepEqual(faults,[])
  }
  const check=async (sel,text)=>assert.equal((await page.locator(sel).innerText()).trim(),text)
  const screen=async id=>page.locator('main[data-screen="'+id+'"]').waitFor()
  async function capture(name){
    step=name
    await page.evaluate(async()=>{await Promise.all([...document.images].map(i=>i.decode()))})
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390)
    const file=join(out,name+'.png')
    await page.screenshot({path:file})
    execFileSync('python3',[resolve(root,'../shared/check_screen.py'),file])
    shots.push(name)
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
  await page.goto('http://127.0.0.1:'+server.address().port+'/')
  await screen('shelf')
  assert.equal(await page.locator('.device').count(),6)
  assert.equal(await page.locator('.device .free').count(),2)
  assert.equal(await page.locator('.device .lock img').count(),4)
  await capture('01-shelf')
  await tap('device:cassette');await tap('job:cassette-1')
  await screen('coach')
  for(const name of ['screw','fuse','power'])await tap('practice:'+name)
  assert.match(await page.locator('.coach h2').innerText(),/POWER OK/)
  await tap('skip');await screen('work')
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
  await capture('02-opened-cassette')
  const snapped=await pixels('#bench')
  await tap('part:belt')
  await check('.inspector em','REMOVED')
  await tap('tool:parts');await tap('part:belt')
  await check('.pill','4/4 REFIT')
  assert.ok(delta(snapped,await pixels('#bench'))>100)
  await tap('cover');await turnFour()
  await page.waitForTimeout(260) // final screw settles before measuring the front
  const closed=await pixels('#bench')
  await tap('power');await screen('result')
  await check('.ok','POWER OK')
  assert.deepEqual(await page.locator('#card').evaluate(c=>[c.width,c.height]),[1080,1350])
  const alive=await pixels('#card')
  assert.ok(delta(closed,alive)>8000)
  await capture('03-resurrected')
  await page.waitForTimeout(180)
  assert.ok(delta(alive,await pixels('#card'))>45,'reels must keep moving')
  await tap('hideName')
  await page.locator('input').fill('Rin')
  const named=await pixels('#card')
  await tap('hideName')
  assert.ok(delta(named.slice(0,144*21*4),(await pixels('#card')).slice(0,144*21*4))>30)
  await tap('replay');await check('.pill','1/4 TEST')
  for(let i=0;i<10;i++){
    await tap('reset')
    await check('.pill','1/4 TEST')
    assert.equal(await button('power').count(),1)
  }
  await tap('back');await screen('shelf')
  assert.match(await button('device:cassette').innerText(),/✓\s*1\/3/)
  await page.reload();await screen('shelf')
  assert.match(await button('device:cassette').innerText(),/✓\s*1\/3/)
  await tap('settings');await tap('lang:de')
  await check('header h1','Einstellungen')
  assert.equal(await page.locator('.lang button').count(),10)
  await capture('04-settings-de')
  await tap('back');await tap('device:clock');await screen('paywall')
  assert.match(await button('buy').innerText(),/\$3\.99/)
  await tap('buy');await check('.error button','Erneut')
  await tap('retry');await check('.error button','Erneut')
  await capture('05-paywall')
  await tap('back');await screen('shelf')
  await tap('device:cassette');await tap('job:cassette-1')
  await tap('power')
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('.scene')).pointerEvents!=='none')
  await tap('tool:screwdriver');await tap('screw:0')
  await tap('settings');await tap('lang:en');await tap('back')
  await check('.pill','2/4 OPEN')
  assert.equal(await page.locator('.screw').count(),3)
  await tap('back')
  for(const [width,height] of [[844,390],[1024,600],[1280,720]]){
    await page.setViewportSize({width,height})
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
    assert.equal(await page.locator('.device').count(),6)
  }
  assert.equal(shots.length,5)
  assert.deepEqual(faults,[])
  console.log('Real input OK',shots,out)
}catch(error){
  if(page)await page.screenshot({path:join(out,'_failure.png')}).catch(()=>{})
  console.error('Failed at',step,faults)
  throw error
}finally{
  await context?.close()
  await browser?.close()
  server.close()
  await writeFile(join(out,'report.json'),JSON.stringify({step,shots,faults},null,2))
  if(recording)assert.ok((await stat(await recording.path())).size>1000)
}
