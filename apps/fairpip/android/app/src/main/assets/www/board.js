globalThis.Art=(()=>{
 const W=780,H=864,tau=2*Math.PI,cream='#fff0cd',brass='#e5b473'
 const themes=[
  ['#482312','#9c5430','#72371d','#ad673f','#ebd3a4','#165765','#edb77c'],
  ['#153837','#34736c','#ba9360','#e2c696','#fff8dd','#337970','#ffdf9e'],
  ['#121723','#354155','#162431','#23364e','#bd9a6d','#438997','#efd3a8'],
  ['#67473c','#aa7959','#d5baa2','#f1e2cb','#a05943','#365364','#fff4d8']
 ]
 function grad(c,x,y,X,Y,...colors){
  const g=c.createLinearGradient(x,y,X,Y)
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
  return g
 }
 function rect(c,x,y,w,h,r,fill,line,width=1){
  c.beginPath()
  if(c.roundRect)c.roundRect(x,y,w,h,r)
  else{c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r)}
  if(fill){c.fillStyle=fill;c.fill()}
  if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke()}
 }
 function circle(c,x,y,r,color,line,w=1){
  c.beginPath();c.arc(x,y,r,0,tau)
  if(color){c.fillStyle=color;c.fill()}
  if(line){c.lineWidth=w;c.strokeStyle=line;c.stroke()}
 }
 function label(c,text,x,y,size,color,weight=600){
  c.fillStyle=color;c.font=weight+' '+size+'px system-ui, sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(text,x,y)
 }
 function stone(c,x,y,s,r=25){
  c.save();c.translate(x,y);c.scale(r/25,r/25)
  c.shadowBlur=4;c.shadowOffsetY=4;c.shadowColor='#100400cc'
  circle(c,0,3,25,s>0?'#926644':'#060707')
  c.shadowColor='transparent'
  circle(c,0,0,25,grad(c,-10,-25,12,24,...(s>0?['#fffeeb','#f7e6c3','#b98e66','#e8c28c']:['#939797','#293239','#0a1015','#475158'])),'#20130f99',1.4)
  const g=c.createRadialGradient(-9,-14,2,0,0,25)
  const colors=s>0?['#fffef7','#fff7dd','#e5c79e']:['#515b60','#242f38','#080d12']
  colors.forEach((v,i)=>g.addColorStop(i/2,v))
  circle(c,0,-1,21,g,s>0?'#c89867':'#060c10',1.1)
  circle(c,0,0,17,null,s>0?'#ccab7c88':'#a8c0c33d',.9)
  c.beginPath();c.ellipse(-8,-14,9,2.8,-.48,0,tau);c.fillStyle=s>0?'#ffffffc9':'#ffffff60';c.fill()
  c.restore()
 }
 function die(c,x,y,n,a=0,size=63){
  c.save();c.translate(x,y);c.rotate(a);c.scale(size/64,size/64)
  c.shadowColor='#140905b0';c.shadowBlur=7;c.shadowOffsetY=6
  rect(c,-32,-28,64,65,13,'#a37755')
  c.shadowColor='transparent'
  rect(c,-32,-32,64,64,12,grad(c,-20,-32,14,32,'#fffdf3','#fff5d8','#e8cca1'),'#fff5d7',2)
  const p=n===1?[[0,0]]:n===2?[[-14,14],[14,-14]]:n===3?[[-16,16],[0,0],[16,-16]]:[[-16,-16],[-16,16],[16,-16],[16,16],...(n===5?[[0,0]]:n===6?[[-16,0],[16,0]]:[])]
  for(const [u,v] of p){
    circle(c,u,v+1,5.8,'#fff9ee')
    circle(c,u,v,5.5,n===1?'#ad4423':'#212a2f')
  }
  c.restore()
 }
 function pos(i,n=0,s=1){
  if(i===-1)return [699,432+s*42]
  if(i===25||i===0)return [390,i===25?557+Math.min(4,n)*46:307-Math.min(4,n)*46]
  const j=i>12?i-13:12-i
  return [66+j*54+(j>=6?54:0),i>12?72+n*53:792-n*53]
 }
 function locate(x,y,s) {
  const [tx,ty]=pos(-1,0,s)
  if(Math.abs(x-tx)<=62&&Math.abs(y-432)<84)return Math.abs(y-ty)<=42?-1:null
  if(Math.abs(x-390)<31)return FP.bar(s)
  const k=Math.min(11,Math.max(0,Math.round((x-66-(x>390?54:0))/54)))
  return y<432?13+k:12-k
 }
 function star(c,x,y,r,ink){
  c.beginPath()
  for(let i=0;i<16;i++){
    const m=i%2?r*.42:r
    c.lineTo(x+Math.cos(i*tau/16)*m,y+Math.sin(i*tau/16)*m)
  }
  c.closePath();c.fillStyle=ink;c.fill()
 }
 let cache,cacheKey
 function base(theme,scale){
  const key=theme+'-'+scale
  if(cacheKey===key)return cache
  cacheKey=key
  const img=cache=document.createElement('canvas')
  img.width=W*scale;img.height=H*scale
  const c=img.getContext('2d')
  c.scale(scale,scale)
  let seed=291
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const [dark,light,floor,mid,pale,blue,gold]=themes[theme]
  rect(c,3,3,W-6,H-6,26,grad(c,10,0,W,H,light,dark,light,dark),gold,3)
  c.save();c.clip()
  for(const x of [39,417]){
    rect(c,x,43,324,778,4,grad(c,x,43,x,821,floor,mid,mid,floor),'#160b09',7)
    for(let k=0;k<6;k++){
      const u=x+54*k
      rect(c,u,45,54,774,0,k%2?'#1706040a':'#ffffcc07')
      for(let j=0;j<2;j++){
        c.save();c.translate(u+27,j?820:44);if(j)c.scale(1,-1)
        c.beginPath();c.moveTo(-26,0);c.lineTo(0,310);c.lineTo(26,0);c.closePath()
        const shade=(k+j)%2?blue:pale
        c.fillStyle=shade;c.fill();c.lineWidth=2;c.strokeStyle='#301505bc';c.stroke()
        c.clip()
        rect(c,-26,0,52,310,0,grad(c,-26,0,26,2,'#0003','#fff1','#0002'))
        c.beginPath();c.moveTo(-21,0);c.lineTo(0,255);c.lineTo(21,0);c.lineWidth=1.6;c.strokeStyle=(k+j)%2?gold:'#936039';c.stroke()
        star(c,0,177,6,(k+j)%2?gold:'#865237')
        c.restore()
      }
    }
    rect(c,x-4,39,332,786,6,null,gold,2)
  }
  // Bent, banded veneer with fine open pores and mineral veins.
  for(let j=0;j<1800;j++){
    const x=rand()*W,v=rand()*tau
    c.beginPath()
    for(let y=-5;y<890;y+=8){
      const a=theme===3?Math.sin(y*.023+x*.007)*26+y*.27:4*Math.sin(x*.032+y*.014)+2*Math.sin(y*.029)
      c.lineTo(x+a+rand()*1.45+Math.sin(y*.04+v),y)
    }
    c.strokeStyle=rand()<.55?'#30110014':'#fff5bc10';c.lineWidth=rand()*1.6;c.stroke()
  }
  for(let j=0;j<7500;j++)rect(c,rand()*W,rand()*H,rand()*1.8,rand()*6,0,rand()>.5?'#ffdaaa18':'#10030518')
  c.restore()
  rect(c,12,12,W-24,H-24,18,null,gold,1.7)
  for(let i=1;i<=24;i++){
    const [x]=pos(i)
    label(c,i,x,i>12?26:839,22,cream)
  }
  for(const x of [23,757,390]){
    for(const y of [25,839])star(c,x,y,10,gold)
  }
  for(const y of [88,774]){
    rect(c,369,y-22,42,44,4,grad(c,369,y,411,y,'#935323','#f7d591','#926038','#f3c683','#80502a'),'#311e18',2)
    for(const x of [378,402])circle(c,x,y,3,'#6c4825')
  }
  star(c,390,432,19,gold);star(c,390,432,10,blue)
  return img
 }
 function badge(c,x,y,text,hot=false,w=118){
  rect(c,x-w/2,y-17,w,34,14,hot?'#a03b21':'#123b40',cream,1.6)
  label(c,text,x,y,19,'white')
 }
 function cup(c,t){
  c.save();c.translate(142+120*t,442-46*Math.sin(Math.PI*t));c.rotate(-.7+Math.sin(t*14)*.2+t)
  c.scale(.9,.9)
  c.beginPath();c.moveTo(-42,-68);c.lineTo(42,-68);c.lineTo(56,65);c.lineTo(-56,65);c.closePath()
  c.fillStyle=grad(c,-52,0,52,0,'#39160c','#ae5f31','#813819','#39170d');c.fill()
  rect(c,-43,-71,86,12,6,'#4e2311',brass,2)
  c.setLineDash([3,4]);rect(c,-46,40,92,9,3,null,brass,2);c.setLineDash([])
  star(c,0,-12,27,brass);star(c,0,-12,17,'#5c2615')
  c.beginPath();c.ellipse(0,65,56,17,0,0,tau);c.fillStyle='#20100a';c.fill();c.lineWidth=6;c.strokeStyle='#d69353';c.stroke()
  c.restore()
 }
 function paint(canvas,o){
  const c=canvas.getContext('2d'),scale=canvas.width/W
  c.setTransform(scale,0,0,scale,0,0)
  c.clearRect(0,0,W,H)
  c.drawImage(base(o.theme||0,scale>1?2:1),0,0,W,H)
  const {b,s,selected,options=[],heat={},markers={},focus,fly,spin}=o
  for(let i=0;i<=25;i++){
    const n=Math.abs(b[i])-(fly?.from===i?1:0)
    for(let j=0;j<Math.min(n,5);j++){
      const [x,y]=pos(i,j)
      stone(c,x,y,Math.sign(b[i]),i===0||i===25?22:25)
      if(j===4&&n>5)label(c,n,x,y,24,b[i]>0?'#312018':cream)
    }
    if(n>0&&i===selected)circle(c,...pos(i,Math.min(4,n-1)),26,null,'#ffcf57',5)
    if(selected==null&&options.some(m=>m.from===i))circle(c,...pos(i,Math.min(4,n-1)),26,null,'#8af0dd',3)
  }
  for(const i of new Set(options.filter(m=>m.from===selected).map(m=>m.to))){
    const [x,y]=pos(i,i<0?0:Math.min(5,Math.max(0,b[i]*s)),s)
    circle(c,x,y,23,'#103c39ce','#ffdc77',4)
    star(c,x,y,14,'#ffdb86')
  }
  for(const sign of [1,-1]){
    const count=FP.off(b,sign)
    const [x,y]=pos(-1,0,sign)
    const target=sign===s&&options.some(m=>m.from===selected&&m.to===-1)
    if(target)continue
    rect(c,x-52,y-30,104,60,14,'#2616099e','#d8a766',2)
    if(count){
      for(let j=0;j<Math.min(5,count);j++)stone(c,x-24,y+8-j*4,sign,15)
      label(c,count,x+19,y,26,cream)
    }else label(c,sign===1?'○ ↗':'● ↘',x,y,24,cream)
  }
  const pair=o.pair||[]
  if(spin!=null&&spin<.8)cup(c,spin)
  pair.forEach((n,j)=>{
    const a=spin??1,h=1-a
    const bounce=h*Math.abs(Math.sin(a*Math.PI*3))
    const x=310+j*160-h*125,y=432-bounce*99+h*j*56
    die(c,x,y,h>.18?1+Math.floor(a*16+j*3)%6:n,h*(j?14:-13)+(j?.09:-.11),64+16*bounce)
    if(o.used?.[j])circle(c,x+25,y+23,10,'#176c60',cream,2)
  })
  if(focus){
    c.save();c.beginPath();c.rect(0,0,W,H)
    for(const i of focus){
      // Illuminate both the existing stack and the next open slot.
      const slot=i===selected?Math.max(0,Math.abs(b[i])-1):Math.max(0,b[i]*s)
      const [x,y]=pos(i,i<0?0:Math.min(5,slot),s)
      const baseY=pos(i,0,s)[1]
      c.rect(x-31,Math.min(baseY,y)-32,62,Math.abs(baseY-y)+64)
    }
    c.fillStyle='#140c09a0';c.fill('evenodd');c.restore()
  }
  for(const [key,k] of Object.entries(spin==null?{...heat,...markers}:{})){
    const i=+key
    if(i<=0||i>=25)continue
    const [x]=pos(i)
    const j=i>12?i-13:12-i
    // Three staggered lanes end above/below both dice and the right trays.
    const y=i>12?262+j%3*38:602-j%3*38
    const cx=Math.min(710,Math.max(70,x))
    if(o.lesson===4&&i in markers&&i in heat){
      const landing=pos(i,Math.max(0,b[i]*s),s)[1]
      badge(c,cx+34,landing-57,heat[i]+'→'+k+'/36',false,118)
    }else badge(c,cx,y,k+'/36 '+Math.round(k*100/36)+'%',k>10,132)
  }
  if(fly)stone(c,fly.x,fly.y,s,28)
 }
 return {W,H,pos,locate,paint,stone,die,star,rect,grad,label}
})()
