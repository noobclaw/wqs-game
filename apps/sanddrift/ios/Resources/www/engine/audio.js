// Render at a fixed rate for reproducible timbre and a bounded mobile cache.
// Web Audio resamples the finished buffers to the device's output rate.
const rate=24000,tau=Math.PI*2,hz=m=>440*2**((m-69)/12)
const yieldBar=()=>new Promise(resolve=>setTimeout(resolve,0))
function random(seed){
 return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648-1)
}
function studio(seconds,seed,loop=false){
 const length=Math.round(seconds*rate),buffer=ctx.createBuffer(2,length,rate)
 const left=buffer.getChannelData(0),right=buffer.getChannelData(1),noise=random(seed)
 // Fold releases into the opening bar, including the stereo room reflections.
 function mix(at,span,level,pan,wave){
  let pos=Math.round(at*rate)%length
  const count=Math.min(Math.round(span*rate),loop?length:length-pos)
  const l=level*Math.sqrt(1-pan),r=level*Math.sqrt(1+pan)
  for(let i=0;i<count;i++){
   const v=wave(i)*Math.min(1,(count-i)/240)
   left[pos]+=v*l;right[pos]+=v*r
   if(++pos===length)pos=0
  }
 }
 // Damped resonant mode, with independent hammer rise and decay constants.
 function mode(at,f,decay,level,pan,rise=.003,end=f){
  const span=decay*6,loss=Math.exp(-1/(rate*decay)),attack=Math.exp(-1/(rate*rise))
  let gain=1,soft=1,phase=0,step=tau*f/rate
  // A two-pole resonator avoids a trig call and a closure per sample.
  if(end===f){
   let pos=Math.round(at*rate)%length
   const count=Math.min(Math.round(span*rate),loop?length:length-pos)
   const l=level*Math.sqrt(1-pan),r=level*Math.sqrt(1+pan),coeff=2*Math.cos(step)
   let previous=-Math.sin(step),y=0
   for(let i=0;i<count;i++){
    const next=coeff*y-previous
    previous=y;y=next;gain*=loss;soft*=attack
    const v=y*gain*(1-soft)*Math.min(1,(count-i)/240)
    left[pos]+=v*l;right[pos]+=v*r
    if(++pos===length)pos=0
   }
   return
  }
  const delta=tau*(end-f)/(rate*rate*span)
  mix(at,span,level,pan,()=>{
   phase+=step;step+=delta;gain*=loss;soft*=attack
   return Math.sin(phase)*gain*(1-soft)
  })
 }
 function air(at,span,level,pan,cutoff,end,rise){
  let low=0,body=0
  const n=span*rate
  mix(at,span,level,pan,i=>{
   const u=i/n
   low+=(noise()-low)*(cutoff+(end-cutoff)*u)
   body+=(low-body)*.075
   return (low-body)*Math.min(1,u/rise)*(1-u)**2
  })
 }
 function bell(at,f,decay,level,pan){
  mode(at,f,decay,level,pan)
  mode(at,f*2.007,decay*.45,level*.27,-pan)
  mode(at,f*3.94,decay*.19,level*.11,pan)
 }
 return {buffer,left,right,noise,mode,air,bell}
}

