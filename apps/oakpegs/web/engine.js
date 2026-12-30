// 0..51, clubs diamonds hearts spades. No clock, DOM or ambient randomness.
globalThis.Oak = (() => {
  const deck = Array.from({length:52}, (_,i)=>i)
  const rank = c => c%13+1, suit = c => Math.floor(c/13), value = c => Math.min(10,rank(c))
  const sum = cards => cards.reduce((n,c)=>n+value(c),0)
  const sorted = cards => [...cards].sort((a,b)=>rank(a)-rank(b)||a-b)
  function check(cards,n){
    if(cards.length!==n || new Set(cards).size!==n || cards.some(c=>!deck.includes(c))) throw Error('cards')
  }
  function random(seed){
    return ()=>{
      seed=(seed+0x6D2B79F5)|0
      let t=Math.imul(seed^seed>>>15,1|seed)
      t^=t+Math.imul(t^t>>>7,61|t)
      return ((t^t>>>14)>>>0)/4294967296
    }
  }
  function shuffle(seed){
    const d=deck.slice(), next=random(seed)
    for(let i=51;i;i--){
      const j=Math.floor(next()*(i+1))
      ;[d[i],d[j]]=[d[j],d[i]]
    }
    return d
  }
  function deal(seed,dealer){
    const d=shuffle(seed), hands=[[],[]]
    for(let i=0;i<12;i++) hands[(i+1+dealer)%2].push(d[i])
    return {six:hands.map(sorted),starter:d[12]}
  }
  // All scoring groups keep card identities, including duplicate runs.
  function show(hand,starter,crib=false){
    const cards=hand.concat(starter)
    check(cards,5)
    const groups=[], add=(key,points,cards)=>groups.push({key,points,cards})
    let longest=2,runs=[]
    for(let m=3;m<32;m++){
      let total=0,bits=0,min=14,max=0,n=0
      for(let i=0;i<5;i++)if(m>>i&1){
        const r=rank(cards[i])
        total+=Math.min(r,10); bits|=1<<r; n++
        min=Math.min(r,min);max=Math.max(r,max)
      }
      const subset=()=>cards.filter((_,i)=>m>>i&1)
      if(total===15)add('fifteen',2,subset())
      if(n===2 && min===max)add('pair',2,subset())
      if(n>=3 && n>=longest && max-min+1===n && bits===((1<<n)-1)<<min){
        if(n>longest)runs=[]
        longest=n;runs.push(subset())
      }
    }
    for(const run of runs)add('run',longest,run)
    if(hand.every(c=>suit(c)===suit(hand[0]))){
      if(suit(hand[0])===suit(starter))add('flush',5,cards)
      else if(!crib)add('flush',4,hand)
    }
    for(const c of hand)if(rank(c)===11&&suit(c)===suit(starter))add('nobs',1,[c,starter])
    return {groups,points:groups.reduce((a,b)=>a+b.points,0)}
  }
  const heels=c=>rank(c)===11?2:0
  function peg(stack,card){
    const seq=stack.concat(card), count=sum(seq)
    check(seq,seq.length)
    if(count>31)throw RangeError('31')
    const groups=[],add=(key,points,cards)=>groups.push({key,points,cards})
    if(count===15||count===31)add(count===15?'fifteen':'thirty',2,seq)
    let k=1
    while(k<seq.length && rank(seq[seq.length-1-k])===rank(card))k++
    if(k>1)add('pair',k*(k-1),seq.slice(-k))
    let lo=14,hi=0,seen=0,run=0
    for(let i=seq.length-1;i>=0;i--){
      const r=rank(seq[i])
      if(seen>>r&1)break
      seen|=1<<r;lo=Math.min(lo,r);hi=Math.max(hi,r)
      if(hi-lo===seq.length-i-1)run=hi-lo+1
    }
    if(run>=3)add('run',run,seq.slice(-run))
    return {groups,count,points:groups.reduce((n,g)=>n+g.points,0)}
  }
  const result=points=>points<=60?'double':points<=90?'skunk':'normal'
  function start(seed,dealer,scores=[0,0],rear=[-1,-1]){
    return {seed,dealer,scores,rear,...deal(seed,dealer),phase:'discard',winner:null,stack:[],played:[],event:null}
  }
  function award(s,p,e){
    const scores=s.scores.slice(),rear=s.rear.slice()
    if(e.points){rear[p]=scores[p];scores[p]=Math.min(121,scores[p]+e.points)}
    const won=scores[p]===121
    return {...s,scores,rear,event:{...e,p},winner:won?p:null,phase:won?'end':s.phase}
  }
  function discard(s,pairs){
    if(s.phase!=='discard'||pairs.length!==2)throw Error('phase')
    const hands=s.six.map((h,i)=>{
      check(pairs[i],2)
      if(!pairs[i].every(c=>h.includes(c)))throw Error('discard')
      return h.filter(c=>!pairs[i].includes(c))
    })
    return {...s,hands,crib:pairs.flat(),left:hands,phase:'cut',event:null,turn:1-s.dealer}
  }
  function cut(s){
    if(s.phase!=='cut')throw Error('phase')
    const points=heels(s.starter)
    return award({...s,phase:'play'},s.dealer,{points,groups:points?[{key:'heels',points,cards:[s.starter]}]:[]})
  }
  const legal=(hand,stack)=>hand.filter(c=>sum(stack)+value(c)<=31)
  // Forced passes are resolved here. At 31 there is never an extra last card.
  function play(s,card){
    const p=s.turn,q=1-p
    if(s.phase!=='play'||!s.left[p].includes(card))throw Error('play')
    const e=peg(s.stack,card), stack=s.stack.concat(card)
    const left=s.left.map((h,i)=>p===i?h.filter(c=>c!==card):h)
    const other=legal(left[q],stack).length,more=legal(left[p],stack).length
    const reset=!other&&!more,done=!left[0].length&&!left[1].length
    if(reset&&e.count!==31&&s.scores[p]+e.points<121){
      e.groups.push({key:done?'last':'go',points:1,cards:[card]});e.points++
    }
    const turn=reset?(left[q].length?q:p):other?q:p
    return award({...s,left,turn,stack:reset?[]:stack,played:s.played.concat(card),
      phase:done?'show':'play',index:0},p,{...e,stack,reset,pass:!reset&&!other})
  }
  function reveal(s){
    if(s.phase!=='show')throw Error('phase')
    const p=s.index===0?1-s.dealer:s.dealer,crib=s.index===2,hand=crib?s.crib:s.hands[p]
    return award({...s,index:s.index+1,phase:crib?'next':'show'},p,{...show(hand,s.starter,crib),hand,crib})
  }
  function next(s){
    if(s.phase!=='next')throw Error('phase')
    return start((s.seed+1)>>>0,1-s.dealer,s.scores,s.rear)
  }
  // EV path uses rank multiplicities and a subset-sum table to avoid allocating groups.
  function fast(hand,c,ranksOnly=false){
    const freq=new Uint8Array(14), ways=new Uint8Array(16)
    ways[0]=1
    let score=0,flush=ranksOnly?0:4
    for(let i=0;i<5;i++){
      const card=i===4?c:hand[i],r=rank(card)
      if(i<4&&!ranksOnly){
        if(suit(card)!==suit(hand[0]))flush=0
        if(r===11&&suit(card)===suit(c))score++
      }
      score+=2*freq[r]++
      for(let j=15,v=value(card);j>=v;j--)ways[j]+=ways[j-v]
    }
    let run=0,m=1
    for(let r=1;r<=14;r++){
      if(freq[r]){run++;m*=freq[r]}
      else {if(run>=3)score+=m*run;run=0;m=1}
    }
    return score+2*ways[15]+(flush&&suit(c)===suit(hand[0])?5:flush)
  }
  function options(six){
    check(six,6)
    const list=[]
    for(let i=0;i<5;i++)for(let j=i+1;j<6;j++)
      list.push({drop:[six[i],six[j]],hand:six.filter((_,k)=>k!==i&&k!==j)})
    return list
  }
  // Approximate incremental crib utility of the two known cards, separate from exact hand EV.
  function cribValue([a,b]){
    const gap=Math.abs(rank(a)-rank(b))
    return (gap===0?2:gap===1?.85:gap===2?.42:0)+(value(a)+value(b)===15?1.8:0)
      +[a,b].reduce((n,c)=>n+(rank(c)===5?1.8:rank(c)===11?.25:0),0)+(suit(a)===suit(b)?.12:0)
  }
  function choices(six,level,mine,scores=[0,0]){
    const unknown=deck.filter(c=>!six.includes(c))
    return options(six).map(o=>{
      const {hand,drop}=o
      let ev=0,win=0
      if(level===0){
        // Keep connected and paired ranks.
        for(const a of hand)for(const b of hand)if(a!==b&&Math.abs(rank(a)-rank(b))<=1)ev++
      }else{
        const n=level===1?12:46
        for(let i=0;i<n;i++){
          const points=fast(hand,unknown[Math.floor(i*46/n)])
          ev+=points/n
          if(scores[0]+points>=121)win+=1/n
        }
      }
      const crib=(mine?1:-1)*cribValue(drop)
      let utility=ev+(level>=2?crib*(level===2?.6:.94):0)
      if(level===3){
        if(scores[0]>=105)utility=ev+win*(mine?3:9)+crib*.2
        if(scores[1]>=110&&scores[0]<91)utility=ev+crib*.15
      }
      return {...o,ev,crib,utility}
    }).sort((a,b)=>b.utility-a.utility)
  }
  // Coach only. With no knowledge of opposing discards, all triples from the
  // 46 unseen cards are equally likely. Each has three possible starters.
  const rankScores=new Map()
  function coach(six,mine){
    const pool=deck.filter(c=>!six.includes(c)),suits=[0,0,0,0]
    for(const c of pool)suits[suit(c)]++
    const triples=46*45*44/6
    // A known jack only needs a matching starter. An unseen jack also has
    // to be one of the two opposing discards after the starter is chosen.
    const nobs=pool.filter(c=>rank(c)===11).reduce((v,c)=>v+(suits[suit(c)]-1)*2/(46*45),0)
    const code=deck.map(c=>5**(rank(c)-1))
    return choices(six,2,mine).map(({drop,ev})=>{
      const [a,b]=drop,m=suits[suit(a)]
      let crib=nobs+drop.filter(c=>rank(c)===11).length*m/46
      if(suit(a)===suit(b))crib+=5*m*(m-1)*(m-2)/6/triples
      let total=0
      for(let i=0;i<44;i++)for(let j=i+1;j<45;j++){
        const key=code[a]+code[b]+code[pool[i]]+code[pool[j]]
        for(let k=j+1;k<46;k++){
          const id=key+code[pool[k]]
          if(!rankScores.has(id))rankScores.set(id,fast([a,b,pool[i],pool[j]],pool[k],true))
          total+=rankScores.get(id)
        }
      }
      crib+=total/triples
      return {drop,ev,crib,net:ev+(mine?crib:-crib)}
    }).sort((a,b)=>b.net-a.net)
  }
  const choose=(six,level,mine,scores)=>choices(six,level,mine,scores)[0].drop
  function move(hand,stack,level,{seen=[],scores=[0,0],remaining=1}={}){
    const moves=legal(hand,stack)
    if(!moves.length)return null
    let best=-Infinity,pick=moves[0]
    const unseen=deck.filter(c=>!hand.includes(c)&&!stack.includes(c)&&!seen.includes(c))
    for(const c of moves){
      const e=peg(stack,c)
      if(e.points+scores[0]>=121)return c
      let v=e.points
      if(level&&remaining&&e.count<31){
        if(e.count===5||e.count===21)v-=.9
        if(e.count+value(c)<=31)v-=.13
        if(level>=2){
          const line=stack.concat(c), mine=hand.filter(a=>a!==c)
          for(const r of legal(unseen,line)){
            const reply=peg(line,r)
            let risk=reply.points
            if(level===3){
              if(scores[1]+risk>=121)risk+=30
              else if(reply.count<31){
                const after=line.concat(r)
                const trap=Math.max(0,...legal(mine,after).map(a=>peg(after,a).points))
                risk-=trap*(scores[0]+trap+e.points>=121?3:.54)
              }
            }
            v-=risk*Math.min(remaining,2)/unseen.length
          }
        }
      }
      if(v>best){best=v;pick=c}
    }
    return pick
  }
  function publicMove(s,level){
    const p=s.turn
    return move(s.left[p],s.stack,level,{seen:[...s.six[p],s.starter,...s.played],
      scores:[s.scores[p],s.scores[1-p]],remaining:s.left[1-p].length})
  }
  return {rank,suit,value,sum,sorted,shuffle,deal,show,heels,peg,result,start,discard,cut,legal,play,reveal,next,fast,options,choices,coach,choose,move,publicMove}
})()
