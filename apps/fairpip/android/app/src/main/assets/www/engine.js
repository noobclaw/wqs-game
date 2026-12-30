// Point 25 is the ivory bar, 0 the slate bar. Off is implicit and never on the board.
globalThis.FP = (() => {
  const bar = s => s===1 ? 25 : 0
  const point = (i,s) => s===1 ? i : 25-i
  const initial = () => {
    const b=Array(26).fill(0)
    for(const [i,n] of [[24,2],[13,5],[8,3],[6,5]]) { b[i]=n; b[25-i]=-n }
    return b
  }
  function off(b,s) {
    let n=15
    for(let i=0;i<26;i++) if(b[i]*s>0) n-=b[i]*s
    return n
  }
  function valid(b) {
    return Array.isArray(b)&&b.length===26&&Array.from(b).every(Number.isInteger)&&b[0]<=0&&b[25]>=0&&off(b,1)>=0&&off(b,-1)>=0
  }
  function pip(b,s) {
    let p=0
    for(let i=1;i<=25;i++) p+=Math.max(0,b[point(i,s)]*s)*i
    return p
  }
  function far(b,s) {
    for(let i=25;i;i--) if(b[point(i,s)]*s>0) return i
    return 0
  }
  function prime(b,s) {
    let run=0,best=0
    for(let i=1;i<=24;i++){run=b[i]*s>=2?run+1:0;best=Math.max(run,best)}
    return best
  }
  function result(b,s) {
    return off(b,-s)>0?1:far(b,-s)>=19?3:2
  }
  const dice = (a,b) => a===b?[a,a,a,a]:[a,b]
  const same = (a,b) => a.from===b.from&&a.to===b.to&&a.die===b.die
  function play(b,s,m) {
    const next=b.slice()
    next[m.from]-=s
    if(m.to!==-1){
      if(next[m.to]===-s){next[m.to]=0;next[bar(-s)]-=s}
      next[m.to]+=s
    }
    return next
  }
  // Visit leaves in both dice orders. Keep only maximal paths; one-step ties favor the high die.
  // The scratch board never escapes the visitor. Mask bits are the hit points on this path.
  function visit(board,s,roll,reset,accept,beam=0) {
    if(!roll.length||roll.some(d=>!Number.isInteger(d)||d<1||d>6)) throw Error('Invalid roll')
    const b=board.slice(), stack=[],end=roll.length,opp=bar(-s)
    let best=-1
    function walk(depth,reverse,mask) {
      const d=roll[reverse?end-1-depth:depth]
      const top=far(b,s)
      let count=0
      if(depth<end && top) {
        const min=top===25?25:1
        // Only the bounded 2-ply reply uses ordering. Exhaustive rules and risk stay unchanged.
        const tactical=beam>0&&end===4
        search: for(let priority=tactical?2:0;priority>=0;priority--){
          for(let j=top;j>=min;j--){
            const f=point(j,s)
            if(b[f]*s<=0) continue
            const t=j>d?f-s*d:-1
            if(t<0?(top>6||(j<d&&j!==top)):b[t]*s<=-2) continue
            const hit=t>=0&&b[t]===-s
            if(tactical){
              const makesHome=t>=0&&j-d<=6&&b[t]===s
              if((hit?2:makesHome?1:0)!==priority)continue
            }
            b[f]-=s
            if(hit){b[opp]-=s;b[t]=0}
            if(t>=0)b[t]+=s
            stack[depth]={from:f,to:t,die:d,hit}
            walk(depth+1,reverse,hit?mask|(1<<t):mask)
            if(t>=0)b[t]-=s
            if(hit){b[opp]+=s;b[t]=-s}
            b[f]+=s
            count++
            if(beam&&count>=beam&&best>=end*10) break search
          }
        }
      }
      if(count===0){
        const rank=10*depth+(depth===1?stack[0].die:0)
        if(rank<best)return
        if(rank>best){reset();best=rank}
        accept(b,stack,depth,mask)
      }
    }
    walk(0,false,0)
    if(end===2&&roll[0]!==roll[1])walk(0,true,0)
  }
  function lines(b,s,roll) {
    let out=[]
    visit(b,s,roll,()=>out=[],(board,path,n)=>{if(n||!out.length)out.push(path.slice(0,n))})
    return out
  }
  function choices(b,s,roll) {
    if(!roll.length)return []
    const out=[]
    for(const [m] of lines(b,s,roll))if(m&&!out.some(x=>same(m,x)))out.push(m)
    return out
  }
  const rolls=[]
  for(let a=1;a<=6;a++)for(let b=a;b<=6;b++)rolls.push([dice(a,b),a===b?1:2])
  function risk(b,s) {
    const counts={}
    let exposed=false
    for(let i=1;i<=24;i++)if(b[i]===s){counts[i]=0;exposed=true}
    if(!exposed||far(b,1)+far(b,-1)<=25||off(b,s)===15)return counts
    for(const [r,w] of rolls) {
      let mask=0
      visit(b,-s,r,()=>mask=0,(_,p,n,h)=>mask|=h)
      while(mask){
        const k=31-Math.clz32(mask&-mask)
        counts[k]+=w
        mask&=mask-1
      }
    }
    return counts
  }
  function features(b,s,contact) {
    let v=0,run=0,longest=0,home=0,men=0
    for(let i=1;i<=25;i++){
      const n=b[point(i,s)]*s
      if(n<2)run=0
      if(n<=0)continue
      men+=n
      v-=i*n
      if(!contact){
        if(i<=6)v-=Math.max(0,n-2)*.64
        continue
      }
      if(i===25){v-=n*14;continue}
      if(n>=2){
        longest=Math.max(longest,++run)
        v+=i<=6?4+i*.6:i<=12?4:1.8
        if(i<=6)home++
        if(i>=19)v+=i<=21?7:3
        v-=Math.max(n-3,0)*1.25
      }else v-=i<=10?3:1.8
      if(i>18)v-=n*1.8
    }
    if(!men)return 1000
    return v+longest*longest*1.34+home*home*.45+(15-men)*(contact?2:1.3)
  }
  function evaluate(b,s,precise=false) {
    const contact=far(b,1)+far(b,-1)>25
    let value=features(b,s,contact)-features(b,-s,contact)
    if(contact&&precise){
      let gates=0
      for(let i=1;i<=6;i++)if(b[point(i,-s)]*s<=-2)gates++
      for(const [i,k] of Object.entries(risk(b,s))) value-=k/36*(25-point(+i,s)+3*gates)
    }
    return value
  }
  function reply(b,s) {
    let sum=0
    for(const [r,w] of rolls){
      let best=-Infinity
      visit(b,-s,r,()=>best=-Infinity,board=>{best=Math.max(best,evaluate(board,-s))},r.length===4?2:5)
      sum-=w*best
    }
    return sum/36
  }
  function rank(b,s,roll,level=2) {
    const unique=new Map()
    visit(b,s,roll,()=>unique.clear(),(board,path,n)=>{
      const key=board.join(',')
      if(!unique.has(key))unique.set(key,{b:board.slice(),path:path.slice(0,n),score:evaluate(board,s)})
    })
    const rows=[...unique.values()],sort=()=>rows.sort((x,y)=>y.score-x.score)
    sort()
    if(level>=2){
      rows.length=Math.min(rows.length,[0,0,5,6,9][level])
      for(const row of rows)row.score=evaluate(row.b,s,true)
      sort()
      if(level>=3&&rows.length>1){
        rows.length=Math.min(rows.length,level===3?2:4)
        for(const row of rows)if(off(row.b,s)<15)row.score=.42*row.score+.58*reply(row.b,s)
        sort()
      }
    }
    return rows
  }
  function ai(b,s,roll,level,random=Math.random) {
    const rows=rank(b,s,roll,level)
    return rows[level===0?Math.floor(random()*rows.length):0].path
  }
  function match(target=1) {return {target,score:[0,0],cube:1,owner:0,crawford:false,used:false}}
  function canDouble(m,s) {
    return !m.crawford&&m.cube<64&&(!m.owner||m.owner===s)&&Math.max(...m.score)<m.target&&m.target>1
  }
  function take(m,s) {
    if(!canDouble(m,s))throw Error('Cube unavailable')
    return {...m,cube:m.cube*2,owner:-s}
  }
  function award(m,winner,mult) {
    const score=m.score.slice()
    score[winner===1?0:1]+=m.cube*mult
    return {...m,score,over:Math.max(...score)>=m.target}
  }
  function nextGame(m) {
    if(m.over)throw Error('Match over')
    const crawford=!m.used&&Math.max(...m.score)===m.target-1
    return {...m,cube:1,owner:0,crawford,used:m.used||crawford}
  }
  return {bar,point,initial,off,valid,pip,far,prime,result,dice,same,play,lines,choices,risk,evaluate,rank,ai,match,canDouble,take,award,nextGame}
})()

