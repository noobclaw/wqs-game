let ctx
export function resume(enabled){
  if(!enabled)return ctx?.suspend()
  if(!window.AudioContext&&!window.webkitAudioContext)return
  if(!ctx)ctx=new (window.AudioContext||window.webkitAudioContext)()
  if(ctx.state==='suspended')ctx.resume().catch(()=>{})
}
export function sound(action,id){
  if(!ctx||ctx.state==='closed')return
  const tone=(freq,delay,length,gain=.09,shape='sine')=>{
    const start=ctx.currentTime+delay,vol=ctx.createGain()
    let source
    if(!freq){
      source=ctx.createBufferSource()
      const b=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*length),ctx.sampleRate)
      const data=b.getChannelData(0)
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
      source.buffer=b
    }else{
      source=ctx.createOscillator();source.type=shape;source.frequency.value=freq
    }
    vol.gain.setValueAtTime(gain,start);vol.gain.exponentialRampToValueAtTime(.0001,start+length)
    source.connect(vol).connect(ctx.destination);source.start(start);source.stop(start+length)
  }
  if(action==='screw'){
    for(let k=0;k<6;k++)tone(760+130*k,k*.037,.045,.055,'triangle')
    tone(2350,.34,.25);tone(3840,.345,.12,.04)
  }else if(action==='brush'||action==='solder'){
    for(let i=0;i<5;i++)tone(0,i*.053,action==='brush'?.15:.076,.065)
    if(action==='solder')tone(3900,.2,.14,.016)
  }else if(action==='alive'){
    if(id==='clock')for(let k=0;k<6;k++)tone(k%2?1410:1100,.12*k,.57)
    if(id==='camera'){tone(0,0,.07,.22);tone(0,.12,.15,.18)}
    if(id==='fan')tone(0,.07,2,.056)
    const root={cassette:220,torch:330,radio:196,fan:165,camera:262,clock:294}[id]
    for(const r of [1,1.25,1.5,2])tone(root*r,.07,1.5,.067,'triangle')
  }else if(action==='fail')tone(83,0,.57,.07,'sawtooth')
  else{tone(0,0,.065);tone(550,0,.1,.09,'triangle')}
}
