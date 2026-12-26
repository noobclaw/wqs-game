import test from 'node:test'
import assert from 'node:assert/strict'
import {contracts,devices} from '../engine/contracts.js'
import {defaults} from '../engine/storage.js'
import {act,start,pending} from '../engine/repairEngine.js'
import {render,preload,targets} from '../deviceRenderer.js'
import {certificate} from '../engine/shareCard.js'
import {messages} from '../engine/i18n.js'

// A drawing-command recorder tests which layers are actually requested.
// Pixel checks and hit testing are separate Chromium gates.
function recorder(){
  const images=[],labels=[]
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
      this.arcCenter=point(x,y)
    },
    stroke(){if(this.strokeStyle==='#ff6946')highlights.push(this.arcCenter)},
    createLinearGradient:gradient,createRadialGradient:gradient
  }
  function numbers(...v){for(const n of v)assert.equal(Number.isFinite(n),true)}
  function gradient(...args){numbers(...args);return {addColorStop(){}}}
  for(const key of ['clearRect','moveTo','lineTo','ellipse','arcTo',
    'fill','fillRect','strokeRect'])ctx[key]=numbers
  return {ctx,images,labels,bounds,highlights,balanced:()=>assert.equal(stack.length,0)}
}
test('service layers, dish contents, tools and all six certificate animations',async()=>{
  globalThis.Image=class {decode(){return Promise.resolve()}}
  try{await preload()}finally{delete globalThis.Image}
  const p={...defaults(),isPro:true,name:'Ink'}
  for(const c of contracts){
    const j=start(p,c.id).job
    const frame=(fx={time:0},t=2)=>{
      const r=recorder()
      render(r.ctx,j,t,fx,'inspect','',false)
      r.balanced()
      if(j.coverRemoved){
        const board='assets/'+(c.device==='cassette'?'open':c.device+'-inside')+'.png'
        const [center,topLeft,bottomRight]=r.bounds.get(board)
        assert.deepEqual(center,[195,282],c.device+' interior center')
        assert.deepEqual(topLeft,[195-400*.44,282-370*.44])
        assert.deepEqual(bottomRight,[195+400*.44,282+370*.44])
        const parts=targets(j).filter(([kind])=>kind==='part')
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
    hit('cover')
    assert.ok(frame().includes('assets/'+(c.device==='cassette'?'open':c.device+'-inside')+'.png'))
    for(const f of c.faults)for(const tool of f.tools){
      assert.ok(hit('part',f.id,tool).includes('assets/'+tool+'.png'))
      frame()
    }
    hit('cover')
    for(let n=0;n<4;n++)hit('screw',n,'screwdriver')
    hit('power')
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