// The custom WK scheme may lack SubtleCrypto. Use the same SHA-256 bytes there.
globalThis.Fair = (() => {
  const hex = a => Array.from(a,x=>x.toString(16).padStart(2,'0')).join('')
  const rotr=(x,n)=>(x>>>n)|(x<<(32-n))
  const K=[
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]
  function sha(text) {
    const input=new TextEncoder().encode(text), size=Math.ceil((input.length+9)/64)*64
    const data=new Uint8Array(size),view=new DataView(data.buffer),w=new Int32Array(64)
    data.set(input);data[input.length]=128;view.setUint32(size-4,input.length*8)
    const h=new Int32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19])
    for(let i=0;i<size;i+=64){
      let [a,b,c,d,e,f,g,z]=h
      for(let t=0;t<64;t++){
        const u=w[t-15],v=w[t-2]
        w[t]=t<16?view.getUint32(i+4*t):w[t-16]+(rotr(u,7)^rotr(u,18)^u>>>3)+w[t-7]+(rotr(v,17)^rotr(v,19)^v>>>10)
        const x=z+(rotr(e,6)^rotr(e,11)^rotr(e,25))+((e&f)^(~e&g))+K[t]+w[t]
        const y=(rotr(a,2)^rotr(a,13)^rotr(a,22))+((a&b)^(b&c)^(a&c))
        z=g;g=f;f=e;e=d+x|0;d=c;c=b;b=a;a=x+y|0
      }
      const result=[a,b,c,d,e,f,g,z]
      for(let j=0;j<8;j++)h[j]+=result[j]
    }
    return Array.from(h,x=>(x>>>0).toString(16).padStart(8,'0')).join('')
  }
  function make(seed=hex(crypto.getRandomValues(new Uint8Array(32)))) {
    const values=[]
    for(let i=0;values.length<512;i++){
      const bytes=sha('FairPip/1/'+seed+'/'+i).match(/../g)
      for(const byte of bytes){
        const x=parseInt(byte,16)
        if(x<252)values.push(x%6+1)
      }
    }
    const pairs=Array.from({length:256},(_,i)=>values.slice(2*i,2*i+2))
    return {seed,pairs,hash:sha(seed+'|'+pairs.flat().join(''))}
  }
  function verify(pack,history) {
    const fresh=make(pack.seed)
    return fresh.hash===pack.hash&&JSON.stringify(fresh.pairs)===JSON.stringify(pack.pairs)&&
      history.every((r,i)=>i<256&&r.length===2&&r[0]===fresh.pairs[i][0]&&r[1]===fresh.pairs[i][1])
  }
  const draw=(pack,index)=>pack.pairs[index].slice()
  return {make,verify,sha,draw}
})()
