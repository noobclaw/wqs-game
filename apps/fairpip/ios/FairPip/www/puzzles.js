// Each contract specifies a position goal. Equivalent dice orders share a solution.
globalThis.Puzzles=(()=>{
  const E=globalThis.FP
  const chapters=['builders','hit','prime','anchor','race']
  const contracts=[[3,1],[4,2],[5,3],[6,1],[6,4],[5,2],[4,1],[5,4],[6,3],[3,2],[6,2],[5,1]]
  function get(id,variant=0) {
    const chapter=Math.floor((id-1)/12),i=(id-1)%12
    const [a,d]=contracts[i],roll=[a,d]
    const b=Array(26).fill(0)
    let goal
    function put(side,n,...spots){
      for(const k of spots)if(!b[k]||Math.sign(b[k])===side){b[k]+=side*n;return}
      throw Error('No free point')
    }
    if(chapter===4){
      b[a]++;b[d]++
      b[19+(i+variant)%6]=-2;b[19+(i+variant+3)%6]=-3
      goal=0
    }else if(chapter===1){
      goal=1+(i+variant)%8
      b[goal]=-1
      b[goal+a+d]=1
      put(1,5,21);put(1,4,22);put(1,3,23);put(1,2,24)
      put(-1,5,18,19,20);put(-1,4,16,15,17);put(-1,5,11,10,14)
    }else{
      goal=chapter===0?([5,4,3,7,2,5,4,3,5,7,4,5][i]):chapter===2?4+(i+variant)%4:19-Math.max(a===6?1:0,(i+variant)%2)
      b[goal+a]++;b[goal+d]++
      if(chapter===2){
        for(let j=1;j<=3;j++)b[goal-j]=2
        put(1,4,13,12);put(1,3,8,9)
      }else{
        put(1,5,13,12);put(1,4,6,8);put(1,2,8,9);put(1,2,24)
      }
      for(const [n,k] of [[2,1],[5,12],[3,17],[5,19]]){
        const spots=[k, ...Array.from({length:24},(_,j)=>1+(k+j+variant)%24)].filter(p=>p!==goal)
        put(-1,n,...spots)
      }
    }
    return {id,b,roll,goal,chapter:chapters[chapter]}
  }
  function won(p,b) {
    if(p.chapter==='race')return FP.off(b,1)===15
    if(p.chapter==='hit')return b[0]===-1&&b[p.goal]===1
    return b[p.goal]>=2
  }
  function daily(date) {
    const seed=parseInt(Fair.sha(date).slice(0,8),16)
    return get(1+seed%60,seed>>>8)
  }
  return {get,daily,won,chapters}
})()
