export const exits=[
 {id:'A',x:2290,y:246,hold:6},
 {id:'B',x:2290,y:1680,hold:4},
 {id:'C',x:244,y:244,hold:3}
]
export const newExit=()=>({gate:0,leverPulled:false,dropped:false,id:null,progress:0,alarm:false,done:false})
export function pull(s){s.leverPulled=true;s.gate=50}
export function advance(s,id,dt,confirm=false,zoneList=exits){
 if(s.done)return
 const zone=zoneList.find(z=>z.id===id)
 if(id==='C'&&confirm)s.dropped=true
 const valid=zone&&(id!=='B'||s.gate>0)&&(id!=='C'||s.dropped)
 if(!valid||s.id!==id)s.progress=0
 s.id=valid?id:null
 if(valid){
  s.progress+=id==='B'?Math.min(dt,s.gate):dt
  s.done=s.progress+1e-8>=zone.hold
  if(s.done)s.progress=zone.hold
 }
 s.gate=Math.max(0,s.gate-dt)
 if(id==='B'&&!s.gate&&!s.done){s.id=null;s.progress=0}
 s.alarm=s.id==='A'&&s.progress>=3
}
