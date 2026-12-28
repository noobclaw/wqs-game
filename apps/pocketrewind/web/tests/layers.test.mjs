import test from 'node:test'
import assert from 'node:assert/strict'
import {contracts,devices} from '../engine/contracts.js'
import {defaults} from '../engine/storage.js'
import {act,start,pending} from '../engine/repairEngine.js'
import {render,turnEnd,paintVignette,preload,ensureDeviceArt,targets,nearestPart,particles,paintGauge} from '../deviceRenderer.js'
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
    setLineDash(segments){numbers(...segments)},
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
  const {readFile}=await import('node:fs/promises')
  let rgba=0
  for(const url of images.keys()){
    const png=await readFile(new URL('../'+url,import.meta.url))
    rgba+=png.readUInt32BE(16)*png.readUInt32BE(20)*4
  }
  console.log('preload',images.size,'PNGs',rgba,'decoded RGBA bytes')
  assert.ok(images.size<=15&&rgba<=12*1024*1024)
  renderer.ensureDeviceArt('pager')
  assert.ok(images.has('assets/pager-bare.png'))
  assert.ok(!images.has('assets/clock-front.png'))
  assert.ok(!images.has('assets/guard.png'))
  const j=start({...defaults(),isPro:true},'pager-1').job
  act(j,{type:'power'})
  const frame=()=>{
    const r=recorder()
    renderer.render(r.ctx,j,1,{type:'power',time:.5},'','',false)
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

test('both flips lift and foreshorten, torque precedes flight, reduced motion settles immediately',t=>{
  globalThis.Image=class {complete=true;naturalWidth=100}
  t.after(()=>{delete globalThis.Image})
  preload();ensureDeviceArt('cassette')
  const j=start({...defaults(),isPro:true},'cassette-1',true).job
  const hit=(type,target)=>assert.deepEqual(act(j,{type,target,tool:'screwdriver'}),{ok:true})
  const frame=(type,time,quiet=false,target=3)=>{
    const r=recorder()
    render(r.ctx,j,time,{type,time:0,target},'','',quiet)
    r.balanced()
    return r
  }
  const lid='assets/cassette-lid.png',front='assets/cassette.png'
  const lifted=(r,name)=>{
    const [[x,y],a,b]=r.bounds.get(name)
    assert.equal(x,195)
    assert.ok(y<249)
    assert.ok(b[0]-a[0]>0&&b[0]-a[0]<230)
  }
  hit('power')
  assert.equal(turnEnd(j,{type:'power'}),1.05)
  lifted(frame('power',.8),'assets/cassette-front.png')
  lifted(frame('power',.88),lid)
  for(const r of [frame('power',.01,true),frame('power',1.06)])
    assert.deepEqual(r.bounds.get(lid)[0],[195,282])
  const mount=targets(j).at(-1).slice(2)
  hit('screw',3)
  const torque=frame('screw',.08)
  assert.ok(torque.images.includes('assets/screwdriver.png'))
  assert.deepEqual(torque.bounds.get('assets/screw.png')[0],mount)
  const flight=frame('screw',.3)
  assert.ok(!flight.images.includes('assets/screwdriver.png'))
  assert.ok(flight.bounds.get('assets/screw.png')[0][1]<mount[1])
  for(let i=0;i<3;i++)hit('screw',i)
  hit('cover');hit('cover')
  for(let i=0;i<4;i++)hit('screw',i)
  assert.equal(turnEnd(j,{type:'screw'}),.85)
  lifted(frame('screw',.6),lid)
  lifted(frame('screw',.68),front)
  for(const r of [frame('screw',.01,true),frame('screw',.86)])
    assert.deepEqual(r.bounds.get(front)[0],[195,226])
})

test('the ten neighbors and epilogue have distinct, repeatable HiDPI scenes',()=>{
  function paint(id,reply){
    const r=recorder(),canvas={getContext:()=>r.ctx},colors=new Set()
    const shapes=[]
    r.ctx.ellipse=(...args)=>shapes.push(args)
    const fill=r.ctx.fill
    r.ctx.fill=()=>{colors.add(r.ctx.fillStyle);fill()}
    paintVignette(canvas,id,reply)
    r.balanced()
    assert.deepEqual([canvas.width,canvas.height],[640,208])
    assert.deepEqual(r.images,[])
    assert.ok(colors.size>=5,id)
    return JSON.stringify([r.arcs,shapes])
  }
  const illustrations=new Set()
  for(const id of [...Object.keys(devices),'epilogue']){
    paint(id,false)
    const reply=paint(id,true)
    assert.equal(paint(id,true),reply)
    illustrations.add(reply)
  }
  assert.equal(illustrations.size,11)
})
