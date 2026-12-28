import test from 'node:test'
import assert from 'node:assert/strict'
import {contracts,devices} from '../engine/contracts.js'
import {defaults} from '../engine/storage.js'
import {act,start,pending} from '../engine/repairEngine.js'
import {render,preload,ensureDeviceArt,targets,nearestPart,particles,paintGauge} from '../deviceRenderer.js'
import {certificate} from '../engine/shareCard.js'
import {messages} from '../engine/i18n.js'

// A drawing-command recorder tests which layers are actually requested.
// Pixel checks and hit testing are separate Chromium gates.
function recorder(){
  const images=[],labels=[],arcs=[]
  const stack=[],bounds=new Map(),highlights=[]
  let matrix=[1,0,0,1,0,0]
  function point(x,y){
    const [a,b,c,d,e,f]=matrix
    return [a*x+c*y+e,b*x+d*y+f]
  }
  const ctx={
    save(){stack.push(matrix)},restore(){assert.ok(stack.length);matrix=stack.pop()},
    translate(x,y){numbers(x,y);matrix=[...matrix.slice(0,4),...point(x,y)]},
    scale(x,y){
      numbers(x,y)
      const [a,b,c,d,e,f]=matrix
      matrix=[a*x,b*x,c*y,d*y,e,f]
    },
    rotate(angle){
      numbers(angle)
      const [a,b,c,d,e,f]=matrix,cos=Math.cos(angle),sin=Math.sin(angle)
      matrix=[a*cos+c*sin,b*cos+d*sin,c*cos-a*sin,d*cos-b*sin,e,f]
    },
    drawImage(image,x,y,w,h){
      assert.ok(image?.src);images.push(image.src);numbers(x,y,w,h)
      bounds.set(image.src,[point(x+w/2,y+h/2),point(x,y),point(x+w,y+h)])
    },
    fillText(text,...args){assert.equal(typeof text,'string');labels.push(text);numbers(...args)},
    beginPath(){this.arcCenter=null},
    arc(x,y,r,start,end,ccw=false){
      numbers(x,y,r,start,end);assert.equal(typeof ccw,'boolean');assert.ok(r>=0)
      this.arcCenter=point(x,y);arcs.push(this.arcCenter)
    },
    stroke(){if(this.strokeStyle==='#ff6946')highlights.push(this.arcCenter)},
    createLinearGradient:gradient,createRadialGradient:gradient
  }
  function numbers(...v){for(const n of v)assert.equal(Number.isFinite(n),true)}
  function gradient(...args){numbers(...args);return {addColorStop(){}}}
  for(const key of ['clearRect','moveTo','lineTo','ellipse','arcTo',
    'fill','fillRect','strokeRect'])ctx[key]=numbers
  return {ctx,images,labels,arcs,bounds,highlights,balanced:()=>assert.equal(stack.length,0)}
}
test('service layers, dish contents, tools and all ten certificate animations',t=>{
  globalThis.Image=class {complete=true;naturalWidth=100}
  t.after(()=>{delete globalThis.Image})
  preload()
  const p={...defaults(),isPro:true,name:'Ink'}
  for(const c of contracts){
    ensureDeviceArt(c.device)
    const j=start(p,c.id).job
    const frame=(fx={time:0},t=2)=>{
      const r=recorder()
      render(r.ctx,j,t,fx,'inspect','',false)
      r.balanced()
      if(j.coverRemoved){
        const board='assets/'+c.device+'-inside.png'
        const [center,topLeft,bottomRight]=r.bounds.get(board)
        assert.deepEqual(center,[195,282],c.device+' interior center')
        assert.deepEqual(topLeft,[195-400*.44,282-370*.44])
        assert.deepEqual(bottomRight,[195+400*.44,282+370*.44])
        const parts=targets(j).filter(([kind])=>kind==='part')
        for(const [kind,id,x,y] of targets(j)){
          assert.ok(x>=20&&x<=370&&y>=20&&y<=460,[kind,id,x,y])
        }
        for(const [,id,x,y] of parts)assert.equal(nearestPart(j.device,x,y),id)
        if(j.stage!=='calibration')assert.deepEqual(parts.map(p=>p[1]).sort(),[...devices[j.device]].sort())
        const centers=pending(j).map(f=>parts.find(([,id])=>id===f.id).slice(2))
        assert.deepEqual(r.highlights,centers,c.device+' fault rings and hit targets')
      }
      return r.images
    }
    const hit=(type,target,tool)=>{
      assert.deepEqual(act(j,{type,target,tool}),{ok:true})
      return frame({type,target,tool,time:1.9})
    }
    assert.deepEqual(frame(),['assets/'+c.device+'.png'])
    assert.ok(hit('power').includes('assets/'+c.device+'-front.png'))
    for(let n=0;n<4;n++){
      const layers=frame()
      assert.equal(layers.filter(id=>id==='assets/screw.png').length,4-n)
      assert.equal(layers[0],'assets/dish'+n+'.png')
      hit('screw',n,'screwdriver')
    }
    assert.equal(frame()[0],'assets/dish4.png')
    const back=recorder()
    render(back.ctx,j,1,{time:0},'','',false)
    assert.deepEqual(back.bounds.get('assets/'+c.device+'-lid.png')[0],[195,282])
    hit('cover')
    assert.ok(frame().includes('assets/'+(c.device+'-inside')+'.png'))
    p.mode='master'
    const unassisted=recorder()
    render(unassisted.ctx,j,2,{time:0},'','',false)
    assert.deepEqual(unassisted.highlights,[])
    assert.equal(targets(j).length,devices[c.device].length)
    p.mode='cozy'
    for(const f of c.faults)for(const tool of f.tools){
      const layers=hit('part',f.id,tool)
      assert.ok(layers.includes('assets/'+tool+'.png'))
      if(tool==='tweezers'&&['handheld','musicbox','turntable','pager'].includes(c.device)){
        assert.ok(layers.includes('assets/'+c.device+'-bare.png'))
      }
      frame()
    }
    if(j.calibration)hit('calibrate',j.calibration)
    hit('cover')
    for(let n=0;n<4;n++)hit('screw',n,'screwdriver')
    hit('power')
    const front=recorder()
    render(front.ctx,j,1,{time:0},'','',true)
    assert.deepEqual(front.bounds.get('assets/'+c.device+'-front.png')[0],[195,226])
    for(const elapsed of [.1,.4,1.2]){
      const r=recorder()
      certificate({getContext:()=>r.ctx},j,messages.en,72,elapsed)
      assert.ok(r.images.includes('assets/'+c.device+'-front.png'))
      assert.equal(r.labels.includes('Ink'),false)
      assert.equal(r.labels.includes('1:12'),true)
      r.balanced()
    }
    const named=recorder()
    certificate({getContext:()=>named.ctx},{...j,profile:{...p,hideName:false}},messages.en,72,2)
    assert.equal(named.labels.includes('Ink'),true)
  }
})
test('free teardown requires ownership and never earns a badge',()=>{
  const p=defaults()
  assert.deepEqual(start(p,'cassette-1',true),{ok:false,reason:'paywall_required'})
  p.isPro=true
  for(const device of Object.keys(devices)){
    const j=start(p,device+'-1',true).job
    const hit=(type,target)=>assert.deepEqual(act(j,{type,target,tool:'screwdriver'}),{ok:true})
    hit('power')
    for(let i=0;i<4;i++)hit('screw',i)
    hit('cover')
    for(const id of devices[device])hit('inspect',id)
    assert.deepEqual(j.learned,devices[device])
    assert.equal(targets(j).filter(([type])=>type==='cover').length,1)
    hit('cover')
    for(let i=0;i<4;i++)hit('screw',i)
    hit('power')
    assert.equal(j.powerOk,true)
    assert.deepEqual(p.completedContracts,[])
    assert.deepEqual(p.discoveredParts,[])
  }
})
test('particle overlay expires, honors reduced motion and aligns the tool to the socket',()=>{
  const j=start(defaults(),'cassette-3').job
  for(const [target,tool] of [['joint','solder'],['head','brush'],['belt','parts']]){
    const fx={type:'part',time:0,target,tool}
    const r=recorder()
    particles(r.ctx,j,.1,fx,null,false)
    assert.ok(r.arcs.length>0)
    r.balanced()
    if(tool==='parts')assert.deepEqual(r.arcs[0],[195+13*.44,282+132*.44])
    for(const [age,reduced] of [[.1,true],[2,false]]){
      const quiet=recorder()
      particles(quiet.ctx,j,age,fx,null,reduced)
      assert.deepEqual(quiet.arcs,[])
      quiet.balanced()
    }
  }
  for(const value of [0,57,62,67,100]){
    const r=recorder()
    paintGauge(r.ctx,value,62,2)
    r.balanced()
  }
})
test('mechanical damage uses different visible clues even with all guidance off',()=>{
  const p={...defaults(),isPro:true,mode:'master'}
  const drawings=new Set()
  for(const issue of ['snapped','cracked','loose','stuck','offset','dead']){
    const j=start(p,'turntable-1').job
    act(j,{type:'power'})
    for(let i=0;i<4;i++)act(j,{type:'screw',target:i,tool:'screwdriver'})
    act(j,{type:'cover'})
    j.faults=[{...j.faults[0],issue}]
    const r=recorder(),ops=[]
    for(const name of ['arc','moveTo','lineTo','arcTo']){
      const run=r.ctx[name]
      r.ctx[name]=(...args)=>{ops.push([name,...args]);run.apply(r.ctx,args)}
    }
    render(r.ctx,j,2,{time:0},'','',false)
    drawings.add(JSON.stringify(ops))
  }
  assert.equal(drawings.size,6)
})

