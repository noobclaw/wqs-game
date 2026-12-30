import '../web/engine.js'
import '../web/puzzles.js'
import assert from 'node:assert/strict'
const seen=new Set()
for(let i=1;i<=425;i++){
  const p=i<=60?Puzzles.get(i):Puzzles.daily(new Date(Date.UTC(2027,0,i-60)).toISOString().slice(0,10))
  assert(FP.valid(p.b))
  const final=new Set(),all=new Set()
  function solve(b,dice){
    if(!dice.length){
      all.add(b.join())
      if(Puzzles.won(p,b))final.add(b.join())
      return
    }
    for(const die of dice){
      for(let j=1;j<=24;j++){
        if(b[j]<=0)continue
        const t=j-die
        if(t>0?b[t]<-1:b.slice(7).some(x=>x>0)||(t<0&&b.slice(j+1).some(x=>x>0)))continue
        const n=b.slice();n[j]--
        if(t>0){if(n[t]===-1){n[t]=0;n[0]--}n[t]++}
        solve(n,dice.filter(x=>x!==die))
      }
    }
  }
  solve(p.b,p.roll)
  assert.equal(final.size,1,JSON.stringify(p))
  assert(all.size>1,JSON.stringify(p))
  assert(FP.lines(p.b,1,p.roll).some(path=>final.has(path.reduce((b,m)=>FP.play(b,1,m),p.b).join())))
  if(i<=60)seen.add(p.b.join()+'|'+p.roll)
}
assert.equal(seen.size,60)
console.log('60 unique contracts + 365 daily dates verified')
