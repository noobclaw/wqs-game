import {images as im} from './assets.js'
export const lime='#d1fc53',mint='#58fbc2',red='#ff755e'
export function path(c,pts,color,width=1,fill=false){
 c.beginPath()
 for(const [x,y] of pts)c.lineTo(x,y)
 if(fill){c.closePath();c.fillStyle=color;c.fill()}
 else{c.strokeStyle=color;c.lineWidth=width;c.stroke()}
}
export function ring(c,x,y,r,color,w=1,a=0,b=2*Math.PI){
 c.beginPath();c.arc(x,y,r,a,b)
 if(w){c.strokeStyle=color;c.lineWidth=w;c.stroke()}
 else{c.fillStyle=color;c.fill()}
}
export function label(c,text,x,y,size,color='#fff',align='center',font='Arial',weight=700){
 c.font=weight+' '+size+'px '+font+', "PingFang SC",sans-serif'
 c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.fillText(text,x,y)
}
export function random(seed){
 return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
}
export function sprite(c,s,x,y,w,h=w,a=0){
 c.save();c.translate(x,y);if(a)c.rotate(a)
 c.drawImage(im[s],-w/2,-h/2,w,h);c.restore()
}
export function shade(c,x,y,r,color){
 const grad=c.createRadialGradient(x,y,0,x,y,r)
 grad.addColorStop(0,color);grad.addColorStop(1,color.slice(0,7)+'00')
 c.fillStyle=grad;c.fillRect(x-r,y-r,r*2,r*2)
}
