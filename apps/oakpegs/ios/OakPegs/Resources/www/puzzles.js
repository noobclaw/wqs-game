globalThis.Puzzles=(()=>{
  const {shuffle,sorted,show,legal,peg,options}=Oak
  // Each closing play is an actual alternating prefix of two four-card hands.
  function make(id,seed=id*99991){
    const type=['keep','strike','count'][(id-1)%3],chapter=Math.floor((id-1)/12)
    for(let i=0;i<5000;i++){
      const d=shuffle(seed+i),starter=d[12], opponent=115+d[10]%6
      let hand=sorted(d.slice(0,6)),stack=[],need
      if(type==='keep'){
        const totals=options(hand).map(x=>show(x.hand,starter).points).sort((a,b)=>b-a)
        if(totals[0]===totals[1]||totals[0]<6+chapter)continue
        need=6
      }else if(type==='strike'){
        const n=chapter<2?2:4
        stack=d.slice(0,n)
        if(Oak.sum(stack)>=31)continue
        hand=sorted(d.slice(n,n+4-n/2))
        const moves=legal(hand,stack)
        if(moves.length<2)continue
        const totals=moves.map(c=>peg(stack,c).points).sort((a,b)=>b-a)
        need=totals[0]
        if(need<2+(chapter>=2?1:0)||need>6||need===totals[1])continue
      }else{
        hand=sorted(hand.slice(0,4))
        const total=show(hand,starter).points
        if(total<6+chapter||total>10+chapter*3)continue
        need=6
      }
      return {id,type,hand,stack,starter,scores:[121-need,opponent],seed:seed+i}
    }
    throw Error('No unique position')
  }
  const level=id=>{
    if(!Number.isInteger(id)||id<1||id>60)throw RangeError('level')
    return make(id)
  }
  function daily(date){
    const seed=Number(date.replaceAll('-',''))
    return make(1+seed%60,Math.imul(seed,2654435761)>>>0)
  }
  function solve(p,answer){
    if(p.type==='count')return answer===show(p.hand,p.starter).points
    if(p.type==='strike')return legal(p.hand,p.stack).includes(answer)&&peg(p.stack,answer).points+p.scores[0]>=121
    const possible=options(p.hand),match=possible.find(o=>answer.length===2&&o.drop.every(c=>answer.includes(c)))
    return !!match&&show(match.hand,p.starter).points===Math.max(...possible.map(o=>show(o.hand,p.starter).points))
  }
  return {level,daily,solve}
})()
