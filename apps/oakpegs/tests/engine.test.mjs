import assert from 'node:assert/strict'
import '../web/audio.js'
import {verify,count} from './puzzles.mjs'
import '../web/board.js'
// Verify the actual drawing commands as well as the path used by drag and snap.
for(let lane=0;lane<3;lane++){
  const at=n=>Board.point(n,lane)
  const gap=n=>Math.hypot(...at(n+1).map((v,i)=>v-at(n)[i]))
  assert.equal(new Set(Array.from({length:123},(_,i)=>at(i-1).join())).size,123)
  assert.ok(gap(0)>gap(1))
  for(const [first,last,dir] of [[1,35,1],[41,75,-1],[81,120,1]]){
    for(let n=first;n<last;n++){
      assert.equal(at(n)[1],at(n+1)[1])
      assert.equal(Math.sign(at(n+1)[0]-at(n)[0]),dir)
      if(n%5)assert.equal(gap(n),gap(first))
      else assert.ok(gap(n)>gap(first), 'missing gap at '+n)
    }
  }
  for(const start of [35,75]){
    for(let i=1;i<=5;i++){
      assert.ok(at(start+i)[1]>at(start+i-1)[1])
      assert.ok(Math.abs(gap(start+i)-gap(start))<1e-6)
    }
    assert.equal(at(start)[0],at(start+6)[0])
  }
  assert.deepEqual(at(121),Board.point(121,1))
  assert.ok(gap(120)>gap(119))
}
const lines=[],labels=[],holes=[]
const ctx=new Proxy({
  createLinearGradient:()=>({addColorStop(){}}),
  fillRect(x,y,w,h){if(h>50)lines.push([x,w])},
  fillText(n,x){labels.push([Number(n),x])},
  arc(x,y,r){if(r===6.9)holes.push([x,y])}
},{get:(obj,k)=>obj[k]??(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
Board.face(0)
delete globalThis.document
assert.equal(holes.length,122*3+1)
assert.equal(new Set(holes.map(p=>p.join())).size,holes.length)
assert.deepEqual(labels,[10,20,30,40,50,60,70,80,90,100,110,121].map(n=>[n,Board.point(n,1)[0]]))
assert.equal(lines.length,2)
for(const [i,n] of [60,90].entries()){
  const [x,w]=lines[i]
  for(let lane=0;lane<3;lane++){
    const [a,b]=[n,n+1].map(v=>Board.point(v,lane)[0]).sort((a,b)=>a-b)
    assert.equal(x+w/2,(a+b)/2)
    assert.ok(x>a+7.65&&x+w<b-7.65)
  }
}
console.log('121 holes, five-hole groups, shared finish, rulers and skunk lines passed')
// On a 320px phone both +1 and +2 can be inside the rear peg's hit area.
for(const amount of [1,2]){
  let commits=0,snap=false
  const canvas={getContext:()=>ctx,getBoundingClientRect:()=>({left:0,top:0,width:280,height:99.68})}
  const root={querySelector:()=>canvas,append(){},setPointerCapture(){}}
  globalThis.document={createElement:()=>({style:{},classList:{
    toggle:(name,on)=>{if(name==='snap')snap=on},remove:()=>{snap=false}
  }})}
  Board.render(root,{rear:[10,0],scores:[11,2]},{wood:0},11+amount,()=>commits++)
  delete globalThis.document
  const [x,y]=Board.point(11+amount).map(v=>v*.28),rear=Board.point(10)[0]*.28
  const event=(type,clientX,clientY=y)=>root['on'+type]({type,clientX,clientY,pointerId:1})
  const closer=(x+rear)/2-1
  event('pointerdown',closer);event('pointerup',closer)
  assert.equal(commits,1)
  event('pointerdown',x+31);event('pointerup',x+31)
  assert.equal(commits,2)
  event('pointerdown',rear);event('pointermove',x+31);assert.ok(snap)
  event('pointermove',x+33);assert.ok(!snap)
  event('pointerup',x+33);assert.equal(commits,2)
  event('pointerdown',rear);event('pointercancel',x);assert.equal(commits,2)
  event('pointerdown',x+37);event('pointerup',x+31);assert.equal(commits,3)
}
const {show,peg,shuffle,deal,start,discard,play,reveal,cut,choose,next,publicMove}=Oak
const check=(cards,s,key,n,crib=false)=>assert.equal(show(cards,s,crib).groups.filter(g=>g.key===key).reduce((s,g)=>s+g.points,0),n)
const perfect=[4,17,30,49]
assert.equal(show(perfect,43).points,29)
check(perfect,43,'nobs',1)
check(perfect,43,'fifteen',16)
check(perfect,43,'pair',12)
check([2,3,16,4],12,'run',6)
check([2,3,16,29],4,'run',9)
check([2,15,3,16],4,'run',12)
check([1,3,6,7],14,'flush',4)
check([1,3,6,7],14,'flush',0,true)
check([1,3,6,7],8,'flush',5,true)
assert.throws(()=>show([1,1,2,3],5))
assert.equal(peg([3,5],4).points,5)
assert.equal(peg([0,3,2],1).points,4)
assert.equal(peg([0],13).points,2)
assert.equal(peg([0,13],26).points,6)
assert.equal(peg([0,13,26],39).points,12)
assert.equal(peg([9,10,11],13).points,2)
assert.throws(()=>peg([9,10,11],1))
const base={...start(20,1),turn:0,phase:'play'}
let s=play({...base,stack:[9,10],left:[[7,8],[11]]},7)
assert.deepEqual([s.event.points,s.turn,s.stack.length],[1,1,0])
s=play({...base,stack:[9,10],left:[[7,0],[11]]},7)
assert.equal(s.turn,0)
assert.equal(s.event.pass,true)
assert.equal(play({...base,left:[[7],[]]},7).event.points,1)
assert.equal(play({...base,left:[[0],[]],stack:[9,10,11]},0).event.points,2)
assert.equal(play({...base,left:[[4],[]],scores:[119,119],stack:[9]},4).winner,0)
assert.equal(cut({...base,phase:'cut',starter:10,scores:[119,119]}).winner,1)
const end={...base,phase:'show',index:0,scores:[120,120],hands:[perfect,[0,1,2,3]],crib:[5,6,7,8],starter:43}
for(let i=0;i<3;i++)assert.equal(reveal({...end,index:i}).winner,i?1:0)
assert.deepEqual([60,61,90,91].map(Oak.result),['double','skunk','skunk','normal'])
// Independent enumeration includes the starter's role in nobs and the five-card crib flush.
const six=[10,4,8,20,39,25],unseen=Oak.shuffle(28).filter(c=>!six.includes(c))
const mine=Oak.coach(six,true),theirs=Oak.coach(six,false)
for(const list of [mine,theirs]){
  assert.equal(list.length,15)
  assert.ok(list.every((x,i)=>!i||x.net<=list[i-1].net))
}
for(const drop of [[10,4],[4,25]]){
  let total=0,n=0
  for(const c of unseen)for(const a of unseen)for(const b of unseen){
    if(a>=b||a===c||b===c)continue
    total+=show([...drop,a,b],c,true).points;n++
  }
  assert.equal(n,45540)
  for(const list of [mine,theirs]){
    const x=list.find(o=>o.drop.join()===drop.join())
    assert.ok(Math.abs(x.net-(x.ev+(list===mine?1:-1)*total/n))<1e-9)
  }
}
const bins=Array(52).fill(0)
assert.equal(deal.length,2);assert.equal(shuffle.length,1)
for(let seed=0;seed<10000;seed++){
  const d=shuffle(seed)
  assert.equal(new Set(d).size,52);assert.ok(d.every(c=>Number.isInteger(c)&&c>=0&&c<52))
  bins[d[0]]++
  const ref=deal(seed,seed%2)
  for(let l=0;l<4;l++)assert.deepEqual(deal(seed,seed%2,l),ref)
  const h=d.slice(0,4),c=d[4]
  assert.equal(show(h,c).points,count(h,c));assert.equal(Oak.fast(h,c),count(h,c))
  assert.equal(show(h,c,true).points,count(h,c,true))
}
const chi=bins.reduce((n,b)=>n+(b-10000/52)**2/(10000/52),0)
assert.ok(chi<95);console.log({deals:10000,chi})
verify()
let wins=0,actions=0
for(let i=0;i<200;i++){
  let g=start(i*1009,i%2),guard=0
  while(g.winner===null){
    assert.ok(++guard<1000)
    const drop=g.six.map((h,p)=>choose(h,p?0:3,p===g.dealer,[g.scores[p],g.scores[1-p]]))
    g=cut(discard(g,drop))
    while(g.phase==='play'){
      const c=publicMove(g,g.turn?0:3)
      assert.ok(Oak.legal(g.left[g.turn],g.stack).includes(c))
      g=play(g,c);actions++
    }
    while(g.phase==='show')g=reveal(g)
    if(g.phase==='next')g=next(g)
  }
  wins+=+(g.winner===0)
}
console.log({wins,games:200,actions});assert.ok(wins>=120)
let yielded=false
setTimeout(()=>{yielded=true},0)
const audio=await Hearth.score()
assert.ok(yielded,'synthesis must yield to input')
assert.equal(audio.length,2);assert.notDeepEqual(audio[0].slice(0,500),audio[1].slice(0,500))
for(const a of audio){
  const rms=Math.sqrt(a.reduce((s,v)=>s+v*v,0)/a.length),peak=a.reduce((m,v)=>Math.max(m,Math.abs(v)),0)
  console.log({rms,peak,seconds:a.length/Hearth.rate})
  assert.ok(rms>=.06&&rms<=.08&&peak<=.46)
  assert.equal(a.length,50*Hearth.rate)
  assert.ok(Math.abs(a[0]-a.at(-1))<.02)
}
// Every distinct four-card hand with each possible fifth card.
const histogram=Array(30).fill(0)
for(let a=0;a<49;a++)for(let b=a+1;b<50;b++)for(let c=b+1;c<51;c++)for(let d=c+1;d<52;d++){
  const hand=[a,b,c,d]
  for(let i=0;i<52;i++)if(!hand.includes(i))histogram[Oak.fast(hand,i)]++
}
assert.deepEqual(histogram,[1009008,99792,2813796,505008,2855676,697508,1800268,751324,1137236,361224,388740,51680,317340,19656,90100,9168,58248,11196,2708,0,8068,2496,444,356,3680,0,0,0,76,4])
console.log('Exact EV histogram',histogram.reduce((a,b)=>a+b),'hands')
await import('./lifecycle.mjs')
