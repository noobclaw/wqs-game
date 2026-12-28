import test from 'node:test'
import assert from 'node:assert/strict'
import {resume,sound} from '../engine/audio.js'

// Record the PCM actually sent to the audio device, without using a loudspeaker.
const played=[]
let instances=0,context
class Context {
  constructor(){instances++;context=this;this.state='running';this.currentTime=1;this.destination={}}
  createBuffer(channels,n,rate){
    assert.equal(channels,1)
    const samples=new Float32Array(n)
    return {duration:n/rate,sampleRate:rate,getChannelData:()=>samples}
  }
  createBufferSource(){
    return {
      connect(to){this.to=to},start(){played.push(this)},
      stop(){this.stopped=true;this.onended?.()}
    }
  }
  createGain(){
    const gain={value:1,setValueAtTime(x){this.value=x},linearRampToValueAtTime(x){this.value=x},cancelScheduledValues(){}}
    return {gain,connect(to){this.to=to}}
  }
  async suspend(){this.state='suspended'}
  async resume(){this.state='running'}
}
function verify(source){
  const {buffer,to}=source
  assert.ok(to===context.destination||to.to===context.destination)
  let peak=0,total=0
  const data=buffer.getChannelData(0)
  for(const v of data){
    peak=Math.max(peak,Math.abs(v))
    total+=v*v
  }
  assert.ok(peak>.01&&peak<1,'finite, audible signal with headroom')
  assert.ok(Math.abs(data[0]-data.at(-1))<.01,'no discontinuity at the ends')
  return total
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
    assert.ok(bed.buffer.duration>=20)
    verify(bed)
    sound('click')
    await resume(true,true)
    assert.equal(played.length,1)
    sound('screw')
    assert.equal(played.length,2)
    verify(played[1])
    await resume(false,false)
    assert.equal(context.state,'suspended')
    assert.equal(played[1].stopped,true)
    assert.equal(bed.to.gain.value,0)
    await resume(true,true)
    assert.equal(bed.to.gain.value,1)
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
    for(const tool of ['click','fail','brush','solder','tweezers','parts','cover']){
      const before=played.length
      sound(tool)
      assert.equal(played.length,before+1)
      verify(played.at(-1))
    }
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
  context.state='interrupted'
  bed.to.gain.value=0
  await audio.resume(true,true)
  assert.equal(context.state,'running')
  assert.equal(bed.to.gain.value,1)
  assert.equal(played.length,1)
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
