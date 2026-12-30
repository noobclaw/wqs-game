import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import '../web/engine.js'
import '../web/audio.js'
const E=FP
const position=o=>Object.assign(Array(26).fill(0),o)
const b=E.initial()
assert.equal(E.pip(b,1),167);assert.equal(E.pip(b,-1),167)
assert.equal(E.off(b,1),0);assert(E.valid(b));assert(!E.valid([...b,2]))
assert.throws(()=>E.lines(b,1,[0,7]))
assert(E.lines(b,1,E.dice(1,1)).every(p=>p.length===4))
assert.deepEqual(E.choices(position({25:1,22:-2}),1,[1,2]).map(m=>m.die),[2])
assert.deepEqual(E.choices(position({25:1,23:-2,24:-2}),1,[1,2]),[])
assert.deepEqual(E.choices(position({25:1,8:2,24:-2}),1,[1,2]).map(m=>m.from),[25])
assert.deepEqual(E.choices(position({25:1,22:-2,8:1,7:-2}),1,[1,2]).map(m=>m.die),[1])
assert.deepEqual(E.choices(position({1:1,2:1}),1,[3]).map(m=>m.from),[2])
assert.deepEqual(E.choices(position({4:1,7:1}),1,[5]).map(m=>m.from),[7])
assert.deepEqual(E.lines(position({2:1}),1,[2,3]).map(p=>p[0].die),[3])
assert.equal(E.result(position({20:-14}),1),1)
assert.equal(E.result(position({20:-15}),1),2)
assert.equal(E.result(position({6:-1,20:-14}),1),3)
assert.equal(E.result(position({0:-1,20:-14}),1),3)
assert.equal(E.result(position({19:15}),-1),3)
let m=E.match(7)
for(let s=1; m.cube<64;s=-s){m=E.take(m,s);assert(!E.canDouble(m,s))}
assert.throws(()=>E.take(m,1));assert.equal(E.award(m,1,3).score[0],192)
m=E.nextGame(E.award(E.match(3),1,2));assert(m.crawford&&!E.canDouble(m,1))
m=E.nextGame(E.award(m,-1,1));assert(!m.crawford&&E.canDouble(m,1))
assert(E.award(m,1,1).over)
const counts=Array(36).fill(0)
for(let j=0;j<40;j++){
  const p=Fair.make('audit'+j),log=[]
  const hash=createHash('sha256').update(p.seed+'|'+p.pairs.flat().join('')).digest('hex')
  assert.equal(p.hash,hash)
  for(let i=0;i<250;i++){
    const [x,y]=Fair.draw(p,i)
    counts[(x-1)*6+y-1]++
    log.push([x,y])
  }
  assert(Fair.verify(p,log));log[0][0]=7;assert(!Fair.verify(p,log))
  p.pairs[255][0]=0;assert(!Fair.verify(p,[]))
}
const chi=counts.reduce((a,n)=>a+(n-1e4/36)**2/(1e4/36),0)
assert(chi<70&&chi>5);console.log('10k pairs χ²',chi)
assert.equal(E.risk(position({1:-1,2:1}),1)[2],11)
assert.equal(E.risk(position({1:-1,8:1}),1)[8],6)
for(const board of [position({25:2,0:-1,3:1,9:1,12:-1,18:1}),position({2:1,3:1,1:-3,6:2}),position({4:1,8:-2,11:-1,15:1})]){
  for(const s of [1,-1]){
    const ref={}
    board.forEach((n,i)=>{if(n===s&&i>0&&i<25)ref[i]=0})
    for(let a=1;a<=6;a++)for(let d=1;d<=6;d++){
      const set=new Set(E.lines(board,-s,E.dice(a,d)).flat().filter(m=>m.hit).map(m=>m.to))
      for(const k of set)ref[k]++
    }
    assert.deepEqual(E.risk(board,s),ref)
  }
}
await import('./revisions.mjs')
await import('./puzzles.mjs')
const [left,right]=await Sound.compose(()=>{})
assert.equal(left.length,50*22050);assert.notDeepEqual(left.slice(0,500),right.slice(0,500))
for(const samples of [left,right]){
  let power=0,peak=0
  for(const x of samples){power+=x*x;peak=Math.max(peak,Math.abs(x))}
  const rms=Math.sqrt(power/samples.length)
  console.log({rms,peak});assert(rms>=.06&&rms<=.08&&peak<=.46)
  assert(Math.abs(samples[0]-samples.at(-1))<.02)
}
await import('./league.mjs')
await import('./recovery.mjs')
await import('./oracle.mjs')
