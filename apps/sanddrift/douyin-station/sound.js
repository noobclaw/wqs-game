const files=['coast','wind','tap','sand','clear','aurora','ice','win']
export function soundBank(s){
 const bank={},cursor={}
 let current=null, visible=false
 function player(key){
  const a=new Audio('audio/'+key+'.mp3')
  a.loop=key==='coast'||key==='wind'
  a.volume=a.loop ? .34 : .72
  return a
 }
 function play(a){
  const pending=a.play()
  if(pending?.catch)pending.catch(()=>{if(current===a)current=null})
 }
 function sync(show=visible){
  visible=show
  const key=files[s.track]
  const next=visible&&s.sound?(bank[key]??=[player(key)])[0]:null
  if(current!==next){
   current?.pause()
   current=next
   if(next)play(next)
  }
  if(!next)for(const pool of Object.values(bank))for(const a of pool)a.pause()
 }
 function cue(key){
  if(!s.sound||!visible)return
  if(!current)sync()
  if(!bank[key]){
   bank[key]=[player(key),player(key)]
   cursor[key]=0
  }
  const a=bank[key][cursor[key]++%2]
  a.pause()
  a.currentTime=0
  play(a)
 }
 return {sync,cue}
}
