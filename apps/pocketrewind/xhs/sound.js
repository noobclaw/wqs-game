const music=document.querySelector('#music')
const pools={}, last={}, slots=[music]
let enabled=false, wanted=false, gesture=false, pending=false
for(const name of ['screw','click','brush','solder','cover','calibrate','fail','alive']){
  const group=pools[name]=[]
  for(let n=0;n<(['screw','click','brush'].includes(name)?2:1);n++){
    const a=document.createElement('audio')
    a.preload='auto'
    a.setAttribute('playsinline','')
    a.src='./audio/'+name+'.mp3'
    group.push(a);slots.push(a);document.body.appendChild(a)
  }
}
function attempt(){
  if(!gesture||!wanted||document.hidden||pending||!music.paused)return
  pending=true
  try{
    Promise.resolve(music.play()).then(()=>{pending=false;if(!wanted)music.pause()},()=>{pending=false})
  }catch(e){pending=false}
}
export function resume(sfx,bgm){
  enabled=sfx;wanted=bgm
  if(!sfx)slots.slice(1).forEach(a=>a.pause())
  if(!bgm)music.pause()
  else attempt()
}
for(const event of ['touchstart','touchend','pointerdown','click','keydown']){
  document.addEventListener(event,()=>{
    gesture=true
    attempt()
    if(!enabled||document.hidden)return
    slots.slice(1).forEach(a=>{
      if(a.readyToPlay||a.warming||!a.paused)return
      a.warming=true;a.muted=true
      const finish=ok=>{
        a.readyToPlay=ok;a.warming=false
        if(a.muted){a.pause();a.currentTime=0;a.muted=false}
      }
      try{Promise.resolve(a.play()).then(()=>finish(true),()=>finish(false))}catch(e){finish(false)}
    })
  },true)
}
export function sound(key){
  const name=pools[key]?key:key==='flip'?'cover':'click'
  if(!enabled||document.hidden||performance.now()-(last[name]||-500)<42)return
  last[name]=performance.now()
  const group=pools[name],a=group.shift()
  group.push(a)
  try{
    a.muted=false;a.currentTime=0
    a.playbackRate=name==='alive'?1:.97+.06*Math.random()
    Promise.resolve(a.play()).then(()=>{a.readyToPlay=true},()=>{a.readyToPlay=false})
  }catch(e){}
}
