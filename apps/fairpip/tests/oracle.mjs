// Independent rules oracle. Use copies and enumerate remaining dice, including blocked turns.
import '../web/engine.js'
import assert from 'node:assert/strict'
function oracle(b,s,remaining){
  const paths=[]
  for(const d of new Set(remaining)){
    const rest=remaining.slice()
    rest.splice(rest.indexOf(d),1)
    const fromBar=s===1?25:0
    for(let i=0;i<=25;i++){
      if(b[i]*s<=0||b[fromBar]&&i!==fromBar)continue
      let t=i-s*d
      if(t<=0||t>=25){
        if(b.some((n,k)=>n*s>0&&(s===1?k>6:k<19)))continue
        if(t!==0&&t!==25&&b.some((n,k)=>n*s>0&&(k-i)*s>0))continue
        t=-1
      }else if(b[t]*s<=-2)continue
      const next=b.slice()
      next[i]-=s
      const hit=t!==-1&&b[t]===-s
      if(hit){next[25-fromBar]-=s;next[t]=0}
      if(t!==-1)next[t]+=s
      for(const tail of oracle(next,s,rest))paths.push([{from:i,to:t,die:d,hit},...tail])
    }
  }
  if(!paths.length)return [[]]
  let best=0
  for(const path of paths)best=Math.max(best,path.length)
  let kept=paths.filter(p=>p.length===best)
  if(best===1&&kept.some(p=>p[0].die===Math.max(...remaining)))kept=kept.filter(p=>p[0].die===Math.max(...remaining))
  return kept
}
const fmt=lines=>lines.map(p=>JSON.stringify(p)).sort()
let b=FP.initial(),cases=0
for(let i=0;i<24;i++){
  const s=i%2?-1:1,ref={}
  for(let k=1;k<=24;k++)if(b[k]===-s)ref[k]=0
  for(let a=1;a<=6;a++)for(let c=1;c<=6;c++){
    const roll=a===c?[a,a,a,a]:[a,c]
    const paths=oracle(b,s,roll)
    assert.deepEqual(fmt(FP.lines(b,s,roll)),fmt(paths))
    const targets=new Set(paths.flat().filter(m=>m.hit).map(m=>m.to))
    for(const to of targets)ref[to]++
    cases++
  }
  assert.deepEqual(FP.risk(b,-s),ref)
  const lines=oracle(b,s,[i%6+1,(i+3)%6+1])
  for(const m of lines[(i*43+7)%lines.length])b=FP.play(b,s,m)
}
console.log(cases,'independent ordered move trees and hit unions verified')
