import test from 'node:test'
import assert from 'node:assert/strict'
import {resume,sound,audioRunning} from '../engine/audio.js'

// Record the PCM actually sent to the audio device, without using a loudspeaker.
const played=[]
let instances=0,context
class Context {
  constructor(){instances++;context=this;this.state='running';this.currentTime=1;this.destination={}}
  createBuffer(channels,n,rate){
    const samples=Array.from({length:channels},()=>new Float32Array(n))
    return {numberOfChannels:channels,duration:n/rate,sampleRate:rate,getChannelData:i=>samples[i]}
  }
  createBufferSource(){
    return {
      connect(to){this.to=to},start(){played.push(this)},
      stop(){this.stopped=true;this.onended?.()}
    }
  }
  createGain(){
    const gain={ramps:[],value:1,setValueAtTime(x){this.value=x},linearRampToValueAtTime(x){this.ramps.push(x);this.value=x},cancelScheduledValues(){}}
    return {gain,connect(to){this.to=to}}
  }
  async suspend(){this.state='suspended'}
  async resume(){this.state='running'}
}
function verify(source){
  const {buffer,to}=source
  assert.ok(to===context.destination||to.to===context.destination)
  let energy=0
  for(let channel=0;channel<buffer.numberOfChannels;channel++){
    let peak=0,total=0
    const data=buffer.getChannelData(channel)
    for(const v of data){
      peak=Math.max(peak,Math.abs(v))
      total+=v*v
    }
    const rms=Math.sqrt(total/data.length)
    if(source.loop){
      console.log('bed',buffer.duration,'s channel',channel,'RMS',rms,'peak',peak)
      assert.ok(rms>=.04&&rms<=.14,`bed channel ${channel} rms ${rms}`)
      assert.ok(peak>=.35&&peak<=.60,`bed channel ${channel} peak ${peak}`)
      assert.ok(Math.abs(data[0]-data.at(-1))<.02,'seamless loop wrap')
    }else{
      assert.ok(Number.isFinite(rms)&&rms>.001&&peak>.01&&peak<=.99,`channel ${channel} rms ${rms} peak ${peak}`)
      assert.ok(Math.abs(data[0]-data.at(-1))<.01,'no discontinuity at the ends')
    }
    energy+=total
  }
  return energy
}
test('independent ambient session, continuous loop, pause, resume and one-shot cancellation',async()=>{
  globalThis.window={AudioContext:Context,navigator:{audioSession:{}}}
  try{
    await resume(false,false)
    assert.equal(instances,0)
    window.navigator.userActivation={hasBeenActive:false}

    const starting=resume(false,true)
    await resume(false,false)
    await starting
    assert.equal(played.length,0,'pausing during synthesis should cancel pending playback')
    await resume(false,true)
    assert.equal(window.navigator.audioSession.type,'ambient')
    const bed=played[0]
    assert.equal(bed.loop,true)
    assert.equal(bed.buffer.numberOfChannels,2)
    assert.equal(bed.buffer.duration,51.2)
    const l=bed.buffer.getChannelData(0),r=bed.buffer.getChannelData(1)
    let side=0
    for(let i=0;i<l.length;i++)side+=(l[i]-r[i])**2
    assert.ok(Math.sqrt(side/l.length)>.001,'stereo spread')
    verify(bed)
    sound('click')
    await resume(true,true)
    assert.equal(played.length,1)
    sound('screw')
    assert.equal(played.length,2)
    verify(played[1])
    await resume(false,false)
    assert.equal(context.state,'suspended')
    assert.equal(audioRunning(),false)
    assert.equal(played[1].stopped,true)
    assert.equal(bed.to.gain.value,0)
    await resume(true,true)
    assert.equal(bed.to.gain.value,1)
    assert.equal(audioRunning(),true)
    assert.equal(played.length,2,'a visibility pause must not restart the score')
    assert.equal(context.state,'running')
    await resume(true,false)
    assert.equal(context.state,'running')
    assert.ok(bed.stopped||bed.to.gain.value===0)
    assert.equal(instances,1)
    const unique=new Set()
    for(const device of ['cassette','camera','torch','fan','clock','radio','musicbox','turntable','handheld','pager']){
      const before=played.length
      sound('alive',device)
      assert.equal(played.length,before+1)
      const output=played.at(-1)
      assert.ok(!output.loop)
      unique.add(verify(output))
      if(device==='cassette')assert.ok(Math.abs(output.buffer.duration-4)<.4)
      output.onended()
    }
    assert.equal(unique.size,10)
    const tools=new Set()
    for(const tool of ['click','fail','brush','solder','tweezers','parts','cover','flip','clink']){
      const before=played.length
      sound(tool)
      assert.equal(played.length,before+1)
      tools.add(verify(played.at(-1)))
    }
    assert.equal(tools.size,9,'no click fallbacks')
    await resume(false,true)
    assert.equal(played.at(-1).loop,true)
    assert.equal(played.at(-1).buffer,bed.buffer)
    await resume(false,false)
  }finally{delete globalThis.window}
})

test('cold start without user activation plays once and restores an interrupted loop',async t=>{
  played.length=0
  globalThis.window={AudioContext:Context,navigator:{userActivation:{hasBeenActive:false}}}
  t.after(()=>{delete globalThis.window})
  const audio=await import('../engine/audio.js?cold')
  await audio.resume(true,true)
  assert.equal(played.length,1)
  const bed=played[0]
  assert.equal(bed.loop,true)
  verify(bed)
  audio.sound('alive','radio')
  assert.deepEqual(bed.to.gain.ramps,[.18,1])
  played.at(-1).onended()
  context.state='interrupted'
  assert.equal(audio.audioRunning(),false)
  bed.to.gain.value=0
  await audio.resume(true,true)
  assert.equal(context.state,'running')
  assert.equal(bed.to.gain.value,1)
  assert.equal(audio.audioRunning(),true)
  assert.equal(played.filter(s=>s.loop).length,1)
})

test('suspension during composition waits for running, including a rejected resume',async t=>{
  played.length=0
  globalThis.window={AudioContext:Context}
  t.after(()=>{delete globalThis.window})
  const audio=await import('../engine/audio.js?blocked')
  const starting=audio.resume(true,true)
  context.state='suspended'
  await starting
  assert.equal(played.length,0)
  context.resume=async()=>{throw Error('gesture required')}
  await audio.resume(true,true)
  assert.equal(played.length,0)
  context.state='running'
  await context.onstatechange()
  await context.onstatechange()
  assert.equal(played.length,1)
  verify(played[0])
  assert.equal(played[0].loop,true)
})

test('a first tool tap can play while the 16-bar arrangement is still baking',async t=>{
  played.length=0
  globalThis.window={AudioContext:Context,navigator:{userActivation:{hasBeenActive:false}}}
  t.after(()=>{delete globalThis.window})
  const audio=await import('../engine/audio.js?early-tap')
  const starting=audio.resume(true,true)
  await new Promise(resolve=>setTimeout(resolve,0))
  assert.equal(audio.audioRunning(),false)
  audio.sound('clink')
  assert.equal(played.length,1)
  assert.equal(played[0].buffer.duration,.32)
  verify(played[0])
  await starting
  assert.equal(played.length,2)
  assert.equal(played[1].loop,true)
  assert.equal(audio.audioRunning(),true)
})
