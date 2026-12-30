import * as T from '../../vendor/three.module.min.js'
export const M=32,barrelY=1.15
export const to3=(p,y=0)=>new T.Vector3(p.x/M,y,p.y/M)
export const from3=v=>({x:v.x*M,y:v.z*M})
export const makeCamera=aspect=>new T.PerspectiveCamera(35,aspect,.5,160)
const plane=new T.Plane(new T.Vector3(0,1,0),-barrelY)
const caster=new T.Raycaster()
export function aimPlane(camera,m,w,h){
 caster.setFromCamera({x:2*m.x/w-1,y:1-2*m.y/h},camera)
 return from3(caster.ray.intersectPlane(plane,new T.Vector3()))
}
export function cutaway([,x,y,w,h],p,aim){
 return [p,aim].some(o=>o&&o.x>=x&&o.x<=x+w&&o.y>=y&&o.y<=y+h)
}
