import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:process.platform==='darwin'?'chrome':undefined,
  args:['--autoplay-policy=user-gesture-required']})
try{
  const context=await b.newContext({hasTouch:true,viewport:{width:390,height:844}})
  const page=await context.newPage(),cdp=await context.newCDPSession(page)
  const audio=[]
  cdp.on('WebAudio.contextCreated',e=>audio.push(e.context.contextState))
  cdp.on('WebAudio.contextChanged',e=>audio.push(e.context.contextState))
  await cdp.send('WebAudio.enable')
  await page.goto(new URL('../web/index.html',import.meta.url).href)
  await page.locator('[data-do=rules]').tap()
  await page.locator('[data-do=learn]').waitFor({state:'visible'})
  assert.ok(audio.includes('running'),audio.join(','))
  console.log('Touch audio',audio)
}finally{await b.close()}
