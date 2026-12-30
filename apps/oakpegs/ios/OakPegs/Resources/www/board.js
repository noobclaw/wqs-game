globalThis.Board=(()=>{
  const W=1000,H=356
  // The five interior points of each semicircle make one complete group.
  function point(n,lane=0){
    const off=(lane-1)*18
    const line=(i,step=21,gap=11)=>step*i+Math.floor(i/5)*gap
    if(n<=0)return [84+n*21,76+off]
    if(n<=35)return [120+line(n-1),76+off]
    if(n<=40){
      const a=(n-35)*Math.PI/6,r=51-off
      return [900+r*Math.sin(a),127-r*Math.cos(a)]
    }
    if(n<=75)return [900-line(n-41),178-off]
    if(n<=80){
      const a=(n-75)*Math.PI/6,r=51+off
      return [120-r*Math.sin(a),229-r*Math.cos(a)]
    }
    if(n<=120)return [120+line(n-81,18,12),280+off]
    return [946,280]
  }
  function gradient(g,x,y,u,v,colors){
    const grad=g.createLinearGradient(x,y,u,v)
    colors.forEach((c,i)=>grad.addColorStop(i/(colors.length-1),c))
    return grad
  }
  function rounded(g,x,y,w,h,r){
    if(g.roundRect)return g.roundRect(x,y,w,h,r)
    g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r)
    g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()
  }
  const brass=['#73421b','#f6cd72','#fff5bd','#cf902e','#6f3811','#e7b55d']
  const woods=[['#dba362','#f1c78a','#c48341'],['#985331','#c08553','#70361d'],['#ebc385','#f7dfb3','#b7793a'],['#b36643','#da9368','#79362c'],['#78604b','#a48460','#533e2c'],['#322a25','#5f4939','#201a16']]
  let saved,finish
  function face(style){
    if(saved&&style===finish)return saved
    finish=style
    const c=saved=document.createElement('canvas')
    c.width=W*1.6;c.height=Math.ceil(H*1.6)
    const g=c.getContext('2d')
    g.scale(1.6,1.6)
    const frame=(gap,r,color)=>{
      g.beginPath();rounded(g,gap,gap,W-2*gap,H-2*gap,r);g.fillStyle=color;g.fill()
    }
    frame(0,46,gradient(g,0,0,18,H,['#ffe1a4','#7f3915','#54230e','#ab642b','#36160b']))
    frame(6,42,gradient(g,0,0,W,H,woods[style]))
    g.save();g.clip()
    let seed=345
    const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    for(let i=0;i<1050;i++){
      const y=rnd()*380-12
      g.beginPath()
      for(let x=-1;x<W+8;x+=6){
        const dy=3*Math.sin(x*.012+y*.026)+8*Math.sin(x*.005+y*.043)+
          13*Math.exp(-(((x-685)/119)**2))*Math.sin(y*.06)
        g.lineTo(x,y+dy+rnd()*.92)
      }
      g.lineWidth=.25+rnd()*1.65;g.strokeStyle=rnd()<.48?'#46170813':'#ffe5ad18';g.stroke()
    }
    for(let i=0;i<12000;i++){
      g.fillStyle=i%2?'#29120025':'#fff6ca23';g.fillRect(rnd()*W,rnd()*H,rnd()*9+.5,rnd()*1.5)
    }
    g.restore()
    for(const gap of [13,16]){
      g.strokeStyle=gap===13?'#47210da8':'#ffda9190';g.lineWidth=2
      g.beginPath();rounded(g,gap,gap,W-2*gap,H-2*gap,32);g.stroke()
    }
    for(let l=0;l<3;l++){
      g.beginPath()
      for(let i=-1;i<=121;i++)g.lineTo(...point(i,l))
      g.strokeStyle=['#97561742','#522b1540','#ffdf942e'][l];g.lineWidth=17;g.stroke()
    }
    const dark=style>=4
    for(let i=-1;i<=121;i++){
      for(let l=0;l<(i===121?1:3);l++){
        const [x,y]=point(i,l)
        g.beginPath();g.arc(x,y+1,7.65,0,7);g.fillStyle=i===121?'#f4c266':dark?'#b48d65':'#ffe0a2';g.fill()
        g.beginPath();g.arc(x,y,6.9,0,7);g.fillStyle=gradient(g,x,y-7,x,y+8,['#100804','#311407','#77472a']);g.fill()
      }
      if(i>0&&(i%10===0&&i<120||i===121)){
        const [x,y]=point(i,1)
        g.textAlign='center';g.font='bold 23px Georgia,serif'
        g.fillStyle=dark?'#ffd691':'#49230c'
        g.fillText(i,x,i<=30?135:i===40?214:i===121?255:i<=70?237:332)
        if(i===60||i===90){
          const mid=(x+point(i+1,1)[0])/2
          g.fillStyle=gradient(g,mid-4,y,mid+4,y,brass)
          g.fillRect(mid-4,y-32,8,64)
        }
      }
    }
    for(const x of [41,959])for(const y of [41,315]){
      g.fillStyle=gradient(g,x-9,y-9,x+9,y+9,brass);g.beginPath();g.arc(x,y,10,0,7);g.fill()
      g.strokeStyle='#492700';g.lineWidth=2;g.beginPath();g.moveTo(x-5,y+5);g.lineTo(x+5,y-5);g.stroke()
    }
    return c
  }
  function pin(g,x,y,silver,size=1){
    // Keep the entire cap (including its outline) inside the inner gold rail.
    if(y<100){y+=2;size=Math.min(size,(y-19)/56)}
    g.save();g.translate(x,y);g.scale(size,size)
    const colors=silver?['#494139','#c1c8c9','#fffef1','#869099','#3d4244','#c5bca3']:brass
    g.fillStyle='#29120060';g.beginPath();g.ellipse(13,1,23,7,.17,0,7);g.fill()
    for(const [top,bottom,a,b] of [[0,-20,5,8],[-19,-25,11,11],[-25,-39,7,10],[-39,-49,13,13]]){
      g.fillStyle=gradient(g,-a,0,a,0,colors)
      g.beginPath();g.moveTo(-a,top);g.lineTo(-b,bottom);g.lineTo(b,bottom);g.lineTo(a,top);g.closePath();g.fill()
    }
    g.fillStyle=gradient(g,-10,-52,11,-46,colors.slice(1,4))
    g.beginPath();g.ellipse(0,-49,13,6,0,0,7);g.fill()
    g.strokeStyle='#ffefb4';g.lineWidth=1;g.stroke();g.restore()
  }
  function render(root,s,settings,target,commit,home=false){
    const canvas=root.querySelector('canvas')
    canvas.width=W*2;canvas.height=H*2
    const g=canvas.getContext('2d');g.scale(2,2)
    const base=face(settings.night?5:settings.wood)
    const rear=point(s.rear[0]),dest=point(target??0)
    function draw(drag){
      g.clearRect(0,0,W,H);g.drawImage(base,0,0,W,H)
      for(const p of [1,0]){
        if(home&&p)continue
        for(const n of [s.scores[p],s.rear[p]]){
          if(drag&&!p&&n===s.rear[p])continue
          const [x,y]=point(n,p*2)
          pin(g,x,y,p,home?1.95:p?.63:Math.min(.83,(y-3)/55))
        }
      }
      if(drag)pin(g,drag[0],Math.max(58,Math.min(H-18,drag[1])),0,1.28)
    }
    draw()
    if(target==null)return
    const mark=(id,[x,y])=>{
      const el=document.createElement('i')
      el.id=id;el.style.left=x/10+'%';el.style.top=y/H*100+'%';root.append(el);return el
    }
    mark('rear',rear)
    const targetRing=mark('target',dest)
    const xy=e=>{
      const r=canvas.getBoundingClientRect()
      return [(e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height]
    }
    const dist=([x,y],[a,b])=>{
      const r=canvas.getBoundingClientRect()
      return Math.hypot((x-a)*r.width/W,(y-b)*r.height/H)
    }
    let active,start,moved,fromRear
    root.onpointerdown=e=>{
      if(active!=null)return
      const pt=xy(e)
      // Allow a tap to begin just outside the ring and end inside it.
      if(dist(pt,rear)>32&&dist(pt,dest)>=40)return
      active=e.pointerId;start=pt;moved=0;fromRear=dist(pt,rear)<=32
      root.setPointerCapture(active)
    }
    root.onpointermove=e=>{
      if(e.pointerId!==active)return
      const pt=xy(e)
      moved=Math.max(moved,dist(start,pt))
      if(fromRear&&moved>=8){
        const snap=dist(pt,dest)<=32
        targetRing.classList.toggle('snap',snap)
        draw(snap?dest:pt)
      }
    }
    root.onpointercancel=root.onpointerup=e=>{
      if(active!==e.pointerId)return
      const pt=xy(e),tap=Math.max(moved,dist(start,pt))<8
      active=null;targetRing.classList.remove('snap');draw()
      if(e.type==='pointerup'&&dist(pt,dest)<=32&&(tap||fromRear))commit()
    }
  }
  function burst(root,n,p){
    if(!root)return
    const [x,y]=point(n,p*2)
    for(let i=0;i<14;i++){
      const el=document.createElement('b'),angle=i*2.4
      el.className='spark';el.style.left=x/10+'%';el.style.top=y/H*100+'%'
      el.style.setProperty('--dx',Math.cos(angle)*(18+i*2)+'px')
      el.style.setProperty('--dy',Math.sin(angle)*(18+i*2)+'px')
      root.append(el);setTimeout(()=>el.remove(),720)
    }
  }
  return {render,burst,face,point,pin}
})()
