// Original workshop score and foley. Bake mono buffers once, then let the
// audio clock handle playback and looping, even when rendering stalls.
const rate=24000
const sine=Float32Array.from({length:4096},(_,i)=>Math.sin(i*Math.PI/2048))
const hz=key=>440*2**((key-69)/12)
const beat=.8
const lengths={bed:32*beat,cassette:4.16,musicbox:4.7,turntable:4.8,radio:3.85,
  fan:3.3,torch:1.35,camera:.87,clock:1.72,pager:1.49,handheld:.63,
  screw:.59,brush:.41,solder:.43,parts:.46,tweezers:.19,cover:.3,fail:.48,click:.11}
function track(ctx,id){
  const buffer=ctx.createBuffer(1,Math.round(lengths[id]*rate),rate)
  const samples=buffer.getChannelData(0)
  // The piano tails wrap into the first bar. Other sounds have a finite release.
  function note(time,freq,seconds,gain,{attack=.004,decay=5,bend=0,noise=0}={}){
    let at=Math.round(time*rate)
    const n=id==='bed'?Math.round(seconds*rate):Math.min(samples.length-at,Math.round(seconds*rate))
    const rise=Math.max(1,attack*rate),tail=Math.min(n*.15,rate*.019)
    const fall=Math.exp(-decay/n),glide=bend*sine.length/(rate*n)
    let phase=0,step=freq*sine.length/rate,filtered=0
    for(let i=0;i<n;i++){
      if(at===samples.length)at=0
      if(noise)filtered+=noise*(Math.random()*2-1-filtered)
      const wave=noise?filtered:sine[phase&4095]
      samples[at++]+=wave*gain*Math.min(1,i/rise,(n-1-i)/tail)
      phase+=step;step+=glide;gain*=fall
    }
  }
  const hiss=(t,d,v,noise=1,decay=5,attack=.002)=>note(t,0,d,v,{noise,decay,attack})
  function tine(t,pitch,v,d){
    const f=hz(pitch)
    note(t,f,d,v,{attack:.011,decay:4.2})
    note(t,f*2.004,d*.43,v*.33)
    note(t,f*4.03,d*.18,v*.12,{attack:.002})
  }
  function bell(t,pitch,v,d){
    const f=hz(pitch)
    note(t,f,d,v,{attack:.002})
    note(t,f*2.71,d*.48,v*.39,{attack:.001})
    note(t,f*4.14,d*.29,v*.19,{attack:.001})
  }
  function vinyl(t,d,v){
    hiss(t,d,v,.19,0)
    for(let i=0;i<d*3;i++)hiss(t+Math.random()*(d-.03),.024,v*1.8,.68)
  }
  return {buffer,note,hiss,tine,bell,vinyl}
}
async function score(ctx){
  const {buffer,tine,vinyl}=track(ctx,'bed')
  // Broken voicings in 4/4, with space between the answers of the upper voice.
  const bars=[
    [41,52,57,60,67],[40,50,55,60,64],[38,48,53,57,64],[43,53,57,59,62],
    [36,52,55,59,62],[45,52,55,60,64],[38,53,57,60,65],[43,53,57,60,62]
  ]
  const answers=[69,67,65,null,64,71,69,59]
  for(const [i,[bass,...chord]] of bars.entries()){
    // Yield between bars so the first tap can paint immediately.
    await new Promise(resolve=>setTimeout(resolve,0))
    const t=4*i*beat
    tine(t,bass,.048,3.65)
    chord.forEach((key,k)=>tine(t+.07+k*.034,key,.026,3.51))
    if(answers[i])tine(t+beat*(i%2?2.54:2.06),answers[i],.025,2.45)
    if(i%2)tine(t+beat*3.55,chord[2],.017,1.71)
  }
  vinyl(0,lengths.bed,.004)
  return buffer
}
function effect(ctx,id){
  const {buffer,note,hiss,tine,bell,vinyl}=track(ctx,id)
  switch(id){
    case 'cassette':
      hiss(0,4,.016,.45,.5)
      ;[53,48,50,46].forEach((key,i)=>tine(i*.93,key,.103,1.26))
      ;[69,72,79,76,74,69,65,72,70,65].forEach((key,i)=>{
        const t=[0,.26,.71,.95,1.42,1.68,1.92,2.61,2.83,3.19][i],f=hz(key)
        note(t,f-4,.9,.118,{bend:7,attack:.034,decay:3.4})
        note(t,f*1.006,.91,.071,{bend:-6,attack:.049})
        note(t,f*2,.43,.035)
      })
      break
    case 'musicbox':
      ;[72,79,88,83,79,74,81,89,84,81,76,91].forEach((key,i)=>bell(.27*i,key,.14,1.66))
      break
    case 'turntable':
      hiss(0,.084,.24);vinyl(.043,4.65,.019)
      for(let i=0;i<2;i++){
        const t=.19+2.16*i
        tine(t,38,.15,1);tine(t+1.08,45,.13,1)
        for(const tick of [0,3,6,10,13]){
          const chord=tick<8?[53,57,60,64]:[55,58,60,64]
          chord.forEach((k,j)=>tine(t+tick*.135+.009*j,k,.077,.63))
          hiss(t+tick*.135,.079,.043)
        }
      }
      break
    case 'radio':
      hiss(0,1.7,.21,.7,4.6,.069)
      note(.09,1250,.72,.038,{bend:-833})
      ;[64,67,71,69,62,67,64].forEach((key,i)=>{
        const t=.56+.385*i
        note(t,hz(key),.8,.155,{attack:.05,decay:3})
        note(t,hz(key-12),.74,.088,{attack:.04})
      })
      break
    case 'handheld':
      for(const [t,f] of [[0,660],[.156,990]])
        for(const h of [1,3,5,7])note(t,f*h,t?.46:.143,.125/h,{decay:t?3:.22})
      break
    case 'pager':
      ;[[67,71,74],[64,67,72],[71,74,79]].forEach((keys,i)=>
        keys.forEach(k=>tine(.36*i,k,.102,.75)))
      break
    case 'torch':
      note(0,313,.092,.21);hiss(.018,.056,.17)
      note(.04,173,.82,.143,{bend:452,attack:.062})
      bell(.13,76,.106,1.19)
      break
    case 'camera':
      for(const t of [0,.123]){
        hiss(t,.109,.29)
        note(t,922,.066,.163,{bend:-550})
        note(t+.013,218,.1,.2)
      }
      hiss(.25,.61,.08,.22,2)
      note(.25,148,.61,.088,{bend:143,decay:1})
      break
    case 'clock':
      for(let i=0;i<8;i++)bell(i*.129,i%2?89:85,.14,.81)
      break
    case 'fan':
      hiss(0,3.29,.43,.052,.97,.93)
      note(0,87,3.28,.113,{bend:96,attack:1.1,decay:1.34})
      break
    case 'screw':
      for(let i=0;i<6;i++)note(i*.037,760+130*i,.045,.095)
      bell(.31,97,.087,.265)
      break
    case 'brush':
      for(let i=0;i<3;i++)hiss(.104*i,.196,.16,.28,2.9,.029)
      break
    case 'solder':
      hiss(0,.42,.133,.69,3)
      for(let i=0;i<7;i++)hiss(i*.052,.028,.188)
      note(.24,3896,.17,.032)
      break
    case 'parts':bell(0,80,.14,.36);bell(.074,87,.107,.38);break
    case 'tweezers':note(0,2134,.17,.082);hiss(.051,.093,.09);break
    case 'cover':hiss(0,.25,.23,.32);note(.036,183,.225,.22,{bend:-97});break
    case 'fail':note(0,183,.47,.16,{bend:-116,decay:3});note(0,377,.45,.06,{bend:-234});break
    case 'click':hiss(0,.043,.067);note(0,550,.105,.091);break
  }
  return buffer
}

