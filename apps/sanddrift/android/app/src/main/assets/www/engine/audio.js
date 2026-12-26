let ctx,volume,pour
export function audio(enabled){
 if(!ctx&&!enabled)return
 if(!ctx){
  const Audio=window.AudioContext||window.webkitAudioContext
  if(!Audio)return
  ctx=new Audio()
  volume=ctx.createGain();volume.connect(ctx.destination)
  const buf=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),data=buf.getChannelData(0)
  let a=0,b=0,c=0
  for(let i=0;i<data.length;i++){
   const n=Math.random()*2-1
   a=.997*a+.03*n;b=.97*b+.12*n;c=.55*c+.45*n
   data[i]=(a+b+c+n*.18)*(.3+.7*Math.random())
  }
  const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
  source.buffer=buf;source.loop=true;filter.type='bandpass';filter.frequency.value=2200
  pour=ctx.createGain();pour.gain.value=0
  source.connect(filter).connect(pour).connect(volume);source.start()
 }
 volume.gain.value=enabled?.45:0
 if(enabled)ctx.resume();else ctx.suspend()
}
export function flow(n){
 if(pour)pour.gain.setTargetAtTime(Math.min(.45,n/600),ctx.currentTime,.045)
}
function note(f,end,delay,length,gain){
 if(!ctx||ctx.state!=='running')return
 const t=ctx.currentTime+delay,o=ctx.createOscillator(),env=ctx.createGain()
 o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end,t+length)
 env.gain.setValueAtTime(.0001,t);env.gain.exponentialRampToValueAtTime(gain,t+.004)
 env.gain.exponentialRampToValueAtTime(.0001,t+length)
 o.connect(env).connect(volume);o.start(t);o.stop(t+length)
}
export const tap=()=>note(180,120,0,.13,.48)
export function chord(combo){
 const scale=[523.25,587.33,659.26,784,880,1046.5]
 for(let i=0;i<3;i++){
  const f=scale[Math.min(combo-1,3)+i]
  note(f,f,i*.066,.64,.33);note(f*4,f*4,i*.066,.11,.042)
  if(combo>1)note(f*2,f*2,.2+i*.08,.56,.064)
 }
}
