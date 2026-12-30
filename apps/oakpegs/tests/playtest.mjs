import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {solution} from './puzzles.mjs'
import '../web/i18n.js'

const out=fileURLToPath(new URL('../shared/test-results/',import.meta.url))
const url=new URL('../web/index.html',import.meta.url).href
mkdirSync(out,{recursive:true})
const channel=process.platform==='darwin'?'chrome':undefined
const browser=await chromium.launch({channel,args:['--autoplay-policy=no-user-gesture-required']})
const viewport={width:390,height:844},video=process.argv.includes('--video')
const context=await browser.newContext({viewport,locale:'en-US',hasTouch:true,acceptDownloads:true,
  recordVideo:video?{dir:out,size:viewport}:undefined})
const page=await context.newPage()
page.setDefaultTimeout(12000)
const errors=[],captures=[],audio=[]
page.on('pageerror',err=>errors.push(err.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
page.on('requestfailed',r=>errors.push(r.url()))
page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
const session=await context.newCDPSession(page)
session.on('WebAudio.contextCreated',e=>audio.push(e.context.contextState))
session.on('WebAudio.contextChanged',e=>audio.push(e.context.contextState))
await session.send('WebAudio.enable')
const find=k=>page.locator('[data-do="'+k+'"]')
const tap=async k=>find(k).first().tap()
const text=async s=>page.locator(s).innerText()
const storage=async()=>page.evaluate(()=>localStorage.getItem('oak.match'))
const capture=async name=>{
  const data=await page.screenshot({path:out+name+'.png'})
  assert.ok(data.length>9000,name)
  captures.push(name)
}
async function layout(name){
  await page.waitForFunction(()=>document.querySelector('#stage').clientHeight===innerHeight)
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  const broken=await page.evaluate(()=>{
    const bad=[]
    const buttons=[...document.querySelectorAll(document.querySelector('#modal').hidden?'#scene button, #scene .scores span':'#modal button, #modal label, #modal a')]
    for(const b of buttons){
      const r=b.getBoundingClientRect()
      if(r.width<1)continue
      if(r.left<-1||r.right>innerWidth+1||b.scrollWidth>b.clientWidth+2||(!b.closest('.paper,.summary,.list')&&(r.bottom>innerHeight+1||r.top<0)))bad.push([b.textContent,r.toJSON()])
    }
    const row=[...document.querySelectorAll('nav button,.scores span,.scores small')].map(b=>b.getBoundingClientRect())
    for(let i=1;i<row.length;i++)if(row[i-1].right>row[i].left+1)bad.push('overlap')
    return bad
  })
  assert.deepEqual(broken,[],name+JSON.stringify(broken))
}
async function drag(){
  const get=async id=>{
    const b=await page.locator(id).boundingBox()
    assert.ok(b,id)
    return {x:b.x+b.width/2,y:b.y+b.height/2}
  }
  const a=await get('#rear'),b=await get('#target')
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[a]})
  for(let i=1;i<=12;i++)await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[
    {x:a.x+(b.x-a.x)*i/12,y:a.y+(b.y-a.y)*i/12-25*Math.sin(Math.PI*i/12)}]})
  await page.locator('#target.snap').waitFor()
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await page.locator('#target').waitFor({state:'detached'})
}
try{
  // Isolated transport spy. No price reply, no ownership grant, no real purchase.
  const bridgePage=await browser.newPage({viewport,hasTouch:true,locale:'en-US'})
  bridgePage.on('pageerror',err=>errors.push(err.message))
  await bridgePage.addInitScript(()=>{
    window.messages=[]
    window.webkit={messageHandlers:{oak:{postMessage(raw){window.messages.push(JSON.parse(raw).action)}}}}
  })
  await bridgePage.goto(url)
  const bridgeTap=k=>bridgePage.locator('[data-do="'+k+'"]').first().tap()
  await bridgeTap('levels');await bridgeTap('level-13');await bridgeTap('buy')
  assert.deepEqual(await bridgePage.evaluate(()=>window.messages),['products','products','buy'])
  assert.ok(await bridgePage.locator('[data-do=buy]').isDisabled())
  assert.equal(await bridgePage.evaluate(()=>window.oakBack()),true)
  assert.ok(await bridgePage.locator('.levels').isVisible())
  assert.equal(await bridgePage.evaluate(()=>window.oakBack()),true)
  assert.ok(await bridgePage.locator('#scene.home').isVisible())
  assert.equal(await bridgePage.evaluate(()=>window.oakBack()),false)
  await bridgePage.close()
  await page.goto(url)
  await capture('home')
  assert.equal(await page.locator('#scene button').count(),6)
  assert.equal(await page.locator('#scene .main').count(),1)
  assert.ok(audio.includes('running'),JSON.stringify(audio))
  await tap('classic')
  assert.equal(await page.locator('.hand button').count(),6)
  assert.ok(await page.locator('.scores>*,.middle>small,.main').count()<=5)
  assert.equal(await page.locator('.ring').count(),0)
  assert.equal(await page.locator('.scores .dealer').count(),1)
  await capture('game')
  const before=await storage()
  await tap('rules');await tap('learn')
  for(let i=0;i<5;i++){
    assert.ok((await text('.lesson')).includes((i+1)+' / 5'))
    assert.equal(await page.locator('.ring').count(),+(i===2||i===3))
    await layout('lesson'+i);await capture('lesson'+i)
    if(i===4){
      await page.setViewportSize({width:320,height:568})
      await layout('short lesson')
      await capture('narrow-lesson')
      const cut=await page.locator('.starter .card').boundingBox()
      const prompt=await page.locator('.lesson').boundingBox()
      assert.ok(cut.y+cut.height<=prompt.y)
      await page.setViewportSize(viewport)
    }
    if(i===0){
      assert.ok(await find('card-4').isDisabled())
      await tap('card-12');await tap('card-25')
    }else if(i===1)await tap('tcut')
    else if(i===2)await tap('card-4')
    else if(i===3)await drag()
    else {await tap('ten');await tap('ten');await tap('ten');assert.equal(await text('output'),'29');await tap('tcount')}
  }
  assert.equal(await storage(),before)
  await page.setViewportSize({width:320,height:568})
  await tap('rules');await tap('learn');await tap('card-12');await tap('card-25');await tap('tcut');await tap('card-4')
  const [rear,target]=await Promise.all(['#rear','#target'].map(sel=>page.locator(sel).boundingBox()))
  const tapX=(rear.x+rear.width/2+target.x+target.width/2)/2-1
  assert.ok(target.x+target.width/2-tapX<32)
  await page.touchscreen.tap(tapX,target.y+target.height/2)
  assert.ok((await text('.lesson')).includes('5 / 5'))
  await tap('skip')
  await page.setViewportSize(viewport)
  assert.equal(await storage(),before)
  await tap('settings')
  assert.equal(await page.locator('.paper a').getAttribute('href'),'https://bigpump.cc/privacy/')
  assert.equal(await page.locator('.paper a').getAttribute('target'),'_blank')
  assert.deepEqual(await page.locator('.paper label,.paper a').evaluateAll(rows=>rows.map(r=>r.firstElementChild?.id||r.href)),
    ['lang','https://bigpump.cc/privacy/','music','sound','difficulty','wood','night','large','manual','hint','auto','motion','vibrate'])
  for(const key of ['night','large','manual'])await page.locator('#'+key).check()
  for(const key of ['music','sound']){
    await page.locator('#'+key).press('Home')
    assert.equal(await page.locator('#'+key).inputValue(),'0')
    await page.locator('#'+key).press('End')
    assert.equal(await page.locator('#'+key).inputValue(),'100')
  }
  await tap('close')
  assert.equal(await page.locator('body.night.large').count(),1)
  await capture('midnight')
  const hand=page.locator('.hand button')
  await hand.nth(0).tap();await hand.nth(1).tap();await tap('discard')
  const saved=await storage()
  await page.reload()
  assert.equal(await storage(),saved)
  assert.ok(await find('cut').isVisible())
  await tap('cut')
  let reported=false,pegged=false
  for(let i=0;i<60;i++){
    const button=page.locator('#scene .main')
    const action=await button.getAttribute('data-do')
    if(action==='play'){
      const cards=page.locator('.hand button:enabled')
      if(!await cards.count()){
        await page.waitForFunction(()=>document.querySelector('.hand button:enabled,.main:enabled'));continue
      }
      await cards.first().tap();await tap('play')
    }else if(action==='peg'){
      if(!pegged){
        const first=await storage()
        await page.reload()
        assert.equal(await storage(),first)
        await capture('peg')
        await drag();pegged=true
        assert.notEqual(await storage(),first)
      }else await tap('peg')
    }else if(action==='confirm'){
      await capture('manual')
      const data=JSON.parse(await storage()).data.s
      const total=Oak.reveal(data).event.points
      if(!total)await tap('plus')
      await tap('confirm')
      assert.ok((await text('.miss')).includes('→ '+total))
      if(total){
        assert.ok(await page.locator('.lit').count()>0)
        await capture('correction')
        assert.ok(await find('peg').isVisible())
        assert.ok(await page.locator('#target').isVisible())
        const hole=await page.locator('#target').boundingBox()
        await page.touchscreen.tap(hole.x+hole.width/2,hole.y+hole.height/2)
        assert.equal(JSON.parse(await storage()).data.s.scores[0],Math.min(121,data.scores[0]+total))
        reported=true;pegged=true
      }
    }else if(action==='discard'){
      await hand.nth(0).tap();await hand.nth(1).tap();await tap('discard')
    }else await tap(action)
    if(reported&&pegged)break
  }
  assert.ok(reported&&pegged)
  await tap('home')
  for(const lang of Object.keys(Locale.languages)){
    await page.setViewportSize({width:320,height:568})
    await tap('settings')
    await page.selectOption('#lang',lang)
    assert.equal(await page.locator('html').getAttribute('lang'),lang)
    assert.ok(await page.locator('#wood').evaluate(el=>el.getBoundingClientRect().bottom<=el.closest('.scroll').getBoundingClientRect().bottom))
    assert.equal(await page.locator('.sub').textContent(),Locale.get('subtitle',lang))
    await layout('settings '+lang);await capture('settings-'+lang)
    await tap('close');await layout('home '+lang);await capture('home-'+lang)
    await tap('classic');await layout('game '+lang);await capture('game-'+lang)
    await tap('home')
    await page.setViewportSize({width:844,height:390})
    await layout('landscape '+lang);await capture('wide-'+lang)
  }
  for(const [width,height] of [[1024,600],[1280,720],[820,1180],[390,844]]){
    await page.setViewportSize({width,height});await layout('viewport '+width);await capture('home-'+width)
  }
  await tap('settings');await page.selectOption('#lang','en');await tap('close')
  await tap('levels');await capture('levels')
  assert.equal(await text('.legend'),Locale.get('legend','en'))
  assert.equal(await page.locator('.list h3').count(),5)
  await tap('level-13')
  assert.doesNotMatch(await text('.paper'),/\$[0-9]/)
  assert.ok((await text('[data-do=buy]')).includes(Locale.get('localPrice','en')))
  assert.match(await text('.paper'),/No ads or subscriptions/)
  await tap('buy');assert.match(await text('.status'),/unavailable/)
  await tap('restore');assert.match(await text('.status'),/unavailable/)
  await capture('store');await tap('close')
  await tap('level-12');assert.ok(await page.locator('.puzzle').isVisible())
  await tap('home');await tap('levels');await tap('level-1')
  for(let i=1;i<=3;i++){
    const p=Puzzles.level(i),answer=solution(p)
    assert.equal(await page.locator('.ring').count(),+(p.type==='strike'))
    await capture('puzzle-'+i)
    if(p.type==='keep')for(const c of answer)await tap('card-'+c)
    if(p.type==='strike')await tap('card-'+answer)
    if(p.type==='count'){
      await tap('answer');assert.ok(await page.locator('.miss').isVisible())
      await tap('retry')
      for(let j=0;j<answer;j++)await tap('plus')
    }
    await tap('answer');assert.match(await text('h2'),/Victory/)
    if(i<3)await tap('another')
  }
  assert.deepEqual(await page.locator('.stats dd').allTextContents(),['1',String(solution(Puzzles.level(3))),'0','#'+Puzzles.level(3).seed])
  await capture('victory')
  const exportFile=page.waitForEvent('download')
  await tap('share')
  const file=await exportFile
  await file.saveAs(out+'share.png')
  const png=readFileSync(out+'share.png')
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1080,1350])
  const pixels=await page.evaluate(async data=>{
    const im=new Image();im.src='data:image/png;base64,'+data;await im.decode()
    const c=document.createElement('canvas').getContext('2d')
    c.drawImage(im,0,0,120,150)
    return new Set(c.getImageData(0,0,120,150).data).size
  },png.toString('base64'))
  assert.ok(pixels>160)
  await tap('home');await tap('daily');await capture('daily')
  assert.match(await text('.scores small'),/^\d{4}-\d\d-\d\d$/)
  await tap('home')
  for(let i=0;i<10;i++){await tap('classic');await tap('home');assert.equal(await page.locator('canvas').count(),1)}
  // Corrupt persisted bytes with the browser storage API outside a running match.
  await session.send('DOMStorage.enable')
  await session.send('DOMStorage.setDOMStorageItem',{storageId:{securityOrigin:'file://',isLocalStorage:true},key:'oak.match',value:'{broken'})
  await page.reload()
  assert.equal(await text('[data-do=classic]'),'Play Classic')
  assert.equal(await storage(),'null')
  await tap('settings')
  await page.locator('#auto').check()
  await page.locator('#manual').uncheck()
  await tap('close')
  await tap('classic')
  // Observe real AI turns, including the stack that would otherwise disappear.
  const previews=[]
  await page.exposeFunction('recordPreview',p=>previews.push(p))
  await page.evaluate(()=>{
    let start,stack,count
    new MutationObserver(()=>{
      const label=document.querySelector('.play-score')
      if(label&&!start){
        start=performance.now()
        stack=document.querySelectorAll('.stack .card').length
        count=Number(document.querySelector('.ring b').textContent)
      }else if(!label&&start){
        window.recordPreview({duration:performance.now()-start,stack,count})
        start=null
      }
    }).observe(document.querySelector('#scene'),{childList:true})
  })
  let rounds=0
  for(let step=0;step<440;step++){
    await page.waitForFunction(()=>document.querySelector('.summary,.main:enabled,.hand button:enabled'))
    if(await page.locator('.summary').count())break
    const key=await page.locator('.main').getAttribute('data-do')
    if(key==='discard'){
      await hand.nth(0).tap();await hand.nth(1).tap()
      rounds++
    }else if(key==='play'){
      await page.locator('.hand button:enabled').first().tap()
    }
    assert.notEqual(key,'peg')
    assert.notEqual(key,'confirm')
    await tap(key)
  }
  assert.ok(rounds>=2)
  assert.ok(previews.length>0)
  assert.ok(previews.every(p=>p.stack>0&&p.count>0&&p.count<=31&&p.duration>=700),JSON.stringify(previews))
  assert.match(await text('.summary h1'),/121/)
  const completed=JSON.parse(await storage()).data
  assert.deepEqual(await page.locator('.stats dd').allTextContents(),[rounds,completed.best,completed.pegging,'#'+completed.s.seed].map(String))
  await capture('classic-result')
  await tap('again')
  assert.equal(await page.locator('.hand button').count(),6)
  assert.deepEqual(JSON.parse(await storage()).data.s.scores,[0,0])
  assert.deepEqual(errors,[])
  const report={base:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),date:new Date(),rounds,previews,audio,captures,pixels,errors}
  writeFileSync(out+'report.json',JSON.stringify(report,null,2))
  console.log('Playtest passed',captures.length,'screens',pixels,'pixel levels',audio)
}catch(e){
  console.error(errors)
  await page.screenshot({path:out+'failure.png'})
  throw e
}finally{
  await context.close()
  await browser.close()
}
