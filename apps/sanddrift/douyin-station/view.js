import {centeredBand,placeCenteredHitbox,drawFittedText} from './safe-layout.js'
import {shapes,width} from './engine/sandEngine.js'
import {mark} from './engine/paint.js'

export const ink='#183136',paper='#fff6e5',gold='#ffd199'
export function rect(cx,cy,width,height){
 return {cx,cy,x:cx-width/2,y:cy-height/2,width,height}
}
export const contains=(b,p)=>b&&p&&p.x>=b.x&&p.x<=b.x+b.width&&p.y>=b.y&&p.y<=b.y+b.height
export function band(r,y,h=48){
 return centeredBand(y-h/2,y+h/2,r,null,null,{gap:8})
}
export function row(r,y,count=1,h=92,w=560,bottomGap=0){
 const gap=10,min=count*88+(count-1)*gap
 const box=placeCenteredHitbox({width:w,height:h,minHeight:88,preferredY:y,hardMinWidth:min,bottomGap},r)
 const size=(box.width-(count-1)*gap)/count
 return Array.from({length:count},(_,i)=>rect(box.cx+(i-(count-1)/2)*(size+gap),box.cy,size,box.height))
}
export function board(r,top,bottom){
 const m=band(r,(top+bottom)/2,bottom-top)
 const w=Math.floor(Math.min(m.width-32,(bottom-top-32)*2/3))
 return rect(m.cx,(top+bottom)/2,w,w*1.5)
}
export function round(c,b,r,color,line,weight=2){
 c.beginPath();c.roundRect(b.x,b.y,b.width,b.height,r)
 c.fillStyle=color;c.fill()
 if(line){c.lineWidth=weight;c.strokeStyle=line;c.stroke()}
}
export function text(c,label,x,y,w,size=30,color=paper,font='sans-serif'){
 c.fillStyle=color
 drawFittedText(c,String(label).replace(/<[^>]*>/g,''),x,y,w,size*1.4,
  {fontFamily:font,fontWeight:'bold',fontSize:size,minFontSize:size>=36?36:28,maxLines:1})
}
export function button(c,b,label,accent=false,font){
 const radius=Math.min(42,b.height*.43)
 round(c,{...b,y:b.y+4},radius,'#10262b56')
 round(c,b,radius,accent?'#f8e3bb':'#203940',accent?'#c39356':'#567077',3)
 if(accent)round(c,rect(b.cx,b.cy,b.width-12,b.height-12),radius-6,'#fff6e1','#e0b374',2)
 text(c,label,b.cx,b.cy,b.width-12,36,accent?'#703b24':paper,font)
}
export function world(c,art,w,h,p,feed){
 c.setTransform(1,0,0,1,0,0)
 if(feed){
  const a=art.coast,k=Math.max(w/a.width,h/a.height)
  c.drawImage(a,(w-a.width*k)*.5,(h-a.height*k)*.5,a.width*k,a.height*k)
 }else{
  const sky=c.createLinearGradient(0,0,0,h)
  sky.addColorStop(0,'#263e44');sky.addColorStop(.52,p[1]);sky.addColorStop(1,'#1e3038')
  c.fillStyle=sky;c.fillRect(0,0,w,h)
 }
}
export function well(c,b,art,p){
 const {cx,cy,width:w,height:h}=b
 round(c,rect(cx,cy+5,w+29,h+29),39,'#0f242969')
 round(c,rect(cx,cy,w+25,h+25),34,'#fff7de')
 const rim=c.createLinearGradient(0,b.y,0,b.y+h)
 rim.addColorStop(0,'#fffdf5');rim.addColorStop(.52,'#d9c8aa');rim.addColorStop(1,'#f7ead2')
 round(c,rect(cx,cy,w+25,h+25),34,rim,'#af8653')
 round(c,rect(cx,cy,w+10,h+10),21,'#b8ab93','#fff6e6')
 c.fillStyle=p[2];c.fillRect(b.x,b.y,w,h)
 c.globalAlpha=p[0]==='Coastal Travertine'?1:.23
 c.drawImage(art.stone,b.x,b.y,w,h);c.globalAlpha=1
}
export const column=(b,p)=>Math.min(96,Math.max(0,(p.x-b.x)/b.width*96))
export function piece(c,b,key,p,patterns){
 if(!key)return
 const blocks=shapes[key[0]],n=+key[1],cols=width(key)/8
 const u=Math.min((b.width-18)/cols,(b.height-22)/2,38)
 const x=b.cx-u*cols/2,y=b.cy-u*(blocks.some(a=>a[1])?1:.5)
 for(const [i,j] of blocks){
  const m=rect(x+u*(i+.5),y+u*(j+.5),u-2,u-2)
  round(c,{...m,y:m.y+4},4,'#0006')
  round(c,m,4,p[n+2],'#ffffff62')
  c.fillStyle='#ffffff66';c.fillRect(m.x+3,m.y+2,u-8,3)
  c.fillStyle='#180d093e';c.fillRect(m.x+1,m.y+u-8,u-4,6)
  if(patterns){
   c.fillStyle='#14202b'
   for(let a=0;a<16;a++)for(let d=0;d<16;d++)if(mark(n,a,d))
    c.fillRect(m.x+a*m.width/16,m.y+d*m.height/16,m.width/16+.3,m.height/16+.3)
  }
 }
}
