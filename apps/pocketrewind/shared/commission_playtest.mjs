// Isolated native billing fixture. Only the Restore button produces a response.
// A browser profile starts empty and all workshop actions use real inputs.
import {launch} from './offline_chromium.mjs'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {mkdir,mkdtemp,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {contracts} from '../web/engine/contracts.js'
import {stories,epilogues} from '../web/engine/stories.js'
import {dailyContract} from '../web/engine/repairEngine.js'

const root=fileURLToPath(new URL('../web/',import.meta.url))
const parent=join(root,'../shared/test-results')
await mkdir(parent,{recursive:true})
const out=await mkdtemp(join(parent,'commissions-'))
const faults=[],finished=[]
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'}
const page=await launch({root,mime,faults,viewport:{width:390,height:844}})
const button=id=>page.locator('[data-action="'+id+'"]')
let step=''
const tap=async id=>{
  step=id
  await button(id).tap()
  assert.deepEqual(faults,[])
}
const shot=name=>page.screenshot({path:join(out,name+'.png')})
const show=name=>page.locator('main[data-screen="'+name+'"]').waitFor()
const screws=async()=>{
  await tap('tool:screwdriver')
  for(let n=0;n<4;n++)await tap('screw:'+n)
}
async function solve(c){
  const k=c.id,third=k.endsWith('-3')&&!c.date
  await tap('power')
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('.scene')).pointerEvents!=='none')
  await screws()
  await tap('cover')
  if(third){
    await page.waitForTimeout(470)
    await shot(k+'-open')
  }
  for(const f of c.faults)for(const tool of f.tools){
    await tap('tool:'+tool)
    for(let n=0;n<(tool==='brush'?3:1);n++)await tap('part:'+f.id)
    if(tool==='solder')await page.waitForTimeout(720)
  }
  if(c.calibration){
    const b=await page.locator('input[type=range]').boundingBox()
    await page.mouse.move(b.x+16,b.y+22);await page.mouse.down()
    await page.mouse.move(b.x+16+(b.width-32)*c.calibration/100,b.y+22,{steps:6})
    await page.mouse.up()
  }
  assert.equal(await button('cover').count(),1,k)
  await tap('cover');await screws();await tap('power')
  await show(c.date?'result':'postcard')
  if(!c.date){
    assert.equal(await page.locator('.paper p').innerText(),stories.en[c.device].letters[Number(k.at(-1))-1][1])
    if(third){
      await page.waitForTimeout(860)
      await shot(k+'-alive')
    }
  }
  finished.push(k)
  console.log(k)
}
try{
  console.log(out)
  await page.addInitScript(()=>{
    window.Workshop={postMessage(body){
      const {action,value}=JSON.parse(body)
      if(action==='restore'&&value==='com.wqs.pocketrewind.full_unlock'){
        setTimeout(()=>window.workshopEvent('restored',value),25)
      }
    }}
  })
  await page.goto('http://127.0.0.1/')
  await show('shelf')
  assert.equal(await page.locator('.device .lock img').count(),7)
  await tap('device:pager');await show('paywall');await tap('restore')
  await show('shelf')
  assert.equal(await page.locator('.device .lock img').count(),0)
  await tap('device:pager');await tap('sandbox');await tap('skip')
  await solve({id:'sandbox',date:true,faults:[]})
  await tap('back')
  assert.match(await button('book').innerText(),/0\/30/)
  const date=await page.evaluate(()=>{
    const d=new Date()
    return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)
  })
  await tap('daily');await solve(dailyContract(date))
  await tap('back')
  assert.match(await button('daily').innerText(),/✓.*1/)
  await tap('book')
  assert.equal(await page.locator('.badges small').count(),1)
  assert.equal(await page.locator('.seal:enabled').count(),0)
  await tap('back')
  for(const c of contracts){
    await tap('device:'+c.device);await tap('job:'+c.id)
    assert.equal(await page.locator('.paper p').innerText(),stories.en[c.device].letters[Number(c.id.at(-1))-1][0])
    await tap('begin')
    await solve(c)
    await tap('back')
    assert.match(await button('book').innerText(),new RegExp('\\b'+(finished.length-2)+'/30'))
  }
  await page.reload();await show('shelf');await tap('book')
  assert.equal(await page.locator('.seal:enabled').count(),30)
  assert.equal(await page.locator('.paper p').innerText(),epilogues.en)
  await page.waitForTimeout(410);await shot('epilogue')
  assert.deepEqual(faults,[])
  console.log('All 30 commissions, sandbox, daily and epilogue OK')
}catch(e){
  await shot('_failure')
  console.error(step,faults)
  throw e
}finally{
  await page.close()
  await writeFile(join(out,'report.json'),JSON.stringify({step,faults,finished},null,2))
}
