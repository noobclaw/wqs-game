import {maps} from './maps.js'
export const W=2560,H=1920
export {maps,mapList,world} from './maps.js'
export const {spawn,lever}=maps.dam
export const sites=maps.dam.sites.map(site=>[...site])
// Only movement uses the shoreline. Vision and projectiles query solid cover.
// Extend decks onto the banks so the whole operator fits during the transition.
function submerged(map,x,y,r){
 if(!map.water?.some(([a,b,w,h])=>x+r>a&&x-r<a+w&&y+r>b&&y-r<b+h))return false
 return !map.bridges.some(([a,b,w,h])=>w>h?
  x>=a-r&&x<=a+w+r&&y>=b+r&&y<=b+h-r:
  y>=b-r&&y<=b+h+r&&x>=a+r&&x<=a+w-r)
}
export function blocked(map,x,y,r=17){
 return x<r||y<r||x>W-r||y>H-r||submerged(map,x,y,r)||map.blocks.some(b=>Math.abs(x-b.x)<b.w/2+r&&Math.abs(y-b.y)<b.h/2+r)||
 map.barrels.some(b=>!b.dead&&Math.hypot(x-b.x,y-b.y)<r+18)
}
export function slide(map,u,dx,dy){
 if(!blocked(map,u.x+dx,u.y))u.x+=dx
 if(!blocked(map,u.x,u.y+dy))u.y+=dy
}
