import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {readFileSync} from 'node:fs'
const listeners={},gains=[]
let audio,hits=0
function addEventListener(name,fn,capture){listeners[name]={fn,capture}}
class Context{
  constructor(){audio=this;this.state='suspended'}
  createGain(){
    const gain={setValueAtTime(v){this.initial=this.value=v},setTargetAtTime(v){this.value=v}}
    gains.push(gain)
    return {connect(){},gain}
  }
  createBuffer(_,n){return {getChannelData:()=>new Float32Array(n)}}
  createBufferSource(){return {connect(){},start(){hits++}}}
  async suspend(){this.state='suspended'}
  async resume(){this.state='running'}
}
const env={window:{AudioContext:Context,addEventListener},document:{hidden:false,addEventListener},AudioContext:Context,setTimeout(){}}
runInNewContext(readFileSync(new URL('../web/audio.js',import.meta.url),'utf8'),env)
env.Hearth.boot({music:36,sound:62})
assert.equal(audio.state,'running')
assert.deepEqual(gains.map(g=>g.initial),[.36,.62])
env.Hearth.volume({music:0,sound:62})
assert.deepEqual(gains.map(g=>g.value),[0,.62])
env.Hearth.volume({music:0,sound:0})
gains[1].value=1
env.Hearth.sound('tap')
assert.equal(hits,0)
env.Hearth.volume({music:0,sound:70})
gains[1].value=0
env.Hearth.sound('tap')
assert.equal(hits,1)
for(const name of ['pointerdown','touchstart','touchend','click']){
  assert.equal(listeners[name].capture,true)
  env.document.hidden=true;listeners.visibilitychange.fn()
  audio.onstatechange()
  assert.equal(audio.state,'suspended')
  env.document.hidden=false;listeners.visibilitychange.fn()
  assert.equal(audio.state,'running')
  audio.state='interrupted';listeners[name].fn()
  assert.equal(audio.state,'running')
}
listeners.pagehide.fn()
assert.equal(audio.state,'suspended')
listeners.pageshow.fn()
assert.equal(audio.state,'running')
console.log('Web Audio lifecycle mock passed')