let ctx,bed,volume,preparing,enabled=false,paused=false,wantMusic=false
const clips=new Map(),active=new Set()
function player(id){
  if(!clips.has(id))clips.set(id,effect(ctx,id))
  const source=ctx.createBufferSource()
  source.buffer=clips.get(id)
  return source
}
function setLevel(level=1){
  const t=ctx.currentTime
  volume.gain.cancelScheduledValues(t)
  volume.gain.setValueAtTime(level,t)
}
export function audioRunning(){
  return ctx?.state==='running'&&!paused&&(!wantMusic||!!bed)
}
async function ensureMusic(){
  if(!wantMusic||bed)return
  try{
    if(!clips.has('bed')){
      preparing??=score(ctx).then(buffer=>clips.set('bed',buffer)).finally(()=>{preparing=null})
      await preparing
    }
    // The page may have been hidden or the context interrupted during synthesis.
    if(!wantMusic||bed||ctx.state!=='running')return
    const source=player('bed')
    source.loop=true
    source.connect(volume)
    source.start()
    bed=source
  }catch(error){console.warn('Music unavailable',error)}
}
function onRunning(){
  if(paused||ctx.state!=='running')return
  setLevel()
  return ensureMusic()
}
// Called at launch, on gestures, switch changes and visibility transitions.
export async function resume(audio,music=false){
  enabled=audio
  wantMusic=music
  if(!ctx){
    if(!audio&&!music)return
    const Audio=window.AudioContext||window.webkitAudioContext
    if(!Audio)return
    try{
      const session=window.navigator?.audioSession
      if(session)session.type='ambient'
    }catch{} // Some embedded browsers only expose the default session.
    try{ctx=new Audio()}catch{return}
    volume=ctx.createGain()
    volume.connect(ctx.destination)
    ctx.onstatechange=onRunning
  }
  if(!audio){
    for(const source of active)source.stop()
    active.clear()
  }
  // Suspending the context freezes the loop cursor. Cancel one-shots so a tool
  // from a previous screen never fires after returning to the app.
  if(!audio&&!music){
    paused=true
    setLevel(0)
    return ctx.suspend().catch(()=>{})
  }
  const restarting=paused
  paused=false
  if(restarting||!audio)setLevel()
  if(!music&&bed){bed.stop();bed=null}
  // Resume inside the gesture before awaiting asynchronous composition.
  const awake=restarting||ctx.state==='suspended'||ctx.state==='interrupted'
    ?ctx.resume().then(onRunning).catch(()=>{}):undefined
  await ensureMusic()
  return awake
}
export function sound(action,id){
  if(!enabled||!ctx||ctx.state==='closed')return
  const key=action==='alive'?id:action
  if(key==='bed')return
  const source=player(Object.hasOwn(lengths,key)?key:'click')
  if(action==='alive'&&bed){
    const t=ctx.currentTime
    setLevel()
    volume.gain.linearRampToValueAtTime(.18,t+.08)
    volume.gain.setValueAtTime(.18,t+source.buffer.duration*.82)
    volume.gain.linearRampToValueAtTime(1,t+source.buffer.duration+.25)
  }
  active.add(source)
  source.onended=()=>active.delete(source)
  source.connect(ctx.destination)
  source.start()
}