// A fractional delay compensates the half-sample phase lag of the string's
// averaging filter. Pluck position sets the initial two slopes of the string.
function koto(s,at,f,level,pan){
 const period=rate/f-.5,n=Math.floor(period),frac=period-n
 const line=new Float32Array(n+1),pick=.16+.045*s.noise()
 for(let i=0;i<=n;i++){
  const u=i/n
  line[i]=2*Math.min(u/pick,(1-u)/(1-pick))-1+.28*s.noise()
 }
 // A random excitation can carry a DC offset through the feedback loop.
 const mean=line.reduce((sum,v)=>sum+v,0)/line.length
 for(let i=0;i<line.length;i++)line[i]-=mean
 let head=0,last=0
 const loss=Math.exp(-2.05/f)
 const l=level*Math.sqrt(1-pan),r=level*Math.sqrt(1+pan)
 let pos=Math.round(at*rate)
 const count=rate*2.65
 for(let i=0;i<count;i++){
  const next=(head+1)%line.length
  const v=line[head]*frac+line[next]*(1-frac)
  line[head]=(v+last)*.5*loss;last=v;head=next
  const out=v*Math.min(1,i/55,(count-i)/240)
  s.left[pos]+=out*l;s.right[pos]+=out*r
  if(++pos===s.left.length)pos=0
 }
 s.mode(at,f*1.002,.72,level*.22,-pan,.012)
 s.mode(at,271,.034,level*.18,pan)
}
function marimba(s,at,f,level){
 s.mode(at,f,.52,level,0,.012)
 s.mode(at,f*2,.29,level*.43,-.16,.009)
 s.mode(at,f*4.01,.068,level*.35,.22)
 s.air(at,.043,.12,0,.32,.1,.07)
}
// Wind • D pentatonic. The high line answers the lower plucked figure.
const wind=[
 [38,57,62,66,69,76],[35,54,59,62,66,73],[31,55,59,62,69,74],[33,52,57,64,71,76],
 [38,54,57,64,69,74],[42,57,61,66,69,76],[43,55,59,62,69,71],[33,52,57,62,64,71],
 [35,54,59,62,69,78],[33,52,57,61,69,76],[31,55,59,62,66,74],[38,54,57,62,69,76],
 [40,55,59,64,66,71],[35,54,59,62,69,74],[31,55,59,62,69,76],[33,52,57,62,64,69]
]
async function windBar(s,bar,t,beat,rest){
 const notes=wind[bar]
 marimba(s,t,hz(notes[0]),.74)
 if(bar%4!==3)marimba(s,t+beat*2.5,hz(notes[0]+12),.34)
 const phrase=[[1,3,4,0,2,0,5,4],[2,0,3,4,0,2,3,0],[1,2,4,5,0,4,3,0],[2,3,0,4,0,0,1,0]][bar%4]
 for(const [j,key] of phrase.entries()){
  if(!key)continue
  const at=t+j*beat/2+.009*s.noise()+.016
  koto(s,at,hz(notes[key]),(j%2 ? .54 : .78)+s.noise()*.065,(key-3)*.24+.1*s.noise())
  await rest()
 }
 if(bar%2===0){
  const at=t+beat*(bar%4?1.75:3.22)
  s.bell(at,hz(notes[4]+12),.79,.119,.73)
  s.bell(at+.145,hz(notes[3]+12),.66,.078,-.81)
  if(bar%4===2)s.bell(at+.43,hz(notes[5]+12),.81,.065,.42)
 }
}

// Coast • close felt voicings over a descending bass, then a higher reprise.
const coast=[
 [38,54,57,61,64],[37,52,57,59,64],[35,50,54,57,64],[31,50,55,59,66],
 [40,52,55,59,62],[42,52,57,61,66],[43,50,57,59,67],[33,52,57,62,64],
 [35,54,57,62,69],[42,54,57,61,68],[43,55,59,62,66],[38,54,57,64,69],
 [40,55,59,62,66],[38,54,57,61,64],[31,55,59,62,69],[33,52,57,61,71]
]
function felt(s,at,f,level,pan){
 // Paired unison strings, stretched partials and the felt hammer's breath.
 s.mode(at,f,.82,level*.73,pan,.014)
 s.mode(at,f*1.0016,1.06,level*.36,-pan,.023)
 s.mode(at,f*2.001,.47,level*.39,pan,.009)
 s.mode(at,f*3.005,.21,level*.15,-pan,.006)
 s.mode(at,f*4.016,.087,level*.085,pan)
 s.air(at,.078,level*.38,pan,.18,.06,.09)
}
async function coastBar(s,bar,t,beat,rest){
 const notes=coast[bar],bass=hz(notes[0])
 for(const [ratio,level,pan] of [[1,.55,0],[2,.33,-.34],[2.006,.19,.48],[3,.105,.25],[4,.05,-.21]]){
  const l=level*Math.sqrt(1-pan),r=level*Math.sqrt(1+pan)
  const count=Math.round(beat*4.85*rate),step=tau*bass*ratio/rate
  let pos=Math.round(t*rate)
  for(let i=0;i<count;i++){
   const time=i/rate
   const bow=Math.min(1,time/.56,(beat*4.85-time)/.83)
   const v=Math.sin(step*i+.07*ratio*Math.sin(30*time))*bow*(.92+.08*Math.sin(4*time))
   s.left[pos]+=v*l;s.right[pos]+=v*r
   if(++pos===s.left.length)pos=0
  }
  await rest()
 }
 felt(s,t,bass*2,.46,-.18)
 for(let j=1;j<=4;j++){
  felt(s,t+.035*j+.01*s.noise(),hz(notes[j]),j===4 ? .51 : .34,(j-2.5)*.39)
  await rest()
 }
 const answer=[3,4,2,3,4,2,3,1,3,2,4,3,2,3,4,2][bar]
 felt(s,t+beat*(bar%2?2.5:2),hz(notes[answer]),.38,.34)
 for(let j=0;j<(bar%4===3?1:3);j++){
  const at=t+beat*(1.5+j*.75),f=hz(notes[[2,4,3][j]]+12)
  s.mode(at,f,.33,.131,j%2?-.58:.66,.005)
  s.mode(at,f*2.71,.065,.048,-.23)
 }
}
function shore(s,bar,size,coastal,state){
 for(let ch=0;ch<2;ch++){
  const data=ch?s.right:s.left,a=state[ch]
  for(let i=bar*size;i<(bar+1)*size;i++){
   const u=i/data.length,wave=.5+.5*Math.sin(tau*u*(coastal?6:4)+ch*.6)
   const n=s.noise()
   a.low+=.022*(n-a.low);a.mid+=(.09+.14*wave)*(n-a.mid)
   const breeze=coastal?a.low+.42*a.mid:.96*a.low+.14*a.mid
   data[i]+=breeze*(.08+.18*wave*wave)*Math.min(1,i/1200,(data.length-i)/1200)
  }
 }
}
async function bake(track){
 await yieldBar()
 const beat=track ? .8 : .78,size=Math.round(beat*4*rate)
 const s=studio(beat*64,7341+track,true),state=[{low:0,mid:0},{low:0,mid:0}]
 const score=track?coastBar:windBar
 // A dense bar can exceed a frame budget on mobile. Also yield between
 // instruments when a slice has already used five milliseconds.
 let start
 async function rest(){
  if(performance.now()-start<5)return
  await yieldBar()
  start=performance.now()
 }
 for(let bar=0;bar<16;bar++){
  start=performance.now()
  await score(s,bar,bar*size/rate,beat,rest)
  shore(s,bar,size,track,state)
  await yieldBar()
 }
 // Circular cross-channel early reflections. Measure both channels together
 // so that normalization preserves the panorama and mono fold-down.
 const {left,right}=s,n=left.length
 // Work backwards so only the wrapped tail needs a scratch copy.
 const tail=8123,l=left.slice(-tail),r=right.slice(-tail)
 const tap=(data,wrap,i)=>i<0?wrap[tail+i]:data[i]
 let peak=0
 for(let bar=15;bar>=0;bar--){
  for(let i=(bar+1)*size-1;i>=bar*size;i--){
   left[i]+=.17*tap(right,r,i-983)+.12*tap(left,l,i-3479)+.086*tap(right,r,i-7403)
   right[i]+=.16*tap(left,l,i-1327)+.13*tap(right,r,i-4201)+.094*tap(left,l,i-8123)
   right[i]*=track?1.09:1.15 // Center the lower-register voices in the mix.
   peak=Math.max(peak,Math.abs(left[i]),Math.abs(right[i]))
  }
  await yieldBar()
 }
 const gain=.46/peak
 for(const data of [left,right]){
  for(let i=0;i<n;i++)data[i]*=gain
  await yieldBar()
 }
 return s.buffer
}

