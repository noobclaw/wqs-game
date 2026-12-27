// Local input driver for machines with Chromium but no package manager.
// Browser traffic is fulfilled from the web tree over a private pipe.
import {spawn} from 'node:child_process'
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {resolve,join,sep,extname} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'

export async function launch({root,mime,faults,viewport}){
  const profile=await mkdtemp(join(tmpdir(),'pr-chromium-'))
  const executable=process.env.CHROMIUM_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  const child=spawn(executable,['--headless=new','--remote-debugging-pipe','--no-first-run','--no-default-browser-check',
    '--disable-background-networking','--disable-component-update','--disable-sync','--disable-extensions','--mute-audio',
    '--host-resolver-rules=MAP * ~NOTFOUND','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','inherit','pipe','pipe']})
  let seq=0,text='',sessionId
  const requests=new Map()
  const exited=new Promise(resolve=>child.once('exit',code=>{
    for(const cb of requests.values())cb({error:'Browser exit '+code})
    resolve()
  }))
  function send(method,params={}){
    return new Promise((ok,no)=>{
      const id=++seq
      const timer=setTimeout(()=>no(Error('Timeout '+method)),10000)
      requests.set(id,m=>{
        clearTimeout(timer);requests.delete(id)
        if(m.error)no(Error(method+' '+JSON.stringify(m.error)))
        else ok(m.result)
      })
      child.stdio[3].write(JSON.stringify({sessionId,id,method,params})+'\0')
    })
  }
  async function serve({requestId,request}){
    const url=new URL(request.url)
    const file=resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname))
    const type=mime[extname(file)]
    if(url.origin!=='http://127.0.0.1'||!file.startsWith(resolve(root)+sep)||!type){
      faults.push(request.url)
      return send('Fetch.failRequest',{requestId,errorReason:'BlockedByClient'})
    }
    const body=(await readFile(file)).toString('base64')
    return send('Fetch.fulfillRequest',{requestId,responseCode:200,body,responseHeaders:[{name:'Content-Type',value:type}]})
  }
  child.stdio[4].setEncoding('utf8').on('data',chunk=>{
    const messages=(text+chunk).split('\0')
    text=messages.pop()
    for(const raw of messages){
      const m=JSON.parse(raw),p=m.params
      if(m.id)requests.get(m.id)?.(m)
      if(m.method==='Fetch.requestPaused')serve(p).catch(e=>faults.push(String(e)))
      if(m.method==='Runtime.exceptionThrown')faults.push(p.exceptionDetails.exception?.description||p.exceptionDetails.text)
      if(m.method==='Runtime.consoleAPICalled'&&p.type==='error')faults.push(JSON.stringify(p.args))
      if(m.method==='Network.loadingFailed')faults.push(p.errorText)
    }
  })
  async function close(){
    if(child.exitCode===null)await send('Browser.close').catch(()=>child.kill())
    await exited
    await rm(profile,{recursive:true,force:true,maxRetries:3})
  }
  try{
    const {targetId}=await send('Target.createTarget',{url:'about:blank'})
    ;({sessionId}=await send('Target.attachToTarget',{targetId,flatten:true}))
    for(const name of ['Page','Network','Runtime','Fetch'])await send(name+'.enable')
    await send('Emulation.setTouchEmulationEnabled',{enabled:true})
    const size=({width,height})=>send('Emulation.setDeviceMetricsOverride',{width,height,mobile:true,deviceScaleFactor:1})
    await size(viewport)
    async function evaluate(fn){
      const r=await send('Runtime.evaluate',{expression:typeof fn==='string'?fn:'('+fn+')()',returnByValue:true,awaitPromise:true})
      if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text)
      return r.result.value
    }
    async function waitForFunction(fn){
      const start=Date.now()
      while(!await evaluate(fn)){
        if(faults.length||Date.now()-start>6000)throw Error('Waiting for '+fn+' '+faults)
        await delay(30)
      }
    }
    function locator(selector){
      const el='document.querySelector('+JSON.stringify(selector)+')'
      const apply=fn=>evaluate('('+fn+')('+el+')')
      const waitFor=()=>waitForFunction('!!'+el)
      async function boundingBox(){
        await waitFor()
        return apply(el=>{
          el.scrollIntoView({block:'nearest',inline:'nearest'})
          return el.getBoundingClientRect().toJSON()
        })
      }
      async function tap(){
        const b=await boundingBox()
        const x=b.x+b.width/2,y=b.y+b.height/2
        if(!await evaluate(el+'.contains(document.elementFromPoint('+x+','+y+'))'))throw Error('Occluded '+selector)
        await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
        await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
        await delay(38)
      }
      return {evaluate:apply,waitFor,boundingBox,tap,
        fill:async text=>{await tap();await send('Input.insertText',{text})},
        count:()=>evaluate('document.querySelectorAll('+JSON.stringify(selector)+').length'),
        innerText:()=>apply(el=>el.innerText)}
    }
    let x=0,y=0,buttons=0
    const mouse=(type)=>send('Input.dispatchMouseEvent',{type,x,y,buttons,button:'left',clickCount:1})
    return {evaluate,locator,waitForFunction,setViewportSize:size,close,
      addInitScript:fn=>send('Page.addScriptToEvaluateOnNewDocument',{source:'('+fn+')()'}),
      waitForTimeout:delay,goto:url=>send('Page.navigate',{url}),
      reload:async()=>{await send('Page.reload');await delay(100)},
      mouse:{move:async(a,b,{steps=1}={})=>{
        const tx=x,ty=y
        for(let i=1;i<=steps;i++){x=tx+(a-tx)*i/steps;y=ty+(b-ty)*i/steps;await mouse('mouseMoved')}
      },down:()=>{buttons=1;return mouse('mousePressed')},up:()=>{buttons=0;return mouse('mouseReleased')}},
      screenshot:async({path})=>writeFile(path,Buffer.from((await send('Page.captureScreenshot')).data,'base64'))}
  }catch(e){await close();throw e}
}
