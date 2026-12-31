import {guns,dist} from '../core/combat.js'
import {circle,ray} from './vision.js'

export const shockRings=id=>id==='barrett'?10:id==='awm'?6:id==='sr'?5:0

// Sweep the whole segment including its end points. The initial, in-barrel
// segment prevents shooting through cover when standing flush against it.
export function trace(g,b,dx,dy,source,d){
 let target,hit=false
 for(const cover of g.map.blocks){
  const entry=ray(b,dx,dy,cover)
  if(entry<=d){d=entry;hit=true}
 }
 for(const u of [g.p,...g.enemies,...g.map.barrels]){
  if(b.hitSet?.has(u)||u.dead||u.hp<=0||source.team===u.team)continue
  const entry=circle(b,dx,dy,u,u.type==='boss'?25:18)
  if(entry<d||entry===d&&!hit){d=entry;target=u;hit=true}
 }
 return {d,target,hit}
}
export function travel(g,b,step){
 const {dx,dy,source,id}=b,w=b.stats??guns[id]
 const {d,target,hit}=trace(g,b,dx,dy,source,Math.min(step,b.left))
 const before=b.start-b.left
 b.x+=dx*d;b.y+=dy*d;b.left-=d
 if(shockRings(id)&&before>=0){
  // Spawn on passage only. A terminated projectile never leaves rings behind cover.
  for(let i=0;i<shockRings(id);i++){
   const lag=before+d-(12+i*102)
   if(lag>=0&&lag<d)g.effect('mach',{x:b.x-dx*lag,y:b.y-dy*lag},.29,{a:b.a,id})
  }
 }
 if(!hit)return b.left>0
 g.effect('impact',b,.43,{a:b.a,id,hard:target?.team===undefined})
 const perks=source===g.p&&g.augments
 if(target?.team!==undefined){
  const me=source===g.p
  // All pellets carry their firing-time bonuses, even after a swap or expiry.
  const roll=me?Math.random():1,optic=w.critChance??0
  const base=id==='sr'||id==='m870'&&dist(b,source)<155?.35:.15
  const exposed=target.exposedUntil>g.clock+1e-9?.5:0
  let mult=b.ambush||b.deadeye?2:roll<optic?1.5:me&&roll<optic+base+exposed+(w.critBonus??0)?2:1
  if(me&&mult>1)mult+=w.critMultAdd??0
  if(b.hawk&&mult>1)mult*=1.2
  const raw=me?Math.round(w.damage*mult):b.sniper?w.damage:source.type==='boss'?16:source.type==='elite'?15:source.type==='rival'?14:source.index===0?9:11
  // Centerline hits qualify for helmet protection. Enemy base damage stays unchanged.
  const headshot=target===g.p&&g.save?.helmet>0&&Math.abs((target.x-b.x)*dy-(target.y-b.y)*dx)<4
  g.strike(target,raw,b.a,source,Math.min(1,w.penetration+(b.deadeye?.4:0)),mult>1||headshot)
  if(me&&id==='barrett'&&!target.hp){
   b.kills=(b.kills??0)+1
   if(b.kills>=2&&target.type!=='boss')g.banner('一穿多杀','COLLATERAL')
  }
  if(perks?.explosive)g.splash(b,76,Math.round(raw*.3*perks.explosive))
  if(w.pierceThrough&&!perks?.ricochet){
   b.hitSet??=new Set()
   b.hitSet.add(target)
   // Resume at the exact entry point, spending only the unused part of this frame.
   if(b.hitSet.size<3&&b.left>0)return step<=d||travel(g,b,step-d)
  }
 }else{
  g.sparks(b,12,'#ffb245',b.a+Math.PI)
  for(let i=0;i<4;i++)g.effect('dust',b,.24+i*.08,{a:i*1.65})
  g.marks.push({type:'hole',x:b.x,y:b.y,a:b.a})
  if(target){
   target.hp=w.pierceThrough?0:target.hp-Math.round(w.damage)
   if(target.hp<=0)g.explode(target,source)
  }
  if(perks?.explosive)g.splash(b,76,Math.round(w.damage*.3*perks.explosive))
 }
 if(perks?.ricochet&&(!target||target.team!==undefined)&&(b.bounces||0)<perks.ricochet){
  b.hitSet??=new Set()
  if(target)b.hitSet.add(target)
  else{b.x-=dx*.1;b.y-=dy*.1}
  const next=g.nearest(b,260,b.hitSet)
  if(next){
   b.bounces=(b.bounces||0)+1
   b.a=Math.atan2(next.y-b.y,next.x-b.x)
   b.dx=Math.cos(b.a);b.dy=Math.sin(b.a)
   b.left=b.start=260
   b.stats={...w,damage:w.damage*.8}
   g.effect('ring',b,.17,{r:23,color:'#ffe891'})
   return step<=d||travel(g,b,step-d)
  }
 }
 return false
}
