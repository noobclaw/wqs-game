import {dist,angle} from '../core/combat.js'
import {slide,blocked} from '../core/map.js'
import {clear} from './vision.js'
import {bossIntervals,clusterStrike} from '../core/bosses.js'
import {openPoint} from '../core/save.js'
import {maps} from '../core/maps.js'
export function squad(map=maps.dam){
 const diff=(map.stage-1)/14
 const scale=(base,gain)=>base+Math.round(gain*diff)
 const {hp:health,armor:plate,weapon:gun}=map.bossStats
 const advanced=['ak12','p90','scar','saiga','m249','awm']
 if(map.stage>=10)advanced.push('hk416','val','mp7','pkp','aa12')
 let next=map.stage-6
 const stats={
  guard:[scale(68,50),scale(0,45),map.act>=3?'m4':'mp5'],
  elite:[scale(100,75),scale(55,60),'m4'],
  boss:[health,plate,gun],rival:[scale(115,80),scale(65,55),'m4']
 }
 return map.squad.map(({type,x,y,weapon:custom},i)=>{
  const [hp,armor,weapon]=stats[type]
  const upgraded=map.stage>=6&&!custom&&(type==='elite'||type==='rival')?advanced[next++%advanced.length]:null
  return {x,y,type,hp,max:hp,armor,maxArmor:armor,sprite:'enemy_'+type,weapon:custom??upgraded??(type==='guard'&&map.stage===1&&i===0?'m4':weapon),home:{x,y},team:type==='rival'?2:1,level:type==='boss'?3:2,a:Math.PI,cd:(i===0?.55:1)*(1-.16*diff),diff,burst:0,think:0,focus:0,index:i,way:0,scavenged:[]}
 })
}
// Cache the navigation mesh per raid. A blocked patrol can route around compound walls.
function route(map,u,t,reachable=false){
 const index=o=>Math.floor(o.y/32)*80+Math.floor(o.x/32)
 const point=i=>({x:(i%80)*32+16,y:Math.floor(i/80)*32+16})
 if(!map.nav)map.nav=Array.from({length:4800},(_,i)=>{const p=point(i);return !blocked(map,p.x,p.y,18)})
 const start=index(u),goal=index(t),q=[start],prev=new Int32Array(4800).fill(-1)
 prev[start]=start
 let best=start
 for(let k=0;k<q.length;k++){
  const i=q[k]
  if(dist(point(i),t)<dist(point(best),t))best=i
  if(!reachable&&i===goal)break
  for(const j of [i+1,i-1,i+80,i-80])if(map.nav[j]&&prev[j]<0){prev[j]=i;q.push(j)}
 }
 if(reachable)return q.slice(1).map(point)
 const path=[]
 for(let i=best;i!==start;i=prev[i])path.push(point(i))
 return path
}
export function deploymentCells(map){
 return map.deploymentCells??=route(map,map.spawn,map.spawn,true)
}
// Sample connected navigation cells so waves can chase the player across bridges.
export function spawnPoints(map,origin,count,minimum,valid=()=>true){
 // A player can stand in a narrow gap with no adjacent 32px node.
 const cells=origin===map.exits[0]?route(map,origin,origin,true):deploymentCells(map)
 const candidates=cells.filter(p=>dist(p,origin)>=minimum&&valid(p))
 const nearby=candidates.filter(p=>dist(p,origin)<minimum+340)
 const points=[]
 while(points.length<count){
  const pool=nearby.length?nearby:candidates
  if(!pool.length)throw new Error('No reachable spawn in '+map.id)
  const [p]=pool.splice(Math.floor(Math.random()*pool.length),1)
  if(points.every(q=>dist(p,q)>=70))points.push(p)
 }
 return points
}
function escape(g,u,dt){
 const exit=g.map.exits[0]
 if(dist(u,exit)<70){
  u.escaped=true;u.hp=0
  g.notice('黄金运输官已登机逃离','Golden courier escaped via A')
  return
 }
 u.path??=route(g.map,u,exit)
 while(u.path.length&&dist(u,u.path.at(-1))<5)u.path.pop()
 const next=u.path.at(-1)||exit
 u.a=angle(u,next)
 const step=Math.min(dist(u,next),dt*174)
 u.stride=(u.stride||0)+step*.08
 slide(g.map,u,Math.cos(u.a)*step,Math.sin(u.a)*step)
}
export function alert(g,p,range){
 for(const u of g.enemies)if(!u.isDummy&&u.hp&&u!==p&&dist(p,u)<range&&u.team!==p.team){
  // Keep the insertion sentry on watch during distant NPC firefights.
  if(!u.index&&g.clock<6&&p!==g.p&&dist(u,g.p)>415)continue
  u.heard={x:p.x,y:p.y};u.focus=5
 }
}
export function patrol(u,map=maps.dam){
 const loop=map.flanks[u.index%2]
 if(dist(u,loop[u.way])<38)u.way=(u.way+1)%loop.length
 return loop[u.way]
}
function overload(g,u,t){
 u.phase2=true
 if(g.arena)u.bossShield=3.2
 u.armor=Math.min(u.maxArmor+120,u.armor+120)
 g.effect('overload',u,.9)
 g.notice('⚠ ZERO PRIME 进入二阶段过载 · 召唤精锐增援！','⚠ ZERO PRIME · Phase II overload · Elite escorts inbound!')
 g.sound.gold()
 for(const side of [-1,1]){
  const point=openPoint(g.map,u.x+side*78,u.y+38,(x,y)=>!blocked(g.map,x,y)&&
   [g.p,...g.enemies].every(v=>!v.hp||dist({x,y},v)>42))
  const [escort]=squad({...g.map,squad:[{...point,type:'elite'}]})
  g.enemies.push({...escort,index:g.enemies.length,focus:5,heard:{x:t.x,y:t.y}})
 }
 for(const {dx,dy,delay} of clusterStrike)g.hostileStrike(u,{x:t.x+dx,y:t.y+dy},'cluster',delay,95)
}
// Freeze the bearing so a sidestep can dodge the shot. Cover cancels the lock.
export function bossAction(g,u,dt){
 const type=g.bossArchetype,t=u.target
 if(!g.arena&&g.clock<6||!t?.hp||t===g.p&&g.cloak||!clear(g,u,t)){
  u.sniperLock=0
  return false
 }
 if(type==='apex'){
  if(!u.phase2&&u.hp<=.55*u.max)overload(g,u,t)
  return false
 }
 if(u.sniperLock>0){
  u.sniperLock-=dt
  if(u.sniperLock<=1e-9){
   u.sniperLock=0
   g.fire(u,'sr',u.sniperAngle,0,true)
   u.cd=.85
  }
  return true
 }
 const interval=bossIntervals[type]
 if(g.clock+1e-9<(u.nextSpecial??interval))return false
 u.nextSpecial=g.clock+interval
 const a=angle(u,t)
 switch(type){
  case 'juggernaut':
   u.bossShield=3.2
   g.hostileStrike(u,t,'frag',1.1,108)
   break
  case 'marksman':
   u.sniperLock=1;u.a=u.sniperAngle=a
   g.sound.tone(425,1,.1,1280)
   return true
  case 'pyro':
   g.fireZones.push({x:t.x,y:t.y,t:4.5,radius:92,ticks:0,hostile:u})
   g.hostileStrike(u,t,'mortar',1.1,92)
   break
  case 'tech':{
   g.hostileStrike(u,u,'emp',.85,210)
   const side=(u.flankSide=-(u.flankSide||1)),dx=-Math.sin(a)*side,dy=Math.cos(a)*side
   const sign=blocked(g.map,u.x+dx*24,u.y+dy*24)?-1:1
   for(let i=0;i<16;i++)slide(g.map,u,dx*sign*7,dy*sign*7)
   break
  }
 }
 return false
}
export function think(g,u,dt,elapsed=dt){
 if(u.isDummy)return
 if(u.bossShield>0)u.bossShield=Math.max(0,u.bossShield-elapsed)
 if(u.stun>0){
  u.stun=Math.max(0,u.stun-elapsed)
  if(u.stun<1e-9)u.stun=0
  return
 }
 if(u.hvt)return escape(g,u,dt)
 const pace=1-.16*u.diff
 const sniper=u.weapon==='sr'||u.weapon==='awm',pump=u.weapon==='m870'||u.weapon==='saiga',autoShotgun=u.weapon==='aa12'
 const rival=u.type==='rival',boss=u.type==='boss'
 if(u.index===0&&g.clock<6&&dist(u,g.p)>415&&!u.focus)return
 u.cd-=dt;u.think-=dt;u.focus-=dt
 if(boss&&u.hp<130&&!u.smoked){u.smoked=true;g.cloud(u)}
 if(u.think<=0){
  u.think=(.19+Math.random()*.09)*pace
  const old=u.target
  u.target=null
  let min=u.weapon==='sr'?620:pump||autoShotgun?310:rival?470:boss?500:u.index===0?415:380
  for(const t of [g.p,...g.enemies]){
   if(t.team===u.team||!t.hp||t===g.p&&g.cloak>0)continue
   const d=dist(u,t)
   if(d<min&&clear(g,u,t)){min=d;u.target=t}
  }
  if(u.target){
   if(!old)u.cd=Math.max(u.cd,.53*pace)
   u.heard={x:u.target.x,y:u.target.y};u.focus=4
  }
  let goal
  if(u.target){
   const a=angle(u,u.target)+(u.index%2?1:-1)*Math.sign(Math.sin(g.clock*1.4))*(min>265?.42:1.6)
   goal={x:u.x+Math.cos(a)*92,y:u.y+Math.sin(a)*92}
  }else if(g.arena)goal=g.cloak?u.home:g.p
  else if(u.reinforce&&dist(u,g.terminal)>50)goal=g.terminal
  else if(u.focus>0)goal=u.heard
  else if(rival){
   const z=g.map.rivalZone
   const crates=g.map.boxes.filter(b=>!b.opened&&b.type!=='starter'&&b.type!=='corpse'&&
    (!z||b.x>z.x&&b.x<z.x+z.w&&b.y>z.y&&b.y<z.y+z.h))
   goal=crates.sort((a,b)=>dist(u,a)-dist(u,b))[0]||patrol(u,g.map)
   if(dist(u,goal)<50&&goal.g){
    if(g.mode==='knife'&&goal.type==='weapon')g.dropWeapon(goal)
    goal.opened=true;u.scavenged.push(...goal.g.list.splice(0,2))
   }
  }else{
   const phase=g.clock*.55+u.index
   goal={x:u.home.x+Math.cos(phase)*68,y:u.home.y+Math.sin(phase)*60}
  }
  u.goal=goal
  if(!u.target&&dist(u,goal)>68)u.path=route(g.map,u,goal)
  else u.path=[]
 }
 const t=u.target
 if(boss&&bossAction(g,u,elapsed))return
 if(t?.hp&&clear(g,u,t)){
  u.a=angle(u,t)
  if(u.cd<=0){
   const spread=(sniper?.075:boss?.11:rival?.135:.17)*(1-.19*u.diff)*Math.min(1,dist(u,t)/165+.35)
   g.fire(u,u.weapon,u.a,(Math.random()*2-1)*spread)
   u.burst++
   if(sniper||pump){u.cd=sniper?2.1:.96;u.burst=0}
   else if(u.burst>=(boss?3:u.type==='guard'?1:2)){u.cd=boss?.84:rival?.86:1.18;u.burst=0}
   else u.cd=autoShotgun?60/320:.12
   u.cd*=pace
  }
 }

 while(u.path.length&&dist(u,u.path.at(-1))<6)u.path.pop()
 const goal=u.path.at(-1)||u.goal
 if(goal&&dist(u,goal)>4){
  const a=angle(u,goal),speed=dt*(t?42:rival?102+32*u.diff:g.arena||u.reinforce?112:u.focus>0?94:52)
  if(!t)u.a=a
  u.stride=(u.stride||0)+speed*.08
  if((u.nextStep||0)<=g.clock&&dist(g.p,u)<360&&!clear(g,g.p,u)){
   g.effect('noise',u,.69);u.nextStep=g.clock+.65
  }
  slide(g.map,u,Math.cos(a)*speed,Math.sin(a)*speed)
 }
}
