import '../web/engine.js'
import assert from 'node:assert/strict'
const E=globalThis.FP
let seed=291217
const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
let diceSeed=290101
const die=()=>1+Math.floor(((diceSeed=Math.imul(1664525,diceSeed)+1013904223>>>0)/4294967296)*6)
let wins=0, turns=0, max=0, times=[],moves=0
for(let g=0;g<1000;g++){
  let b=E.initial(),a=die(),c=die()
  while(a===c)c=die(),a=die()
  const gm=g%2?1:-1
  let s=a>c?1:-1
  for(let t=0;t<2000;t++,s=-s){
    turns++
    const r=t?E.dice(die(),die()):[a,c],orig=b.slice()
    let path
    if(g<200){
      const start=performance.now()
      path=E.ai(b,s,r,s===gm?4:0,random)
      if(s===gm)times.push(performance.now()-start)
    }else{
      const lines=E.lines(b,s,r)
      path=lines[Math.floor(random()*lines.length)]
    }
    assert.deepEqual(b,orig)
    assert(E.lines(b,s,r).some(p=>p.length===path.length&&p.every((m,i)=>E.same(m,path[i]))))
    for(const m of path){
      assert(b[m.from]*s>0&&(!b[E.bar(s)]||m.from===E.bar(s)))
      assert(m.to<0||b[m.to]*s>=-1)
      const before=E.pip(b,s)
      b=E.play(b,s,m)
      assert(E.valid(b)&&E.pip(b,s)<before)
      moves++
    }
    if(E.off(b,s)===15){if(g<200&&s===gm)wins++;break}
    assert(t<1999)
  }
  if(g===199){times.sort((a,b)=>a-b);console.log({wins,games:200,p99:times[Math.floor(times.length*.99)],max:times.at(-1)})}
}
console.log({games:1000,turns,moves})
assert(wins>=170)
assert(times.at(-1)<60,'Grandmaster decision exceeded 60 ms')