test('delayed, broken and evicted layers are skipped and onload requests a repaint',async t=>{
  const images=new Map()
  let repaints=0
  globalThis.Image=class {
    complete=false
    naturalWidth=0
    set src(url){this.url=url;images.set(url,this)}
    get src(){return this.url}
    decode(){return Promise.reject(Error('decode rejected'))}
  }
  t.after(()=>{delete globalThis.Image})
  const renderer=await import('../deviceRenderer.js?delayed')
  renderer.preload(()=>repaints++)
  assert.equal(images.size,14)
  renderer.ensureDeviceArt('pager')
  assert.ok(images.has('assets/pager-bare.png'))
  assert.ok(!images.has('assets/clock-front.png'))
  assert.ok(!images.has('assets/guard.png'))
  const j=start({...defaults(),isPro:true},'pager-1').job
  act(j,{type:'power'})
  const frame=()=>{
    const r=recorder()
    renderer.render(r.ctx,j,1,{type:'power',time:.5},'','',true)
    r.balanced()
    return r.images
  }
  const front=images.get('assets/pager-front.png')
  assert.deepEqual(frame(),[])
  front.complete=true
  assert.deepEqual(frame(),[])
  front.naturalWidth=840
  front.onload()
  assert.equal(repaints,1)
  assert.deepEqual(frame(),['assets/pager-front.png'])
  renderer.ensureDeviceArt('pager')
  assert.equal(images.get(front.src),front)
  renderer.ensureDeviceArt('fan')
  assert.ok(images.has('assets/guard.png'))
  assert.deepEqual(frame(),[])
  front.onload()
  assert.equal(repaints,1)
})