let ctx,volume,pour,playing,wantsAudio=false,selected=-1,suspending=false
const masters=[],jobs=[]
function stopMusic(){
 if(!playing)return
 const {source,bus}=playing
 source.onended=()=>bus.disconnect()
 bus.gain.cancelScheduledValues(ctx.currentTime)
 if(wantsAudio)bus.gain.setTargetAtTime(0,ctx.currentTime,.012)
 else bus.gain.value=0
 source.stop(ctx.currentTime+(wantsAudio ? .06 : 0))
 playing=null
}
function resumeMusic(){
 if(ctx.state!=='running')return
 // Late gesture resolution must never wake an inactive web view.
 if(!wantsAudio){ctx.suspend().catch(()=>{});return}
 if(selected<0||!masters[selected]||playing?.track===selected)return
 stopMusic()
 const source=ctx.createBufferSource(),bus=ctx.createGain()
 bus.gain.setValueAtTime(0,ctx.currentTime)
 bus.gain.linearRampToValueAtTime(1,ctx.currentTime+.06)
 source.buffer=masters[selected];source.loop=true
 source.connect(bus).connect(ctx.destination)
 playing={source,bus,track:selected}
 source.start(ctx.currentTime)
}
function init(Audio){
 ctx=new Audio()
 ctx.onstatechange=resumeMusic
 volume=ctx.createGain();volume.connect(ctx.destination)
 const buf=ctx.createBuffer(1,rate*2,rate),data=buf.getChannelData(0),noise=random(562)
 let a=0,b=0,c=0
 for(let i=0;i<data.length;i++){
  const n=noise()
  a=.997*a+.03*n;b=.97*b+.12*n;c=.55*c+.45*n
  data[i]=(a+b+c+n*.18)*(.65+.35*noise())
 }
 const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
 source.buffer=buf;source.loop=true;filter.type='bandpass';filter.frequency.value=2200
 pour=ctx.createGain();pour.gain.value=0
 source.connect(filter).connect(pour).connect(volume);source.start()
}
export function audio({sound,music,track=0},active=true){
 wantsAudio=active&&(sound||music)
 if(!ctx){
  if(!wantsAudio)return
  const Audio=window.AudioContext||window.webkitAudioContext
  if(!Audio)return
  init(Audio)
 }
 volume.gain.value=active&&sound ? .45 : 0
 if(!active){
  if(playing){
   playing.bus.gain.cancelScheduledValues(ctx.currentTime)
   playing.bus.gain.value=0
  }
 }else{
  selected=music?track:-1
  if(selected<0)stopMusic()
  else{
   if(playing&&suspending)playing.bus.gain.value=1
   jobs[track]??=bake(track).then(buffer=>{
    masters[track]=buffer
    resumeMusic()
   })
  }
 }
 if(!wantsAudio){
  suspending=true
  ctx.suspend().catch(()=>{})
 }else if(ctx.state!=='running'||suspending){
  suspending=false
  ctx.resume().then(resumeMusic).catch(()=>{})
 }else resumeMusic()
 return jobs[selected]
}
export function flow(n){
 if(pour)pour.gain.setTargetAtTime(Math.min(.45,n/600),ctx.currentTime,.045)
}

