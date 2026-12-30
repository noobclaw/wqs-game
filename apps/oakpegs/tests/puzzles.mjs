import '../web/engine.js'
import '../web/puzzles.js'
import assert from 'node:assert/strict'
// Separate subset enumerator. No game scoring function used to derive answers.
export function count(h,s,crib=false){
  const cards=h.concat(s),r=c=>c%13+1,suit=c=>Math.floor(c/13)
  let points=+h.some(c=>r(c)===11&&suit(c)===suit(s))
  if(cards.every(c=>suit(c)===suit(s)))points+=5
  else if(!crib&&h.every(c=>suit(c)===suit(h[0])))points+=4
  const runs=[0,0,0,0,0,0]
  for(let i=1;i<32;i++){
    const a=cards.filter((_,j)=>i>>j&1).map(r).sort((x,y)=>x-y)
    if(a.reduce((n,x)=>n+Math.min(x,10),0)===15)points+=2
    if(a.length===2&&a[0]===a[1])points+=2
    if(a.length>=3&&a.every((x,k)=>x===a[0]+k))runs[a.length]+=a.length
  }
  return points+(runs[5]||runs[4]||runs[3])
}
export function solution(p){
  const {hand,stack,starter,type,scores}=p
  const all=[...hand,...stack,starter]
  assert.equal(new Set(all).size,all.length)
  assert.ok(all.every(c=>c>=0&&c<52))
  const answers=[]
  if(type==='keep'){
    const list=[]
    for(const a of hand)for(const b of hand)if(a<b)list.push({drop:[a,b],n:count(hand.filter(x=>x!==a&&x!==b),starter)})
    for(const x of list)if(x.n===Math.max(...list.map(y=>y.n))&&x.n+scores[0]>=121)answers.push(x.drop)
  }else if(type==='count'){
    const n=count(hand,starter)
    if(n+scores[0]>=121)answers.push(n)
  }else{
    for(const c of hand){
      const a=stack.concat(c).map(x=>x%13+1),n=a.reduce((s,x)=>s+Math.min(x,10),0)
      if(n>31)continue
      let score=n===31||n===15?2:0
      for(let i=2;i<=a.length;i++){
        if(a.slice(-i).every(x=>x===a.at(-1)))score+=2*(i-1)
      }
      for(let i=a.length;i>=3;i--){
        const b=a.slice(-i).sort((x,y)=>x-y)
        if(b.every((x,j)=>x===b[0]+j)){score+=i;break}
      }
      if(score+scores[0]>=121)answers.push(c)
    }
  }
  assert.equal(answers.length,1,JSON.stringify(p))
  assert.equal(Puzzles.solve(p,answers[0]),true)
  return answers[0]
}
export function verify(){
  const seen=new Set()
  for(let i=1;i<=60;i++){
    const p=Puzzles.level(i)
    seen.add(p.hand.join())
    solution(p)
    assert.deepEqual(Puzzles.level(i),p)
  }
  assert.equal(seen.size,60)
  for(let i=0;i<365;i++)solution(Puzzles.daily(new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10)))
  console.log('60/60 unique solutions + 365 daily positions')
}
if(process.argv[1]?.endsWith('/puzzles.mjs'))verify()
