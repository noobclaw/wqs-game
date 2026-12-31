import {assetURL,files} from './assets.js'

const stepTime=60/132/4
const hz=note=>440*2**((note-69)/12)
// Dm, Bb, C, A. The last bar climbs through C# to resolve back to D.
const roots=[38,34,36,33]
const bassOffsets=[0,0,12,0,0,7,0,12,0,0,7,0,12,0,7,12]
const hook=[
 [62,0,0,65,0,0,69,0,67,0,65,0,64,0,62,0],
 [58,0,0,62,0,0,65,0,0,69,0,65,0,62,0,0],
 [60,0,0,64,0,0,67,0,72,0,67,0,64,0,62,0],
 [57,0,61,0,64,0,67,0,69,0,73,0,76,0,73,0]
]
export class AudioDesk{
 constructor(save){
  this.save=save;this.samples={}
  this.intensity=0;this.heat=0;this.step=0
 }
 powerUp(){
  for(const [i,f] of [620,930,1240].entries())this.tone(f,.17,.09,f*1.15,i*.07)
 }
 setIntensity(level){this.intensity=level}
 get silent(){return this.save.muted||globalThis.document?.hidden}
 start(){
  const Context=globalThis.AudioContext||globalThis.webkitAudioContext
  if(!Context)return
  if(this.ctx){
   if(this.ctx.state==='suspended'&&!globalThis.document?.hidden)this.ctx.resume().catch(()=>{})
   return
  }
  const c=this.ctx=new Context()
  if(c.state==='suspended')c.resume().catch(()=>{})
  const limiter=c.createDynamicsCompressor()
  limiter.threshold.value=-8;limiter.knee.value=5;limiter.ratio.value=16
  limiter.attack.value=.003;limiter.release.value=.14
  this.master=c.createGain()
  limiter.connect(this.master);this.master.connect(c.destination)
  this.fx=c.createGain();this.music=c.createGain()
  this.fx.connect(limiter);this.music.connect(limiter)
  this.fx.gain.value=this.music.gain.value=0
  this.mix()
  globalThis.document?.addEventListener('visibilitychange',()=>this.mix())

  this.noise=c.createBuffer(1,c.sampleRate,c.sampleRate)
  const data=this.noise.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=2*Math.random()-1
  this.drive=c.createWaveShaper()
  this.drive.curve=Float32Array.from({length:1025},(_,i)=>.65*Math.tanh(2.1*(i/512-1)))
  this.drive.oversample='2x';this.drive.connect(this.music)
  // A single, dark dotted-eighth reflection leaves space for weapon cues.
  this.echo=c.createDelay()
  this.echo.delayTime.value=3*stepTime
  const send=c.createGain()
  send.gain.value=.19
  this.echo.connect(this.filter('lowpass',1850,.6,send))
  send.connect(this.music)
  for(const k in files)if(!files[k].endsWith('.png')){
   fetch(assetURL(k)).then(r=>r.arrayBuffer()).then(b=>c.decodeAudioData(b)).then(buf=>{
    const data=buf.getChannelData(0)
    let i=0
    while(i<data.length&&Math.abs(data[i])<.03)i++
    this.samples[k]={buf,offset:Math.max(0,(i-160)/buf.sampleRate)}
   }).catch(()=>{}) // Older browsers may lack Ogg decoding. Synth transients still play.
  }
  this.schedule()
  setInterval(()=>this.schedule(),25)
 }
 mix(){
  if(!this.ctx)return
  const t=this.ctx.currentTime
  // The final gate also silences queued notes, delay tails and compressor latency.
  this.master.gain.value=this.silent?0:1
  for(const [bus,volume] of [[this.fx,this.save.sfx],[this.music,1.24*this.save.music]]){
   bus.gain.cancelScheduledValues(t)
   if(!volume||this.silent)bus.gain.setValueAtTime(0,t)
   else bus.gain.setTargetAtTime(volume,t,.015)
  }
 }
 schedule(){
  const c=this.ctx
  if(!c||c.state!=='running'||this.silent||!this.save.music)return
  const now=c.currentTime
  if(this.next==null)this.next=now+.015
  if(this.next<now){
   // Skip missed subdivisions after a hidden tab or a long render frame.
   const missed=Math.ceil((now-this.next)/stepTime)
   this.next+=missed*stepTime;this.step=(this.step+missed)%64
  }
  while(this.next<now+.12){
   this.scheduleStep(this.step,this.next)
   this.next+=stepTime;this.step=(this.step+1)%64
  }
 }
 filter(type,hz,q,out){
  const f=this.ctx.createBiquadFilter()
  f.type=type;f.frequency.value=hz;f.Q.value=q
  f.connect(out)
  return f
 }
 envelope(out,t,d,peak,attack=.002,hold=0){
  const gain=this.ctx.createGain(),a=gain.gain
  a.setValueAtTime(0,t);a.linearRampToValueAtTime(peak,t+attack)
  if(hold)a.linearRampToValueAtTime(peak*.72,t+hold)
  a.exponentialRampToValueAtTime(.0001,t+d)
  gain.connect(out)
  return gain
 }
 osc(out,type,f,t,d,to=f,sweep=d){
  const o=this.ctx.createOscillator()
  o.type=type;o.frequency.setValueAtTime(f,t)
  if(to!==f)o.frequency.exponentialRampToValueAtTime(to,t+sweep)
  o.connect(out);o.start(t);o.stop(t+d)
 }
 hiss(out,t,d,v,type,freq,q=.8){
  const src=this.ctx.createBufferSource()
  src.buffer=this.noise
  src.connect(this.filter(type,freq,q,this.envelope(out,t,d,v)))
  src.start(t,Math.random()*(1-d),d)
 }
 scheduleStep(step,t){
  const bar=step>>4,i=step%16,lobby=this.intensity===0,combat=this.intensity===2
  const heat=this.heat=combat?1:lobby?0:Math.max(0,this.heat-.1)
  const kick=i%(lobby?8:4)===0||combat&&i===14
  if(kick){
   const level=lobby ? .36 : i===14 ? .48 : .64+heat*.1
   this.osc(this.envelope(this.drive,t,.27,level,.002,.056),'sine',155,t,.27,42,.085)
   this.hiss(this.music,t,.021,.09,'bandpass',3400)
  }
  if(!lobby&&i%8===4){
   this.osc(this.envelope(this.music,t,.16,.29),'triangle',210,t,.16,142,.08)
   this.hiss(this.music,t,.19,.44,'bandpass',2350,.87)
   this.hiss(this.music,t+.012,.125,.23,'bandpass',4200,1.4)
  }
  if(!lobby||i%2===0){
   const open=!lobby&&(i===14||combat&&i===6)
   const accent=i%4===2
   const v=(accent ? .145 : i%2 ? .055 : .081)*(lobby ? .48 : 1+heat*.28)
   this.hiss(this.music,t,open ? .19 : accent ? .075 : .039,v,'highpass',8500)
  }
  if(!lobby&&(i===7||i===15&&bar%2===1)){
   this.hiss(this.music,t,.086,.2,'bandpass',3800,9)
   this.osc(this.envelope(this.music,t,.064,.045),'triangle',1660,t,.064,1450)
  }
  if(!lobby||i%2===0)this.bass(t,roots[bar]+bassOffsets[i],kick,lobby)
  const note=hook[bar][i]
  if(note&&(!lobby||i===0||i===6||i===12))this.lead(t,note,i,lobby)
 }
 bass(t,note,kick,lobby){
  const f=hz(note),d=lobby ? .198 : .108
  const gain=this.envelope(this.music,t,d,kick ? .067 : lobby ? .092 : .129,kick ? .023 : .004,d*.58)
  const lp=this.filter('lowpass',220,4.5,gain)
  lp.frequency.setValueAtTime(220,t)
  lp.frequency.exponentialRampToValueAtTime(lobby?510:1100,t+.023)
  lp.frequency.exponentialRampToValueAtTime(260,t+d)
  this.osc(lp,'sawtooth',f,t,d)
  this.osc(lp,'square',f/2,t,d)
 }
 lead(t,note,i,lobby){
  const d=(lobby?3.6:i===0||i===3?2.65:1.72)*stepTime
  const gain=this.envelope(this.music,t,d,lobby ? .035 : .067+.035*this.heat,.014,d*.56)
  gain.connect(this.echo)
  const lp=this.filter('lowpass',720,1.6,gain)
  lp.frequency.setValueAtTime(720,t)
  lp.frequency.exponentialRampToValueAtTime(lobby?1210:2300+2300*this.heat,t+.035)
  lp.frequency.exponentialRampToValueAtTime(800,t+d)
  const f=hz(note)
  this.osc(lp,'sawtooth',f*.996,t,d)
  this.osc(lp,'sawtooth',f*1.004,t,d)
 }
 emp(){
  if(!this.ctx||this.silent)return
  this.tone(1840,.38,.17,57)
  this.tone(140,.66,.35,32)
  for(let i=0;i<7;i++)this.hiss(this.fx,this.ctx.currentTime+i*.052,.04,.34,'bandpass',6200-i*730,1.5)
 }
 flyover(){
  if(!this.ctx||this.silent)return
  this.tone(78,1.6,.21,255)
  this.tone(255,1.2,.23,49,1.25)
  for(let i=0;i<7;i++)this.hiss(this.fx,this.ctx.currentTime+i*.29,.76,.58-Math.abs(3-i)*.14,'lowpass',3400-Math.abs(3-i)*890)
 }
 inject(){
  if(!this.ctx||this.silent)return
  this.hiss(this.fx,this.ctx.currentTime,.23,.26,'highpass',3400)
  this.tone(510,.14,.105,880,.025)
  this.tone(1046,.3,.115,1318,.116)
 }
 tone(f,d,v,to=f,delay=0){
  if(!this.ctx||this.silent)return
  const t=this.ctx.currentTime+delay
  this.osc(this.envelope(this.fx,t,d,v,.007),'sine',f,t,d,to)
 }
 play(k,v=.6,rate=1,length=2){
  const sample=this.samples[k]
  if(!sample||this.silent)return
  const c=this.ctx,s=c.createBufferSource(),g=c.createGain()
  s.buffer=sample.buf;s.playbackRate.value=rate;g.gain.value=v
  s.connect(g);g.connect(this.fx)
  g.gain.setTargetAtTime(0,c.currentTime+length*.68,length*.09)
  s.start(0,sample.offset);s.stop(c.currentTime+length)
 }
 shot(id,v){
  const suppressed={mp7:1.52,val:1.09,vss:.87}[id]
  if(suppressed){
   const pitch=suppressed*(.98+Math.random()*.04)
   this.play('shot_01',.16*v,pitch,.065)
   this.tone(245*pitch,.1,.22*v,58)
   this.play('singlebullet1',.14*v,1.35*pitch,.09)
   return
  }
  const extra={
   deagle:['shot_01',.84,.68],p90:['shot_01',1.41,.24],vector:['ak47',1.51,.3],
   ak12:['ak47',.94,.58],scar:['ak47',.86,.7],saiga:['shot_02',.82,.78],
   m249:['ak47',1.09,.54],awm:['shot_02',.65,1],
   glock18:['shot_01',1.32,.27],revolver:['shot_02',.74,.96],hk416:['ak47',1.14,.59],
   aa12:['shot_02',.93,.81],pkp:['ak47',.78,.76],barrett:['shot_02',.56,1.15]
  }[id]
  if(extra){
   const [sample,pitch,bass]=extra,speed=pitch*(.97+Math.random()*.06)
   this.play(sample,.66*v,speed,pitch>1?.14:.28)
   this.tone(165*speed,.12+bass*.24,bass*v,32)
   if(bass>.65)this.play('bang_03',.42*v,speed,.5)
   if(id==='barrett')this.play('cannon_03',.68*v,.59,1.02)
   if(id==='awm')this.play('cannon_03',.4*v,.72,.78)
   return
  }
  const speed={mp5:1.36,m9:1.18,m4:1,m870:.72,sr:.79}[id]*(.97+Math.random()*.06)
  this.play(id==='m9'?'shot_01':id==='m870'?'shot_02':'ak47',.68*v,speed,id==='mp5'?.12:.24)
  if(id==='sr'||id==='m870')this.play('bang_03',v*.6,speed,.58)
  const bass={sr:1,m870:.85,m9:.32,mp5:.26,m4:.52}[id]
  this.tone(165*speed,.12+bass*.24,bass*v,32)
  if(id==='sr')this.play('cannon_03',.33*v,.8,.7)
  if(id==='m4')this.play('shot_01',.22*v,1.18,.13)
 }
 slash(id){
  if(!this.ctx||this.silent)return
  const plasma=id==='plasma',pitch=({knife:1550,machete:860,katana:2030,plasma:720})[id]
  this.hiss(this.fx,this.ctx.currentTime,.21,.48,'bandpass',pitch,1.6)
  this.tone(pitch,.16,.085,plasma?94:pitch*.61)
  this.tone(pitch*1.7,.19,.05,plasma?2600:pitch*1.64,.037)
 }
 streakSound(n){
  const start=360+78*n
  for(let i=0;i<n;i++)this.tone(start*(1+i*.25),.17,.075,start*(1.15+i*.25),i*.055)
 }
 heart(){this.tone(95,.26,.42,42);this.tone(74,.21,.29,39,.2)}
 tick(progress=0){
  const pitch=740+progress*1240
  this.tone(pitch,.044,.075+progress*.04,pitch*.54)
 }
 gold(){[82.41,329.63,493.88,659.25,987.77].forEach((f,i)=>this.tone(f,1.7,.32/(i+1),f,i*.075))}
 alarm(){this.tone(480,.47,.16,930);this.tone(930,.27,.13,480,.45)}
}
