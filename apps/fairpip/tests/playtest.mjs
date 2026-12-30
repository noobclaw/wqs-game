import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir, readFile, writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import '../web/engine.js'
import '../web/puzzles.js'
import '../web/i18n.js'
const results=new URL('../shared/test-results/',import.meta.url)
await mkdir(results,{recursive:true})
const browser=await chromium.launch({headless:true,...(process.platform==='darwin'?{channel:'chrome'}:{})})
const errors=[],shots=[]
const page=await browser.newPage({hasTouch:true,locale:'en-US',viewport:{width:390,height:844},deviceScaleFactor:1})
page.setDefaultTimeout(6500)
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
page.on('requestfailed',r=>errors.push(r.url()))
page.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status())})
// Test-only origin and read-only telemetry. The store responds only to bridge requests.
await page.route('**/*',async route=>{
  const u=new URL(route.request().url()),file=u.pathname.slice(1)
  if(u.origin!=='https://fairpip.test'||!/^[a-z0-9.]+$/.test(file))return route.abort()
  let body=await readFile(new URL('../web/'+file,import.meta.url),'utf8')
  if(file==='app.js')body+='\nwindow.render_game_to_text=()=>JSON.stringify({game,busy,modal,selected,options,heat,markers,theme,level,pro})'
  await route.fulfill({body,contentType:({'html':'text/html','css':'text/css','js':'application/javascript','svg':'image/svg+xml'})[file.split('.').pop()]+'; charset=utf-8'})
})
await page.addInitScript(()=>{
  const fill=CanvasRenderingContext2D.prototype.fillText
  window.boardText=[]
  CanvasRenderingContext2D.prototype.fillText=function(...args){
    if(this.canvas.id==='board')window.boardText.push(args)
    return fill.apply(this,args)
  }
  let owned=false
  window.FairPipAndroid={send(action){
    if(action==='buy')owned=true
    if(['products','buy','restore'].includes(action))queueMicrotask(()=>window.fairStore(action==='products'?'products':owned?'':'empty',owned?'€5,49':'',owned))
  }}
})
const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
const el=id=>page.locator('button[data-do="'+id+'"]:visible').last()
async function idle(){
  await page.waitForFunction(()=>!JSON.parse(window.render_game_to_text()).busy)
  assert.deepEqual(errors,[])
}
async function click(id){await el(id).tap();await idle()}
const select=(key,v)=>page.locator('#'+key).selectOption({value:String(v)})
async function shot(name){
  await idle()
  await page.screenshot({path:new URL(name+'.png',results).pathname,animations:'disabled'})
  shots.push(name)
  const issue=await page.evaluate(()=>{
    const root=document.querySelector('aside').hidden?document.querySelector('main'):document.querySelector('section')
    const out=[]
    for(const x of root.querySelectorAll('button,select,canvas,.title,.line,header')){
      const r=x.getBoundingClientRect()
      if(!r.width)continue
      if(r.left< -1||r.right>innerWidth+1||(!x.closest('.scroll')&&(r.top< -1||r.bottom>innerHeight+1))||x.scrollWidth>x.clientWidth+2)
        out.push([x.outerHTML.slice(0,130),r.toJSON(),x.scrollWidth,x.clientWidth])
    }
    return out
  })
  assert.deepEqual(issue,[],name+' '+JSON.stringify(issue))
}
async function coord(i){
  const box=await page.locator('#board').boundingBox()
  const j=i>12?i-13:12-i
  const x=i===-1?699:i===25||i===0?390:66+j*54+(j>=6?54:0)
  const y=i===-1?432+(await state()).game.s*42:i===25?557:i===0?307:i>12?72:792
  return [box.x+x*box.width/780,box.y+y*box.height/864]
}
async function point(i){await page.touchscreen.tap(...await coord(i));await idle()}
async function move(m,drag=false){
  const {game:g}=await state()
  if(drag){
    await page.mouse.move(...await coord(m.from));await page.mouse.down()
    await page.mouse.move(...await coord(m.to),{steps:8});await page.mouse.up()
  }else{
    await point(m.from)
    assert.equal((await state()).selected,m.from)
    await point(m.to)
  }
  await idle()
  const {game:n}=await state()
  assert.deepEqual(n.b,FP.play(g.b,g.s,m))
  assert.equal(n.moves.length,g.moves.length+1)
}
async function playPath(path){
  for(const m of path)await move(m)
  await click('confirm')
}
const solve=p=>FP.lines(p.b,1,p.roll).find(path=>Puzzles.won(p,path.reduce((b,m)=>FP.play(b,1,m),p.b)))
async function size(width,height){await page.setViewportSize({width,height});await page.waitForFunction(()=>Math.abs(document.querySelector('#stage').offsetHeight-innerHeight)<2)}
try{
  await page.goto('https://fairpip.test/index.html')
  assert(await el('new').isVisible())
  await shot('home')
  await click('settings');await shot('settings')
  assert(!(await page.locator('aside').innerText()).includes('$'))
  await click('close');await click('rules');await shot('rules');await click('learn')
  for(let i=1;i<=5;i++){
    const {game:g}=await state();assert.equal(g.lesson,i)
    await shot('lesson-'+i)
    if(i===4){
      assert(await page.evaluate(()=>window.boardText.some(([text,x,y])=>text==='11→0/36'&&Math.abs(x-498)<45&&y>620)))
      assert.equal((await state()).heat[5],11)
      assert.equal((await state()).markers[5],0)
      assert((await page.locator('.compare').innerText()).includes('11/36 → 0/36'))
    }
    if(i===1){
      await point(21);assert.deepEqual((await state()).game.b,g.b)
      await move({from:13,to:9},true);await click('undo');assert.deepEqual((await state()).game.b,g.b)
    }
    await point(g.to);assert.equal((await state()).game.moves.length,1)
    await click('confirm')
  }
  assert.equal((await state()).game,null)
  await click('new');await page.locator('#two').check();await click('begin');await shot('game')
  await el('roll').tap()
  for(let i=0;i<4;i++)await page.screenshot({path:new URL('motion-'+i+'.png',results).pathname})
  await idle()
  let g=(await state()).game
  while(g.phase==='open'){await click('roll');g=(await state()).game}
  assert(Fair.verify(g.packs[0],g.packs[0].log))
  await click('proof');await shot('proof')
  assert((await page.locator('aside').innerText()).includes(g.packs[0].hash))
  assert((await page.locator('aside').innerText()).includes('Verified'))
  await page.locator('details').first().locator('summary').tap()
  assert((await page.locator('aside').innerText()).includes(g.packs[0].seed))
  await click('close');await move((await state()).options[0],true)
  const saved=(await state()).game
  await page.reload();await click('resume')
  assert.deepEqual((await state()).game,saved)
  await click('undo');await click('rules');await click('learn');await click('home');await click('resume')
  assert.deepEqual((await state()).game.b,g.b)
  await click('risk');assert.equal((await state()).modal,'shop');await shot('shop')
  await click('restore');assert((await page.locator('aside').innerText()).includes('No purchase'))
  await click('buy');assert((await state()).pro);await click('close')
  await click('settings');await page.locator('#motion').check()
  for(let k=0;k<4;k++){
    await select('theme',k);await click('close');await shot('board-'+k);await click('settings')
  }
  await select('theme',0);await click('close')
  await click('home')
  for(const [i,lang] of I18N.codes.entries()){
    await size(390,844);await click('settings');await select('language',i)
    assert.equal(await page.locator('html').getAttribute('dir'),lang==='ar'?'rtl':'ltr')
    await shot(lang+'-settings')
    await click('close');await shot(lang+'-home')
    assert.equal(await page.locator('.title p').textContent(),I18N.dict.subtitle[i])
    await click('resume');await shot(lang+'-game')
    await size(844,390);await shot(lang+'-wide')
    await click('settings');await shot(lang+'-wide-settings');await click('close')
    await click('home');await shot(lang+'-wide-home')
  }
  await size(390,844);await click('settings');await select('language',0);await click('close')
  for(const [w,h] of [[320,568],[1024,600],[1280,720]]){
    await size(w,h);await shot('home-'+w);await click('resume');await shot('board-'+w);await click('home')
  }
  await size(390,844)
  await click('new');await page.locator('#two').check();await page.locator('#real').check()
  await select('target',1);assert.equal(await page.locator('#target').inputValue(),'1');await click('begin');assert.equal((await state()).game.m.target,3)
  assert.equal(await page.locator('.cube').innerText(),'×1')
  assert.equal(await el('proof').locator('svg rect').count(),1)
  await click('roll');await shot('real');await click('d0');assert((await state()).game.tie)
  await click('roll');await click('d30')
  await click('risk');await point(13);await shot('risk')
  assert(Object.keys((await state()).markers).length>0)
  const labels=await page.evaluate(()=>window.boardText.filter(([text])=>String(text).includes('/36')))
  assert(labels.some(([text])=>text==='17/36 47%'))
  for(const [text,x,y] of labels){
    assert(Math.abs(y-432)>70||Math.min(Math.abs(x-310),Math.abs(x-470))>105,'dice overlap: '+text)
  }
  await click('risk')
  await playPath(FP.ai(FP.initial(),1,[6,1],1))
  await click('double');await shot('double');await click('take')
  assert.equal((await state()).game.m.cube,2)
  await click('roll');await click('d35')
  assert.equal(await page.locator('.cube').innerText(),'×2 ○')
  await shot('cube-move')
  let path=FP.ai((await state()).game.b,-1,[6,6,6,6],1)
  for(const m of path)await move(m)
  for(const m of path)await click('undo')
  await playPath(path)
  await click('double');await click('drop')
  assert.deepEqual((await state()).game.m.score,[2,0])
  await click('next');assert((await state()).game.m.crawford)
  assert.equal(await page.locator('.cube').innerText(),'Crawford')
  await shot('crawford')
  await size(320,568);await shot('crawford-small')
  await size(844,390);await shot('crawford-wide')
  await size(390,844)
  for(let i=0;i<120;i++){
    let {game:g}=await state()
    if(g.end)break
    await click('roll')
    await click(i===0?'d33':i%3===1?'d35':i%3===2?'d28':'d21')
    g=(await state()).game
    await playPath(FP.ai(g.b,g.s,g.roll,1))
  }
  const finished=(await state()).game
  assert(finished.end&&FP.off(finished.b,finished.end.winner)===15)
  assert(finished.stats.top.length>0)
  for(const entry of finished.stats.top){
    const sign=(finished.stats.turns-entry.turn)%2?-finished.s:finished.s
    assert((await page.locator('aside').innerText()).includes((sign===1?'○':'●')+' #'+entry.turn+' '))
  }
  await shot('summary');await click('share');await shot('card')
  const data=await page.locator('#card').evaluate(x=>[x.width,x.height,x.toDataURL()])
  assert.deepEqual(data.slice(0,2),[1080,1350])
  await writeFile(new URL('result.png',results),Buffer.from(data[2].split(',')[1],'base64'))
  await click('close');await click('home');await click('daily')
  await playPath(solve((await state()).game.puzzle));assert.equal(await page.locator('header h2').innerText(),'Solved');await click('home')
  await click('puzzles');await shot('catalog');await click('p1')
  for(let i=1;i<=60;i++){
    const {game:g}=await state();assert.equal(g.puzzle.id,i)
    await shot('puzzle-'+i);await playPath(solve(g.puzzle))
    assert.equal(await page.locator('header h2').innerText(),'Solved');await click(i===60?'puzzles':'p'+(i+1))
  }
  await click('close');await click('home')
  await click('new');await page.locator('#real').check();await click('begin')
  await click('roll');await click('d5')
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).game.stats.turns===1)
  assert.equal((await state()).game.s,1)
  await click('home')
  for(const drop of [false,true]){
    await click('new');await page.locator('#real').check();await select('target',drop?3:2);await click('begin')
    for(const id of drop?[30,1,7,9]:[30,1]){
      await el('roll').tap();await click('d'+id)
      const g=(await state()).game
      if(g.s===1)await playPath(FP.ai(g.b,1,g.roll,1))
      else await page.waitForFunction(()=>{
        const {game:g}=JSON.parse(window.render_game_to_text())
        return g.s===1&&g.phase==='roll'
      })
    }
    await el('double').tap()
    const banner=page.locator('.decision')
    assert.equal(await banner.innerText(),drop?'Computer declined the double · ×1':'Computer accepted the double · ×2')
    const [notice,cube]=await Promise.all([banner.boundingBox(),page.locator('.cube').boundingBox()])
    assert(notice.y>cube.y+cube.height||notice.x>cube.x+cube.width)
    await page.screenshot({path:new URL((drop?'cpu-drop':'cpu-take')+'.png',results).pathname})
    shots.push(drop?'cpu-drop':'cpu-take')
    await banner.waitFor({state:'detached'})
    if(drop){
      assert.deepEqual((await state()).game.m.score,[1,0])
      assert.equal((await state()).modal,'summary')
    }else assert.equal(await page.locator('.cube').innerText(),'×2 ●')
    await click('home')
  }
  for(let i=0;i<10;i++){await click('new');await click('begin');assert.equal((await state()).game.stats.turns,0);await click('home')}
  // A second, fully committed game reaches the results screen without manual input.
  await click('new');await page.locator('#two').check();await click('begin')
  const commit=(await state()).game.packs[0].hash
  for(let i=0;i<450;i++){
    let {game:g}=await state()
    if(g.end)break
    await click('roll');g=(await state()).game
    if(g.phase==='open')continue
    await playPath(FP.ai(g.b,g.s,g.roll,1))
  }
  const digital=(await state()).game
  assert(digital.end&&digital.packs[0].hash===commit&&digital.packs.every(p=>Fair.verify(p,p.log)))
  await shot('committed-score');await click('proof')
  assert((await page.locator('aside').innerText()).includes(commit))
  await click('close');await click('share');await shot('committed-card')
  await writeFile(new URL('committed-result.png',results),Buffer.from(await page.locator('#card').evaluate(c=>c.toDataURL().split(',')[1]),'base64'))
  await click('close');await click('home')
  await click('settings');await page.locator('#motion').uncheck();await click('close')
  await click('new');await select('level',4);await click('begin')
  const frames=[]
  const started=Date.now()
  await el('roll').tap()
  while(Date.now()-started<10500){
    const now=await state(),g=now.game
    if(!now.busy&&!now.modal){
      if(g.phase==='open'||(g.phase==='roll'&&g.s===1))await el('roll').tap()
      else if(g.phase==='move'&&g.s===1){
        if(now.options.length)await move(now.options[0])
        else await click('confirm')
      }
    }
    await page.screenshot({path:new URL('motion-run-'+String(frames.length).padStart(3,'0')+'.png',results).pathname})
    frames.push(Date.now()-started)
  }
  assert(frames.length>=10)
  assert.deepEqual(errors,[])
  console.log('Digital game',digital.stats.turns,'turns. Motion samples',frames.length)
  console.log('Playwright passed',shots.length,'screens',finished.stats.turns,'turns')
  await writeFile(new URL('report.json',results),JSON.stringify({head:execFileSync('git',['rev-parse','HEAD']).toString().trim(),browser:browser.version(),shots,errors,frames,digital:digital.stats,stats:finished.stats},null,2))
}catch(e){
  await page.screenshot({path:new URL('_failure.png',results).pathname})
  console.error(errors);throw e
}finally{await browser.close()}
