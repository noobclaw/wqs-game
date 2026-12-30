import {sprite,ring,shade,path,label,mint,red} from './paint.js'
import {images} from './assets.js'
import {dist} from '../core/combat.js'
const tau=Math.PI*2
export function skin(g,id=g.gun,reload=g.reload){
 return 'op_'+(g.save.op?'bastion':'hawk')+(id==='m4'?'':'_'+id)+(reload?'_reload':'')
}
export function casing(c,f,t){
 c.save();c.translate(f.x,f.y);c.rotate(f.a)
 const l=f.hull?9:6
 c.fillStyle=f.hull?'#d4321c':'#cc8124';c.fillRect(-l/2,-1.5,l,3)
 c.fillStyle='#ffcf63';c.fillRect(-l/2,-2,2,4)
 c.fillStyle=Math.sin(t*6+f.x)>.8?'white':'#ffebaa';c.fillRect(-l/2,-1,l,1)
 c.restore()
}
export function smoke(c,b,t,size,green=false){
 c.save()
 for(let i=0;i<18;i++){
  const a=i*2.4+t*.24,l=(i*31+t*22)%100/100
  const x=b.x+Math.cos(a)*(green?13:55)*size+(green?l*43:0)
  const y=b.y+Math.sin(a)*(green?8:55)*size-(green?l*132:0)
  const r=(38+l*47)*size
  c.globalAlpha=green?.65*(1-l):Math.min(1,b.t)*.91
  shade(c,x,y,r,green?'#23ff8eec':'#9da7a6ff')
  c.globalAlpha*=.72;sprite(c,'explosionSmoke5',x,y,r*2.5,r*2.5,a)
 }
 c.restore()
}
export function landing(c,z,t){
 c.save();c.translate(z.x,z.y)
 shade(c,0,0,183,'#0aff994c')
 for(let i=0;i<8;i++){
  c.rotate(tau/8+(i===0?t*.34:0))
  ring(c,0,0,88,mint,4,-.26,.26)
  path(c,[[69,-10],[61,0],[69,10]],'#abffdd',4)
 }
 c.restore()
 const b={x:z.x+74,y:z.y+12}
 shade(c,b.x,b.y,95,'#00ff8899');smoke(c,b,t,1,true)
 for(let i=0;i<30;i++){
  const l=(i/30+t*.47)%1
  ring(c,b.x+16*Math.sin(i+t)+l*26,b.y-l*105,2-l,'#90ffc8',0)
 }
}
export function lock(c,u,p,t){
 c.save();c.translate(u.x,u.y)
 c.shadowColor=red;c.shadowBlur=9
 const r=38+Math.sin(t*7)*3
 label(c,Math.round(dist(p,u)/10)+'m',0,r+13,13,'#ffebe2')
 for(let i=0;i<4;i++){
  c.rotate(Math.PI/2)
  path(c,[[r-12,-12],[r,0],[r-12,12]],'#ff4637',3)
 }
 c.restore()
}
function sonar(c,r){
 shade(c,0,0,r,'#00ffc51c')
 c.save();c.beginPath();c.arc(0,0,r,0,tau);c.arc(0,0,Math.max(0,r-70),0,tau,true);c.clip()
 c.beginPath()
 for(let j=-24;j<=24;j++){
  const y=j*25
  if(Math.abs(y)>r+16)continue
  for(let i=-20;i<=20;i++){
   const x=i*29+(j%2)*14.5,d=x*x+y*y
   if(d>(r+20)**2||d<(r-90)**2)continue
   for(let k=0;k<=6;k++){
    const a=k*tau/6+Math.PI/2
    c[k?'lineTo':'moveTo'](x+16*Math.cos(a),y+16*Math.sin(a))
   }
  }
 }
 c.lineWidth=1.2;c.strokeStyle='#38d9bd80';c.stroke()
 c.restore()
 ring(c,0,0,r,mint,3);ring(c,0,0,r*.98,'#48ffda4a',14)
}
export function effects(c,g){
 c.save();c.globalCompositeOperation='lighter'
 for(const b of g.bullets){
  const tail=Math.min(b.start-b.left,b.id==='sr'?95:b.id==='mp5'?54:76)
  const col=b.source!==g.p?'#ff4318':b.id==='sr'?'#34deff':'#ffb336'
  c.save();c.translate(b.x,b.y);c.rotate(b.a)
  const grad=c.createLinearGradient(-tail,0,0,0)
  grad.addColorStop(0,col+'00');grad.addColorStop(1,col)
  path(c,[[-tail,0],[0,-4],[3,0],[0,4]],grad,1,true)
  path(c,[[-tail,0],[0,-1.3],[3,0],[0,1.3]],'#fff7b7',1,true)
  shade(c,0,0,14,col);c.restore()
 }
 c.restore()
 for(const f of g.fx){
  const a=1-f.t/f.max,l=1-a
  c.save();c.translate(f.x,f.y)
  switch(f.type){
   case 'deflect':
    c.globalAlpha=l;c.globalCompositeOperation='lighter';c.rotate(f.a)
    path(c,[[a*110,0],[a*110+44,-2],[a*110+46,1]],'#5fe9ff',1,true)
    break
   case 'number':{
    const s=(f.big?21:16)*(1+.39*Math.sin(Math.min(1,a*4)*Math.PI))
    c.globalAlpha=Math.min(1,l*4)
    c.shadowColor='#040912';c.shadowBlur=4
    const y=-27-f.row*22-105*a+70*a*a
    label(c,f.str,a*f.vx,y+1,s,'#181922')
    c.strokeStyle='#19222b';c.lineWidth=3;c.strokeText(f.str,a*f.vx,y)
    label(c,f.str,a*f.vx,y,s,f.color)
    break
   }
   case 'echo':
    c.globalAlpha=l*.48;c.rotate(f.a)
    c.filter='brightness(1.6) sepia(1) hue-rotate(130deg) saturate(4)'
    c.drawImage(images[skin(g,f.id,false)],-26,-38.4,76.8,76.8)
    for(let i of [-20,20])path(c,[[-49,i],[8,i]],'#9fffff',2)
    break
   case 'spark':{
    c.globalAlpha=l
    if(f.color!=='#ef5127')c.globalCompositeOperation='lighter'
    const k=1-l*l
    path(c,[[k*f.vx,k*f.vy+17*a*a],[(k-.14*l)*f.vx,(k-.14*l)*f.vy+16*a*a]],f.color,1+2*l)
    if(f.color==='#48eaff'){
     c.translate(k*f.vx,k*f.vy+17*a*a);c.rotate(a*9+f.vx)
     path(c,[[0,0],[6,-4],[2,5]],f.color,1,true)
    }
    break
   }
   case 'grenade':
    for(let j=0;j<7;j++){
     const k=Math.max(0,a-j*.033)
     shade(c,f.dx*k,f.dy*k-Math.sin(k*Math.PI)*67,7+j,'#fbebd996')
    }
    sprite(c,'gear_smoke',f.dx*a,f.dy*a-Math.sin(a*Math.PI)*67,29,29,a*9)
    break
   case 'pulse':c.globalAlpha=Math.min(1,l*7);sonar(c,a*580);break
   case 'ring':case 'noise':
    c.globalAlpha=l
    ring(c,0,0,12+a*(f.r||68),f.color||'#ff4331',l*4)
    if(!f.r)ring(c,0,0,6+a*53,red,2)
    break
   case 'boom':{
    c.globalAlpha=l*.85;c.filter='brightness(.54)'
    for(let i=0;i<6;i++)sprite(c,'explosionSmoke5',Math.sin(i*6.9)*55,-a*95+Math.cos(i)*41,115+a*105,115+a*105,i+a)
    if(a>=.52)break
    c.filter='none'
    const t=a/.52
    c.globalAlpha=1-t;c.globalCompositeOperation='lighter'
    if(!g.save.reduce)shade(c,0,0,265,'#ff771ed9')
    for(let i=0;i<5;i++){
     const k=95+t*113
     sprite(c,'explosion'+(1+Math.floor(t*4)),Math.sin(i*2)*42,Math.cos(i*2)*34-t*24,k,k,i+t)
    }
    ring(c,0,0,215*Math.sqrt(t),'#ff7d24',10-9*t)
    ring(c,0,0,173*Math.sqrt(t),'#fff6cd',5-4*t)
    break
   }
   case 'dust':c.globalAlpha=.66*l;sprite(c,'explosionSmoke5',Math.cos(f.a||0)*a*29,Math.sin(f.a||0)*a*29,a*69);break
   case 'wisp':
    c.globalAlpha=l*.36
    for(let i=0;i<4;i++){
     const d=a*(18+i*9)
     sprite(c,'explosionSmoke5',Math.cos(f.a)*d+Math.sin(i+a*4)*5,Math.sin(f.a)*d-a*21,10+29*a,10+29*a,a*3+i)
    }
    break
   case 'flash':
    c.rotate(f.a);c.globalCompositeOperation='lighter';c.globalAlpha=l*(g.save.reduce?.23:.83)
    shade(c,0,0,f.heavy?142:92,'#ff8a2cac')
    for(const k of [-1.43,-.6,0,.6,1.43]){
     const r=(k?23:55)*(f.heavy?1.44:1)*(.57+l*.68)
     c.save();c.rotate(k)
     path(c,[[-5,0],[7,-6],[r,0],[7,6]],'#ff8a17',1,true)
     path(c,[[0,-3],[r*.83,0],[0,3]],'#fffcda',1,true)
     c.restore()
    }
    break
   case 'shell':{
    const height=Math.abs(Math.sin(a*7.8))*22*l
    casing(c,{x:Math.cos(f.a)*47*a,y:Math.sin(f.a)*47*a-height,hull:f.hull,a:f.a+a*15},g.clock)
    break
   }
  }
  c.restore()
 }
}