const cues=new Map()
let nextSpark=0
function play(key,seconds,write){
 if(!ctx||!volume.gain.value||ctx.state!=='running')return
 if(!cues.has(key)){
  const s=studio(seconds,818)
  write(s)
  // A gentle saturation rounds off overlapping attacks.
  for(const data of [s.left,s.right])for(let i=0;i<data.length;i++)data[i]=Math.tanh(data[i])
  cues.set(key,s.buffer)
 }
 const source=ctx.createBufferSource()
 source.buffer=cues.get(key)
 source.connect(volume);source.start(ctx.currentTime)
}
export function tap(){
 play('tap',.16,s=>{
  s.mode(0,239,.023,.62,0,.001,96)
  s.mode(0,690,.009,.22,-.12,.0006)
  s.air(0,.054,.68,.15,.79,.11,.03)
 })
}
export function sfx(type){
 switch(type){
  case 'ice':
   play(type,.83,s=>{
    s.air(0,.105,.93,0,.99,.18,.013)
    for(let i=0;i<10;i++){
     const at=i*i*.0031,pan=.83*s.noise()
     s.air(at,.033,.64,pan,.86,.38,.03)
     s.bell(at,1660+154*i+110*s.noise(),.062+.007*i,.12,pan)
    }
   })
   break
  case 'spark':
   if(!ctx||!volume.gain.value||ctx.state!=='running'||ctx.currentTime<nextSpark)return
   nextSpark=ctx.currentTime+.16
   play(type,.46,s=>{
    s.bell(0,hz(90),.071,.16,-.46)
    s.bell(.046,hz(97),.061,.11,.48)
   })
   break
  case 'magnet':
   play(type,.85,s=>{
    s.mode(0,98,.22,.53,0,.044)
    s.mode(0,196,.18,.32,-.36,.03,774)
    s.mode(.012,201,.18,.26,.36,.055,796)
    s.bell(.32,392,.1,.19,.2)
   })
   break
  case 'vortex':
   play(type,1.08,s=>{
    for(let i=0;i<6;i++)s.air(i*.116,.4,.92,i%2 ? .86 : -.86,.13,.95,.46)
    s.mode(0,315,.22,.26,0,.16,42)
    s.mode(.52,127,.089,.42,0,.025,37)
   })
   break
  case 'leveler':
   play(type,.87,s=>{
    for(let i=0;i<4;i++){
     const at=i*.148
     s.mode(at,94-i*6,.071,.71,0,.006,39)
     s.mode(at,184-i*12,.05,.33,.15,.005,81)
     s.air(at,.27,.64,i%2 ? .45 : -.45,.46,.06,.063)
    }
   })
 }
}
export function chord(combo=1){
 const tier=Math.min(4,Math.max(1,combo))
 const steps=[0,7,14,16,19,24]
 play(tier,.84+tier*.35,s=>{
  const root=[0,50,55,57,62][tier]
  s.mode(0,117,.096,.72,0,.004,38)
  s.mode(0,hz(root-12),.19,.39,0,.012)
  s.air(0,.13,.47,0,.43,.09,.05)
  for(let i=0;i<2+tier;i++){
   const f=hz(root+steps[i]),pan=i%2 ? .48 : -.48
   s.bell(.018+i*.069,f,.22+.042*tier,.31,pan)
   s.mode(.063+i*.069,f*1.004,.19+.042*tier,.145,-pan,.03)
  }
  if(tier>=3){
   for(let i=0;i<(tier===4?12:7);i++){
    const at=.25+i*.061,f=hz(root+12+steps[i%6])
    s.mode(at,f,.28,.109,.81*Math.sin(i*1.7),.058)
    s.mode(at,f*2.003,.18,.052,-.77*Math.sin(i*1.7),.028)
   }
  }
 })
}
