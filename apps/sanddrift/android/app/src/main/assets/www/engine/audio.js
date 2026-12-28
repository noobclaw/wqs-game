let ctx,volume,pour,musicBus,ambience,timer,current=-1,nextBeat,beat
let wantsAudio=false,needsBeat=false
const tracks=[
 {pace:.48,wind:420,chords:[[50,57,64,66,73],[47,54,62,69,76],[43,50,59,64,71],[45,52,62,67,71]],
  pattern:[0,3,null,4,2,null,1,null,0,null,2,4,null,3,null,null]},
 {pace:.64,wind:850,chords:[[45,52,59,61,68],[49,56,59,64,71],[42,49,57,64,68],[47,54,61,64,69]],
  pattern:[0,null,null,4,null,2,null,null,1,null,3,null,null,4,null,null]}
]
function voice(f,t,length,level,ratio=1){
 const osc=ctx.createOscillator(),env=ctx.createGain()
 osc.frequency.value=f*ratio
 const attack=current===0 ? .009 : .12
 env.gain.setValueAtTime(.00001,t)
 env.gain.exponentialRampToValueAtTime(level,t+attack)
 env.gain.exponentialRampToValueAtTime(.00001,t+length)
 osc.connect(env).connect(musicBus)
 osc.start(t);osc.stop(t+length)
}
// A single wake can resolve several resume() calls and fire statechange.
function resumeMusic(){
 if(ctx.state!=='running'){needsBeat=true;return}
 // A gesture's pending resume can finish after the app was backgrounded.
 if(!wantsAudio){ctx.suspend().catch(()=>{});return}
 if(!needsBeat)return
 needsBeat=false
 if(musicBus&&musicBus.gain.value>0){
  nextBeat=ctx.currentTime
  schedule()
 }
}
function schedule(){
 if(!musicBus||!musicBus.gain.value||ctx.state!=='running')return
 const song=tracks[current]
 nextBeat=needsBeat?ctx.currentTime:Math.max(nextBeat,ctx.currentTime)
 needsBeat=false
 while(nextBeat<ctx.currentTime+.35){
  const pos=beat%16,chord=song.chords[Math.floor(beat/16)%4]
  const hz=i=>440*2**((chord[i]-69)/12)
  if(pos===0||pos===8){
   for(let j=0;j<4;j++){
    voice(hz(j),nextBeat+j*.045,4.7,.045)
    voice(hz(j),nextBeat+j*.045,3.6,.014,2.003)
   }
  }
  const i=song.pattern[pos]
  if(i!==null){
   const f=hz(i)*(i<2?2:1)
   voice(f,nextBeat,current?2.9:1.45,.085)
   voice(f,nextBeat,current ? .7 : .16,.022,current?2:4.01)
  }
  ambience.gain.setTargetAtTime(.08+.055*Math.sin(beat*.51),nextBeat,.55)
  beat++;nextBeat+=song.pace
 }
}
function music(track,noise){
 if(track===current)return
 clearInterval(timer)
 if(musicBus){
  ambience.source.stop();musicBus.disconnect();musicBus=null
 }
 current=track
 if(track<0)return
 musicBus=ctx.createGain();musicBus.gain.value=.65;musicBus.connect(ctx.destination)
 const wind=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
 wind.buffer=noise;wind.loop=true;filter.type='lowpass';filter.frequency.value=tracks[track].wind
 ambience=ctx.createGain();ambience.gain.value=.02;ambience.source=wind
 wind.connect(filter).connect(ambience).connect(musicBus);wind.start()
 nextBeat=ctx.currentTime;beat=0;schedule();timer=setInterval(schedule,120)
}
let noise
export function audio({sound,music:enabled,track},active=true){
 wantsAudio=active&&(sound||enabled)
 if(!ctx&&!wantsAudio)return
 if(!ctx){
  const Audio=window.AudioContext||window.webkitAudioContext
  if(!Audio)return
  ctx=new Audio()
  ctx.onstatechange=resumeMusic
  volume=ctx.createGain();volume.connect(ctx.destination)
  const buf=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),data=buf.getChannelData(0)
  let a=0,b=0,c=0
  for(let i=0;i<data.length;i++){
   const n=Math.random()*2-1
   a=.997*a+.03*n;b=.97*b+.12*n;c=.55*c+.45*n
   data[i]=(a+b+c+n*.18)*(.3+.7*Math.random())
  }
  const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
  noise=buf;source.buffer=buf;source.loop=true;filter.type='bandpass';filter.frequency.value=2200
  pour=ctx.createGain();pour.gain.value=0
  source.connect(filter).connect(pour).connect(volume);source.start()
 }
 volume.gain.value=active&&sound ? .45 : 0
 if(!active){
  if(musicBus)musicBus.gain.value=0
 }else{
  music(enabled?track:-1,noise)
  if(musicBus)musicBus.gain.value=.65
 }
 if(!wantsAudio){
  needsBeat=true
  ctx.suspend().catch(()=>{})
 }else if(ctx.state!=='running'||needsBeat){
  needsBeat=true
  ctx.resume().then(resumeMusic).catch(()=>{})
 }
}
export function flow(n){
 if(pour)pour.gain.setTargetAtTime(Math.min(.45,n/600),ctx.currentTime,.045)
}
function note(f,end,delay,length,gain){
 if(!ctx||!volume.gain.value||ctx.state!=='running')return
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
