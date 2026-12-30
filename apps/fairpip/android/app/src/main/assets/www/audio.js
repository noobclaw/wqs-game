// 16 bars at 76.8 BPM. Circular mixing retains all releases across the loop boundary.
globalThis.Sound=(()=>{
  const N=22050,beat=50/64
  async function compose(pause=()=>new Promise(r=>setTimeout(r,0))){
    const len=N*50,l=new Float32Array(len),r=new Float32Array(len)
    let state=29
    const noise=()=>((state=Math.imul(state,16807)>>>0)/2147483648-1)
    function note(t,midi,dur,gain,pan,kind){
      const f=440*2**((midi-69)/12), start=Math.floor(t*N)
      let prev=0
      for(let j=0;j<dur*N;j++){
        const x=j/N,u=x/dur,k=(j+start)%len
        const a=2*Math.PI*f*x+.04*Math.sin(28*x)
        const n=prev=.73*prev+.27*noise()
        let v
        if(kind===2)v=Math.sin(2*Math.PI*(86*x-.34*Math.exp(-70*x)))+n*2*Math.exp(-23*x)
        else if(kind===3)v=n*1.7+Math.sin(a)*.15
        else v=Math.sin(a)+(.53*Math.sin(a*2.001)+.31*Math.sin(a*3.006)+.12*Math.sin(a*5.01))*Math.exp(-4*x)+n*1.7*Math.exp(-72*x)
        v*=gain*Math.min(1,x*420)*Math.exp(-(kind===1?3:5)*u)*(1-u**4)
        l[k]+=v*(1-pan);r[k]+=v*(1+pan)
        l[(k+4831)%len]+=.16*v*(1+pan);r[(k+6933)%len]+=.14*v*(1-pan)
      }
    }
    const motifs=[[62,65,67,69,70],[69,67,65,63,62],[67,70,72,74,72],[69,65,63,61,62],
      [74,75,74,72,70],[69,70,67,65,63],[65,67,69,65,62],[63,61,57,61,62]]
    for(let bar=0;bar<16;bar++){
      const root=[38,34,36,33,43,39,38,33][bar%8]
      const start=bar*beat*4
      note(start,root,2.9,.50,0,1)
      note(start+beat*2.5,root+7,1.7,.26,0,1)
      for(let j=0;j<8;j++){
        const t=start+beat*j/2
        note(t,root+[12,19,24,19,27,24,19,24][j]+(j===4&&[34,39,33].includes(root)?1:0),1.34,.25,.39,0)
        if(j===0||j===5)note(t,0,.39,.41,0,2)
        if(j===3||j===6)note(t,58,.17,.36,-.25,3)
        await pause()
      }
      const motif=motifs[bar%8]
      for(let j=0;j<5;j++){
        const t=start+beat*[0,.75,1,2.25,3][j], m=motif[j]+(bar>=8&&j===2?12:0)
        note(t,m,1.65,.43,-.36,0)
        note(t+.009,m+.07,1.42,.19,-.13,0)
        if(bar%2&&j===3)note(t-.09,m-2,.22,.21,-.31,0)
        await pause()
      }
    }
    let power=0
    for(const ch of [l,r])for(let i=0;i<len;i++)power+=ch[i]**2
    const gain=.077/Math.sqrt(power/(2*len))
    for(const ch of [l,r])for(let j=0;j<len;j+=65536){
      for(let i=j;i<Math.min(len,j+65536);i++)ch[i]=.45*Math.tanh(ch[i]*gain/.45)
      await pause()
    }
    return [l,r]
  }
  let ac,mix,music=.7,sound=.8,active=true
  function levels(m,s){
    music=+m;sound=+s
    if(mix)mix.gain.setTargetAtTime(music,ac.currentTime,.04)
  }
  function boot(){
    if(!active||document.hidden)return
    if(!ac){
      ac=new (window.AudioContext||window.webkitAudioContext)()
      mix=ac.createGain()
      mix.gain.setValueAtTime(0,ac.currentTime)
      mix.connect(ac.destination)
      compose().then(channels=>{
        const buffer=ac.createBuffer(2,N*50,N)
        channels.forEach((ch,i)=>buffer.copyToChannel(ch,i))
        const src=ac.createBufferSource()
        src.buffer=buffer;src.loop=true;src.connect(mix);src.start()
        mix.gain.setTargetAtTime(music,ac.currentTime,.25)
      })
    }
    if(ac.state!=='running')ac.resume().catch(()=>{})
  }
  function effect(type){
    if(!(sound>0)||!ac)return
    const voices={
      shake:Array.from({length:9},(_,i)=>[i*.041,180+i*67,.09,.08,.9]),
      dice:[[0,197,.15,.28,.35],[.086,401,.11,.18,.28],[.14,610,.09,.1,.25]],
      move:[[0,220,.12,.06,1],[.048,880,.06,.2,.17],[.052,470,.072,.16,.08]],
      hit:[[0,114,.33,.32,.18],[.015,390,.162,.23,.3],[.052,1710,.09,.12,.14]],
      off:[[0,990,.76,.16,0],[0,2460,.38,.08,0]],
      win:[294,349,440,587,880].map((f,i)=>[.12*i,f,1,.19,0])
    }
    for(const [t,f,d,g,n] of voices[type]||[]){
      const buf=ac.createBuffer(1,N*d,N),a=buf.getChannelData(0)
      for(let i=0;i<a.length;i++)a[i]=g*sound*Math.min(1,i/35)*Math.exp(-6*i/a.length)*((1-n)*Math.sin(6.283*f*i/N)+n*(2*Math.random()-1))
      const src=ac.createBufferSource();src.buffer=buf;src.connect(ac.destination);src.start(ac.currentTime+t)
    }
  }
  function foreground(on){active=on;if(!on)ac?.suspend();else boot()}
  if(typeof window!=='undefined'){
    for(const e of ['pointerdown','touchstart','touchend','click','pageshow'])window.addEventListener(e,boot,{passive:true})
    document.addEventListener('visibilitychange',()=>foreground(!document.hidden))
    window.addEventListener('pagehide',()=>foreground(false))
    window.addEventListener('pageshow',()=>foreground(true))
  }
  return {compose,levels,effect,foreground}
})()
