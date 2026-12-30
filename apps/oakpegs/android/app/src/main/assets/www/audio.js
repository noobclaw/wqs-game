globalThis.Hearth=(()=>{
  const rate=24000
  async function score(allocate){
    let deadline
    async function yieldFrame(){
      await new Promise(resolve=>setTimeout(resolve,0))
      deadline=performance.now()+3
    }
    await yieldFrame()
    const n=rate*50,channels=allocate?allocate(n):[new Float32Array(n),new Float32Array(n)]
    let seed=28
    const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1)
    // Fractional-delay plucked strings. Position-dependent comb excitation, bridge loss,
    // a short diffuse room and circular tails keep the bar line continuous.
    async function string(note,time,volume,pan,bass=false){
      const hz=440*2**((note-69)/12),delay=rate/hz-.5
      const len=Math.floor(delay),frac=delay-len,ring=new Float32Array(len)
      let prev=0,avg=0
      for(let i=0;i<len;i++){
        const x=i/len,p=bass?.28:.17
        ring[i]=(x<p?x/p:(1-x)/(1-p))-.5+noise()*(bass?.018:.095)
        avg+=ring[i]/len
      }
      for(let i=0;i<len;i++)ring[i]-=avg
      let last=0,body=0
      const start=Math.round(time*rate),duration=rate*(bass?2.35:2)
      for(let i=0;i<duration;i++){
        if(!(i%2048)&&performance.now()>=deadline)await yieldFrame()
        const k=i%len,x=ring[k],y=(x+prev)*.5
        ring[k]=((1-frac)*y+frac*last)*(bass?.981:.994)
        last=y;prev=x;body+=(x-body)*(bass?.095:.28)
        const sample=volume*body*Math.min(1,i/100,(duration-i)/4700)
        for(let ch=0;ch<2;ch++){
          const a=channels[ch],j=(start+i+ch*17)%n
          a[j]+=sample*(ch?1+pan:1-pan)
          a[(j+1490+ch*620)%n]+=sample*.14
          a[(j+4101-ch*477)%n]+=sample*.076
        }
      }
    }
    const voicings=[[38,50,57,61,64,66],[33,49,57,59,64,69],[35,50,54,57,62,66],[31,50,55,59,64,67],
      [30,49,54,57,62,66],[28,47,55,59,62,67],[33,52,55,59,62,64],[31,50,55,59,62,69]]
    for(let bar=0;bar<16;bar++){
      const chord=voicings[[0,1,2,3,4,5,6,1,0,7,2,4,5,3,6,1][bar]]
      const t=bar*3.125
      await string(chord[0],t,.67,0,true)
      await string(chord[0]+(bar%3?12:7),t+1.59,.37,.08,true)
      const picking=[[1,3,2,5,4,2,3,4],[1,2,4,3,5,3,2,4],[1,3,4,5,2,4,3,2]][bar%3]
      for(const [i,f] of picking.entries())await string(chord[f],t+i*.390625+(i%2?.026:0),f===5?.92:.65+noise()*.09,(f-3)*.21)
      await string(chord[bar%2?4:5],t+.023,.56,-.24)
    }
    let sq=0
    for(const a of channels)for(let i=0;i<n;i++){
      if(!(i%8192)&&performance.now()>=deadline)await yieldFrame()
      sq+=a[i]*a[i]
    }
    const gain=.072/Math.sqrt(sq/(2*n))
    for(const a of channels)for(let i=0;i<n;i++){
      if(!(i%4096)&&performance.now()>=deadline)await yieldFrame()
      a[i]=.45*Math.tanh(a[i]*gain/.45)
    }
    return channels
  }
  let ctx,music,fx,src,sfxVol=0,paused=false,building=false
  function wake(){
    if(!ctx||document.hidden||paused)return
    if(ctx.state!=='running')ctx.resume().catch(()=>{})
    if(!building){
      building=true
      // Write each slice into the final buffer, avoiding a full stereo copy at startup.
      let buffer
      score(n=>{
        buffer=ctx.createBuffer(2,n,rate)
        return [buffer.getChannelData(0),buffer.getChannelData(1)]
      }).then(()=>{
        src=ctx.createBufferSource();src.buffer=buffer;src.loop=true;src.connect(music);src.start()
      }).catch(error=>{building=false;console.error(error)})
    }
  }
  function pause(flag){
    paused=flag
    if(flag)ctx?.suspend().catch(()=>{})
    else wake()
  }
  function boot(settings){
    const Context=window.AudioContext||window.webkitAudioContext
    if(!Context||ctx)return
    ctx=new Context()
    music=ctx.createGain();fx=ctx.createGain()
    music.connect(ctx.destination);fx.connect(ctx.destination)
    sfxVol=settings.sound/100
    music.gain.setValueAtTime(settings.music/100,ctx.currentTime)
    fx.gain.setValueAtTime(sfxVol,ctx.currentTime)
    ctx.onstatechange=()=>{if(['interrupted','suspended'].includes(ctx.state))wake()}
    for(const name of ['pointerdown','touchstart','touchend','click','pageshow'])window.addEventListener(name,wake,true)
    document.addEventListener('visibilitychange',()=>pause(document.hidden))
    window.addEventListener('pagehide',()=>pause(true))
    window.addEventListener('pageshow',()=>pause(false))
    wake()
  }
  function volume(s){
    if(!ctx)return
    music.gain.setTargetAtTime(s.music/100,ctx.currentTime,.015)
    sfxVol=s.sound/100
    fx.gain.setTargetAtTime(sfxVol,ctx.currentTime,.015)
  }
  function sound(kind){
    if(!ctx||paused||!sfxVol)return
    const b=ctx.createBuffer(1,rate*1.3,rate),a=b.getChannelData(0)
    function hit(hz,amp,time,decay,air=0){
      let low=0
      for(let j=0;j<rate*decay*6&&j+time*rate<a.length;j++){
        const t=j/rate
        low+=.46*(Math.random()*2-1-low)
        a[j+Math.round(time*rate)]+=amp*(Math.sin(6.283185*hz*t)*(1-air)+low*air)*Math.exp(-t/decay)*Math.min(1,t*850)
      }
    }
    if(kind==='deal'||kind==='cut'){
      for(let i=0;i<(kind==='deal'?6:2);i++)hit(440+i*36,.29,i*.046,.028,.93)
    }else if(kind==='peg'){
      hit(215,.26,0,.053);hit(583,.16,.004,.028);hit(1050,.23,0,.012,.7)
    }else if(kind==='chime'||kind==='win'){
      for(const [i,hz] of (kind==='win'?[440,554,659,880,1108]:[880,1320]).entries()){
        hit(hz,.099,i*.103,.2);hit(hz*2.04,.039,i*.103,.1)
      }
    }else hit(605,.145,0,.028,.84)
    const s=ctx.createBufferSource();s.buffer=b;s.connect(fx);s.start()
  }
  return {score,rate,boot,volume,sound,pause}
})()
