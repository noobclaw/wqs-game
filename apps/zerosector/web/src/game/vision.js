import {helmets} from '../core/equipment.js'
import {dist} from '../core/combat.js'
// Slab intersection returns distance along a unit ray. Rectangles use center coordinates.
export function ray(p,dx,dy,b){
 const ix=1/(dx||1e-10),iy=1/(dy||1e-10)
 const x=(b.x-p.x)*ix,y=(b.y-p.y)*iy,w=Math.abs(b.w*ix*.5),h=Math.abs(b.h*iy*.5)
 const near=Math.max(0,x-w,y-h)
 return near<=Math.min(x+w,y+h)?near:Infinity
}
export function circle(p,dx,dy,b,r){
 const x=b.x-p.x,y=b.y-p.y,along=x*dx+y*dy,side=x*dy-y*dx
 if(Math.abs(side)>r)return Infinity
 const half=Math.sqrt(r*r-side*side)
 return along+half<0?Infinity:Math.max(0,along-half)
}
export function clear(g,p,t,smoke=true){
 const x=t.x-p.x,y=t.y-p.y,d=Math.hypot(x,y)
 if(!d)return true
 const dx=x/d,dy=y/d
 return !g.map.blocks.some(b=>b.solid&&ray(p,dx,dy,b)<d)&&
 (!smoke||!g.smoke.some(b=>circle(p,dx,dy,b,b.radius)<d))
}
export const visionScale=g=>1+(helmets[g.save?.helmet]?.vision??0)/100
export const radius=(g,a)=>(390+(g.gun==='sr'?470:310)*Math.max(0,Math.cos(g.p.a-a))**6)*visionScale(g)
export const minimapPing=(g,u)=>u.hp>0&&(u.reveal>g.clock||u.audible>g.clock||
 (g.save?.helmet===5&&dist(g.p,u)<=helmets[5].ping))
