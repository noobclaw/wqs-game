import {devices,tools} from './engine/contracts.js'
import {pending,guided} from './engine/repairEngine.js'
const art=Object.create(null)
let repaint,deviceArt=[]
function loadArt(id){
  if(art[id])return
  const img=art[id]=new Image()
  img.onload=()=>{if(art[id]===img)repaint?.()}
  img.onerror=()=>console.warn('Missing artwork',id)
  img.src='assets/'+id+'.png'
  // Some WebViews reject decode even though the image subsequently loads.
  img.decode?.().catch(()=>{})
}
export function preload(onReady){
  repaint=onReady
  for(const id of [...Object.keys(devices),'walnut','mat','lock','emblem'])loadArt(id)
}
export function ensureDeviceArt(id){
  const next=id?[id+'-front',id+'-lid',id+'-inside',...tools,'gear','screw',
    'dish0','dish1','dish2','dish3','dish4']:[]
  if(modeled.includes(id))next.push(id+'-bare')
  if(id==='fan')next.push('blades','guard')
  // Keep shared tools across jobs, but release the previous model's large layers.
  for(const name of deviceArt)if(!next.includes(name))delete art[name]
  deviceArt=next
  for(const name of next)loadArt(name)
}
function drawArt(c,id,...args){
  const image=art[id]
  if(!image?.complete||!(image.naturalWidth>0))return
  try{c.drawImage(image,...args)}
  catch(error){
    console.warn('Cannot draw artwork',id,error)
    delete art[id]
  }
}
const tau=2*Math.PI
const brass=['#663914','#ffdf87','#a66420','#f0b64e','#75401a']
const steel=['#42474c','#fffdee','#8b949e','#dad8c8','#383738']
function metal(c,span,colors=brass){
  const g=c.createLinearGradient(0,-span,0,span)
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
  return g
}
function rect(c,x,y,w,h,r,fill){
  r=Math.min(r,w/2,h/2)
  c.beginPath();c.moveTo(x+r,y)
  c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r)
  c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r)
  c.fillStyle=fill;c.fill()
}
function disk(c,x,y,r,fill,width=0){
  c.beginPath();c.arc(x,y,r,0,tau)
  if(width){c.strokeStyle=fill;c.lineWidth=width;c.stroke()}
  else{c.fillStyle=fill;c.fill()}
}
function path(c,color,width,...points){
  c.beginPath()
  c.moveTo(points[0],points[1])
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
  c.strokeStyle=color;c.lineWidth=width;c.lineJoin='round';c.lineCap='round';c.stroke()
}
function sprite(c,id,x,y,w,h=w,angle=0){
  c.save();c.translate(x,y);c.rotate(angle);drawArt(c,id,-w/2,-h/2,w,h);c.restore()
}
function glow(c,x,y,r,color){
  const light=c.createRadialGradient(x,y,0,x,y,r)
  light.addColorStop(0,color);light.addColorStop(1,'transparent')
  disk(c,x,y,r,light)
}
const sockets={
  cassette:{belt:[413,502],contact:[208,560],joint:[625,600],head:[317,458],hub:[281,329],motor:[517,538],
    chip:[226,148],capacitor:[396,150],resistor:[135,324],wire:[679,477],board:[159,450]},
  torch:{mirror:[275,324],switch:[452,270],joint:[575,270],spring:[229,471],cell:[392,471],contact:[569,471],board:[481,363]},
  clock:{gear:[284,302],hub:[466,315],striker:[478,188],coil:[445,505]},
  camera:{flash:[218,186],joint:[590,184],shutter:[345,358],advance:[216,532],lens:[560,469],board:[392,568]},
  radio:{speaker:[249,356],dial:[531,296],wire:[283,554],tuner:[539,172],fuse:[464,544],capacitor:[607,450],contact:[396,190],board:[426,390]},
  fan:{axle:[393,347],motor:[222,258],switch:[562,237],joint:[579,476],wire:[320,543],board:[187,421]},
  handheld:{contact:[326,571],ribbon:[400,314],speaker:[522,468],slot:[400,175],board:[285,427]},
  turntable:{stylus:[576,508],pulley:[254,334],contact:[408,531],amp:[254,528],arm:[590,253],board:[417,320]},
  musicbox:{comb:[323,448],barrel:[565,441],governor:[566,234],cylinder:[322,260],key:[390,559]},
  pager:{cell:[400,592],hinge:[400,370],keys:[400,478],antenna:[278,255],earpiece:[400,160],board:[470,257]}
}
function mounts(id){
  const [x,y]={cassette:[292,252],torch:[264,160],clock:[201,201],fan:[201,201],handheld:[196,272],turntable:[301,211],musicbox:[294,225],pager:[155,270]}[id]||[295,211]
  return [[400-x,370-y],[400+x,370-y],[400-x,370+y],[400+x,370+y]]
}
const position=([x,y])=>[195+(x-400)*.44,282+(y-370)*.44]
export function targets(j){
  if(j.stage==='diagnostic'||(j.stage==='reassemble'&&!j.coverRemoved&&!j.out.some(Boolean)))
    return [['power',null,195,380]]
  if(!j.coverRemoved){
    const list=mounts(j.device).flatMap((p,i)=>j.out[i]===(j.stage==='reassemble')?[['screw',i,...position(p)]]:[])
    if(j.stage==='teardown'&&list.length===0)list.push(['cover',null,195,282])
    return list
  }
  if(j.stage==='calibration')return [['calibrate',j.calibration,195+(j.calibration-50)*2.76,320]]
  const list=Object.entries(sockets[j.device]).map(([id,p])=>['part',id,...position(p)])
  if(!pending(j).length)list.push(['cover',null,107,78])
  return list
}
export function nearestPart(device,x,y){
  const dx=(x-195)/.44,dy=(y-282)/.44
  if(Math.abs(dx)>333||Math.abs(dy)>290)return
  if(device==='cassette'){
    if(dy< -154&&dx>108)return 'chip'
    if(dx>214&&dy<42)return 'resistor'
    if(Math.hypot(dx-116,dy+40)<80)return 'hub'
    if(Math.abs(Math.hypot(dx-116,dy+40)-104)<24)return 'belt'
  }
  const distance=([,p])=>Math.hypot(p[0]-400-dx,p[1]-370-dy)
  return Object.entries(sockets[device]).sort((a,b)=>distance(a)-distance(b))[0][0]
}
function board(c,id){
  sprite(c,id+'-inside',400,370,800,740)
}
function component(c,id,issue){
  const alloy=metal(c,33,steel),gold=metal(c,32)
  const ring=(r,color)=>disk(c,0,0,r,color)
  if(issue==='missing'){
    rect(c,-49,-29,98,58,14,'#0f231e');disk(c,-33,0,9,gold);disk(c,33,0,9,gold);return
  }
  switch(id){
    case 'spring':
      for(let i=-36;i<=36;i+=13){c.beginPath();c.ellipse(i,0,12,43,-.08,0,tau);c.strokeStyle=alloy;c.lineWidth=7;c.stroke()}
      break
    case 'cell':
      rect(c,-106,-43,212,86,12,alloy);rect(c,-102,-44,156,88,9,metal(c,44,['#090d10','#526066','#191d23','#090c10']))
      rect(c,54,-43,48,86,4,gold);rect(c,106,-16,10,32,4,alloy)
      path(c,'white',6,65,0,90,0);path(c,'white',6,77,-12,77,12);path(c,'white',6,-83,0,-60,0);break
    case 'fuse':case 'switch':
      rect(c,-68,-23,136,46,8,metal(c,24,['#a3b9bd','#f7faf9','#49777a','#183539','#dbfffb']))
      for(const k of [-1,1]){rect(c,k*60-18,-30,36,60,6,alloy);path(c,'#fdd47b',4,k*43,0,k*(issue?15:0),k*6,0+k*(issue?15:0),0)}
      break
    case 'joint':case 'flash':case 'contact':case 'head':
      rect(c,-52,-31,104,62,9,id==='head'?'#182428':gold)
      for(const x of [-28,28])disk(c,x,0,19,alloy)
      if(id==='head')rect(c,-14,-26,28,52,3,alloy)
      break
    case 'tuner':case 'wire':
      for(const s of [-1,1]){
        path(c,'#170d0b',19,s*74,22,s*44,-26,s*(issue?14:0),issue?s*12:0)
        path(c,'#de4224',13,s*74,22,s*44,-26,s*(issue?14:0),issue?s*12:0)
        disk(c,s*74,22,16,alloy)
      }break
    case 'gear':case 'advance':case 'hub':sprite(c,'gear',issue==='offset'?16:0,0,184);break
    case 'coil':
      ring(104,'#352414')
      for(let i=0;i<350;i++){
        const p=t=>[Math.cos(t/7)*t*.27,Math.sin(t/7)*t*.27]
        path(c,gold,7,...p(i),...p(i+1))
      }break
    case 'striker':path(c,alloy,20,-84,44,29,-17);rect(c,-5,-47,75,64,20,gold);break
    case 'speaker':
      ring(129,gold);ring(116,'#1b2322')
      for(let i=0;i<8;i++)disk(c,0,0,45+i*9,'#505752',4)
      ring(43,alloy);break
    case 'shutter':
      ring(116,gold);ring(106,'#0b1518')
      for(let i=0;i<8;i++){c.rotate(tau/8);rect(c,-31,-96,52,issue?97:72,19,metal(c,100,['#10131a','#788380','#151b1a']))}
      break
    case 'dial':case 'lens':case 'mirror':case 'motor':case 'axle':case 'capacitor':
      {const r=({dial:88,lens:92,mirror:106,motor:72,axle:76,capacitor:45})[id]
      ring(r+12,'#142322');ring(r,metal(c,r,steel));ring(r*.78,id==='lens'?'#154356':gold)
      ring(r*.59,id==='lens'?'#101a26':id==='mirror'?alloy:metal(c,r,['#3a1a0c','#eb9650','#94411e']))
      disk(c,-r*.2,-r*.28,r*.15,'#fffce6c0')
      if(id==='dial')path(c,'#fff4ca',8,0,0,28,-50)
      if(id==='motor'||id==='axle')sprite(c,'gear',0,0,91)
      }break
  }
}
function damage(c,issue,amount){
  c.shadowColor='transparent'
  switch(issue){
    case 'oxide':case 'dust':{
      const palette=issue==='dust'?['#beac8d','#dfd1b5','#897865']:['#538979','#70b599','#804323']
      // Finer grains remain in the recesses until the last pass.
      for(let i=0;i<96;i++){
        c.globalAlpha=.88*Math.max(0,1-amount*(1+(i%5)/6))
        const angle=i*2.4,r=Math.sqrt(i/96)
        disk(c,48*r*Math.cos(angle),32*r*Math.sin(angle),2+i%8,palette[i%3])
      }
      break
    }
    case 'cracked':
      path(c,'#ffedbc',4,-24,-32,2,-12,-4,3,17,12,24,37)
      path(c,'#341c1a',5,-27,-32,-1,-12,-7,3,14,12,21,37)
      path(c,'#341c1a',3,-4,-8,15,-17,29,-15)
      path(c,'#341c1a',2,2,7,-15,10,-27,23)
      break
    case 'snapped':
      path(c,'#190f0d',12,-32,2,-12,-11,-6,1,5,-4,13,9,31,3)
      for(let i=-2;i<=2;i++){
        const x=i*9
        path(c,'#efae61',3,x,-14,x+4,-6+i)
        path(c,'#ca6f32',3,x,16,x-2,9+i)
      }
      break
    case 'loose':
      disk(c,0,0,17,'#1a0c08')
      disk(c,0,0,16,'#80552c',3)
      for(let i=0;i<4;i++)disk(c,4+i*4,-3-i*3,13,metal(c,21,steel),4)
      sprite(c,'screw',21,-16,39,39,-.62)
      break
    case 'stuck':
      // A shard wedged in the moving assembly, with a scattering of metal filings.
      path(c,'#552717',16,-24,-21,8,6,24,6)
      path(c,'#b76632',9,-24,-23,8,4,24,4)
      path(c,'#ffc883',3,-24,-26,8,1)
      for(let i=0;i<16;i++)disk(c,34*Math.sin(i*2.4),24*Math.cos(i*.51),1+i%4,i%2?'#9e4923':'#ffcc79')
      break
    case 'offset':
      for(const k of [-1,1]){
        path(c,'#38190f',13,k*15,k*8,k*15,k*32)
        path(c,'#ff8148',7,k*15,k*8,k*15,k*32)
        path(c,'#fff1c1',4,k*12,k*8,k*18,k*8)
      }
      break
    case 'dead':
      rect(c,-33,-18,62,36,6,'#afa38d')
      rect(c,29,-7,6,14,2,'#afa38d')
      rect(c,-29,-14,54,28,2,'#1a1915')
      rect(c,-25,-10,6,20,2,'#ff5131')
      break
  }
}
const modeled=['handheld','turntable','musicbox','pager']
// Crops of the same camera pass with removable assemblies absent.
const cutouts={
  handheld:{slot:[262,116,276,114],ribbon:[327,226,146,184]},
  turntable:{stylus:[526,432,123,139],pulley:[134,212,329,267]},
  musicbox:{barrel:[468,345,196,194]},
  pager:{antenna:[238,153,82,205],cell:[276,530,248,130],hinge:[318,298,164,133]}
}
function interior(c,j,cleaned){
  board(c,j.device)
  c.shadowColor='transparent'
  const remaining=pending(j)
  for(const [id,[x,y]] of Object.entries(sockets[j.device])){
    const fault=remaining.find(f=>f.id===id)
    const issue=fault?(j.progress[id]?'missing':fault.issue):null
    if(id==='belt'){
      if(issue!=='missing'){
        c.beginPath();c.moveTo(556,543);c.lineTo(616,330)
        c.arc(516,330,100,0,Math.PI,true)
        if(issue){c.lineTo(448,420);c.lineTo(421,477);c.moveTo(399,529);c.lineTo(439,519)}
        c.lineTo(481,551);c.arc(517,538,39,2.8,.13,true)
        c.strokeStyle='#100e0b';c.lineWidth=21;c.stroke();c.strokeStyle='#393835';c.lineWidth=7;c.stroke()
      }
      continue
    }
    if(id==='board'||(j.device==='cassette'&&!['head','joint','contact'].includes(id)))continue
    c.save();c.translate(x,y);c.shadowColor='#0008';c.shadowOffsetY=4;c.shadowBlur=6
    if(!modeled.includes(j.device))component(c,id,issue)
    else if(issue==='missing'){
      const [left,top,w,h]=cutouts[j.device][id]
      c.shadowColor='transparent'
      drawArt(c,j.device+'-bare',left,top,w,h,left-x,top-y,w,h)
    }
    if(issue&&issue!=='missing')damage(c,issue,cleaned[id]||0)
    c.restore()
  }
}
export function alive(c,id,t,working=true,ticket=''){
  c.save()
  if(id==='clock'&&working)c.rotate(.013*Math.sin(t*19))
  if(id==='fan'){
    sprite(c,'fan-front',0,0,840,768)
    c.save();c.translate(0,-57.6);c.rotate(working?t*Math.min(t*2,7):.05*Math.sin(15*t));sprite(c,'blades',0,57.6,840,768);c.restore()
    sprite(c,'guard',0,0,840,768)
    if(working)for(let i=0;i<5;i++){
      const x=(t*170+89*i)%260+82,y=i*54-166
      path(c,'#e1ffdeab',5,x,y,x+31,y-8,x+62,y)
    }
  }else sprite(c,id+'-front',0,0,840,768)
  if(id==='cassette'){
    for(const x of [-121,121]){
      sprite(c,'gear',x,-60,147,147,working?t*2:.07*Math.sin(t*16))
      if(working)glow(c,x,-60,111,'#ffb0264a')
    }
    rect(c,85,176,122,39,12,'#14241c')
    for(let i=0;i<7;i++)rect(c,95+i*15,184,10,22,3,working&&i<4+3*Math.sin(8*t)?i<4?'#4dffa1':'#ffd353':'#29473d')
  }else if(id==='handheld'&&working){
    rect(c,-154,-212,308,168,10,'#bfe782')
    for(let i=-208;i< -45;i+=6)rect(c,-151,i,302,2,0,'#37533c16')
    const ox=94*Math.sin(t*1.7)-30,oy=-145-23*Math.abs(Math.sin(6*t))
    const pixels=['00100100','01111110','11011011','11111111','01111110','00111100',
      Math.sin(12*t)>0?'01100100':'00100110']
    pixels.forEach((row,y)=>[...row].forEach((v,x)=>{
      if(v==='1')rect(c,ox+8*x,oy+8*y,8,8,0,'#244933')
    }))
    for(let i=0;i<16;i++)rect(c,i*18-140,-81,14,6,0,'#537342')
    glow(c,0,-128,200,'#bdff892a')
  }else if(id==='pager'&&working){
    rect(c,-132,-167,264,108,9,'#97ffca')
    c.fillStyle='#1e4f42';c.textAlign='center';c.font='bold 61px monospace'
    c.fillText(({'pager-2':'80','pager-3':'11'}[ticket]||'08')+'  ♡',0,-93)
    for(let i=0;i<4;i++)rect(c,86+i*9,-135-i*6,6,10+i*6,1,'#206649')
    glow(c,0,-113,176,'#64ffb84f')
  }else if(id==='turntable'){
    c.save();c.translate(-98,-12);c.rotate(working?t*3.49:.06*Math.sin(12*t))
    disk(c,0,0,66,'#c45738');disk(c,0,0,59,'#ffe3a7',3)
    disk(c,0,0,27,metal(c,28));disk(c,0,0,13,metal(c,14,steel))
    for(let i=0;i<12;i++){c.rotate(.18);rect(c,-2,-53,4,7+i%3*3,2,'#ffdfa0')}
    for(let i=0;i<3;i++){
      c.rotate(tau/3);c.beginPath();c.arc(0,0,129+i*18,0,.52)
      c.strokeStyle='#fff9df38';c.lineWidth=2;c.stroke()
    }
    c.restore()
  }else if(id==='musicbox'){
    c.save();c.translate(-78,-110)
    rect(c,-125,-59,250,118,4,metal(c,60))
    for(let x=0;x<10;x++)for(let n=0;n<5;n++){
      const a=n*tau/5+x*2.04+(working?t*2:.1*Math.sin(11*t))
      if(Math.cos(a)<0)continue
      const y=Math.sin(a)*58
      disk(c,x*25-113,y,5,'#592a0f');disk(c,x*25-114,y-2,2,'#ffdc8b')
    }
    c.restore()
  }else if(id==='torch'){
    c.save();c.translate(223,-181);c.rotate(-.68+.12*Math.sin(t))
    c.globalAlpha=working?.8:.24*Math.max(0,Math.sin(t*10))
    const beam=c.createLinearGradient(0,0,280,0)
    beam.addColorStop(0,'#fff8ba');beam.addColorStop(1,'#ffe88400')
    c.fillStyle=beam;c.beginPath();c.moveTo(0,-72);c.lineTo(300,-204);c.lineTo(300,204);c.lineTo(0,72);c.fill()
    glow(c,0,0,211,'#fffab2');c.restore()
  }else if(id==='clock'){
    c.save();c.translate(-11,40);c.rotate(working?Math.floor(t*3)*.18:Math.sin(19*t)*.035)
    path(c,'#c1361e',8,0,16,0,-170);c.restore()
    if(working)for(const s of [-1,1])sprite(c,'gear',-11+s*34,142,76,76,s*t*1.4)
  }else if(id==='radio'){
    glow(c,0,-90,268,working?'#ffb8208a':'#0009')
    const pts=[]
    for(let i=-228;i<=228;i+=5)pts.push(i,-83+(working?25*Math.sin(i*.06+t*7):9*Math.sin(i*4+t*63)))
    path(c,'#362611',5,...pts)
  }else if(id==='camera'){
    if(!working||t<.25){disk(c,18,36,98,'#121c21');path(c,'#999',5,-77,37,113,37)}
    else{
      if(t<.55){glow(c,-272,-166,378,'#fffde5');rect(c,-380,-250,760,500,48,'#fffff0bb')}
      c.save();c.translate(231,Math.min(179,t*248));c.rotate(.15)
      rect(c,-86,-86,172,197,3,'#fff8df');rect(c,-75,-74,150,145,1,metal(c,74,['#31576c','#f4b761']))
      disk(c,19,-29,23,'#ffde87');path(c,'#20473d',28,-61,45,-24,3,8,35,48,14,59,53);c.restore()
    }
  }
  c.restore()
}
const flightTime=.43,turnTime=.42
export function turnEnd(j,fx){
  if(fx.type==='power'&&j.stage==='teardown')return 1.05
  if(fx.type==='screw'&&j.stage==='reassemble'&&!j.out.some(Boolean))return flightTime+turnTime
  return 0
}
function lamplight(c,phase,offset,lift){
  // Composite through the existing alpha, including the hardware's highlights.
  // Only the reflected light follows the hand. All geometry stays on the grid.
  c.save()
  c.globalCompositeOperation='source-atop'
  const x=155+offset+112*Math.sin(phase*.49)+lift*92
  const sheen=c.createLinearGradient(x-95,185,x+95,257)
  for(const [k,color] of [[0,'#ffd07100'],[.39,'#ffdf9710'],[.5,'#fff3c427'],[.62,'#ffdc8a0e'],[1,'#ffd07100']])
    sheen.addColorStop(k,color)
  const pool=c.createRadialGradient(151+offset*.4,158,18,177,204,276)
  pool.addColorStop(0,'#ffce6b17');pool.addColorStop(.57,'#ffb55300');pool.addColorStop(1,'#250e063a')
  c.fillStyle=pool;c.fillRect(0,0,390,480)
  c.fillStyle=sheen;c.fillRect(0,0,390,480)
  c.restore()
}
function turningScrew(c,x,y,progress,out){
  const motion=out?progress:1-progress
  const travel=Math.max(0,(motion-.36)/.64)
  const a=travel*travel*(3-2*travel),twist=Math.min(1,motion/.36)
  sprite(c,'screw',x+(307-x)*a,y+(78-y)*a-54*Math.sin(a*Math.PI),26-7*a,26-7*a,-twist*2.4-a*tau)
  if(twist<1){
    // Pivot the driver around its tip (40,146 in the 184 px sprite).
    c.save();c.translate(x,y)
    c.rotate((x>195?-Math.PI/2:0)+.19-.48*Math.sin(twist*2.38))
    c.globalAlpha=Math.min(1,(1-twist)*4,twist*6)
    c.shadowColor='#1a0905aa';c.shadowBlur=5;c.shadowOffsetY=4
    drawArt(c,'screwdriver',-20,-73,92,92)
    c.restore()
  }
}
export function render(c,j,t,fx,tool,focus,reduced,cleaned={},stroke,offset=0){
  c.clearRect(0,0,390,480)
  const age=Math.max(0,t-fx.time),phase=reduced?1:t
  const progress=reduced?1:Math.min(1,age/flightTime)
  const flying=fx.type==='screw'&&progress<1
  const end=reduced?0:(fx.turn??turnEnd(j,fx))
  const u=Math.max(0,Math.min(1,1+(age-end)/turnTime))
  const turn=u*u*(3-2*u),lift=4*u*(1-u)
  const failed=j.stage==='teardown'&&u<.5
  const ready=j.stage==='reassemble'&&!j.coverRemoved&&!j.out.some(Boolean)
  const front=j.stage==='diagnostic'||failed||j.powerOk||(ready&&u>=.5)
  c.save()
  if(!front||lift){
    let count=j.out.filter(Boolean).length
    if(flying&&j.out[fx.target])count--
    c.save()
    c.globalAlpha=ready?1-turn:turn
    c.shadowColor='#070a09b8';c.shadowOffsetY=9;c.shadowBlur=14
    sprite(c,'dish'+count,307,78,130)
    c.restore()
  }
  if(lift){
    const back=ready?1-turn:turn
    c.translate(195,226+56*back-26*lift)
    c.scale(.065+.935*Math.abs(Math.cos(Math.PI*turn)),1+.055*lift)
    c.translate(-195,front?-226:-282)
  }
  const shadow=()=>{
    c.shadowColor='#090706b8';c.shadowOffsetX=12*lift
    c.shadowOffsetY=9+24*lift;c.shadowBlur=14+19*lift
  }
  if(front){
    shadow()
    c.translate(195,226);c.scale(.42,.42)
    if(failed&&!lift)c.translate(Math.sin(t*42)*5,0)
    if(!failed&&!j.powerOk)sprite(c,j.device,0,0,938,675)
    else alive(c,j.device,phase,j.powerOk)
    c.restore()
    lamplight(c,phase,reduced?0:offset,lift)
    if(!failed&&!j.powerOk&&!lift)glow(c,195,380,74+Math.sin(phase*3)*6,'#fdc65a4a')
    if(failed&&!lift){glow(c,195,380,48,'#ff713a');disk(c,195,380,11,'#ef583c')}
    return
  }
  const opening=fx.type==='cover'&&!reduced&&progress<1
  const eased=1-(1-progress)**3
  const slide=opening?(j.coverRemoved?eased:1-eased):j.coverRemoved?1:0
  function lid(){
    c.save();c.translate(195-96*slide,282-157*slide);c.rotate(-.21*slide)
    shadow()
    sprite(c,j.device+'-lid',0,0,352-57*slide,325.6-53*slide)
    c.restore()
  }
  if(slide===1)lid()
  c.save();c.translate(195,282);c.scale(.44,.44)
  if(slide>0){
    c.shadowColor='#040806a0';c.shadowOffsetY=9;c.shadowBlur=14
    c.translate(-400,-370)
    interior(c,j,cleaned)
  }
  c.restore()
  if(slide<1)lid()
  if(slide===0){
    c.save();c.translate(195,282)
    c.font='bold 11px monospace';c.textAlign='center';c.fillStyle='#0008'
    c.fillText('PR  /  '+String(Object.keys(devices).indexOf(j.device)+1).padStart(2,'0'),0,57)
    c.restore()
  }
  if(!j.coverRemoved)mounts(j.device).forEach((p,i)=>{
    const [x,y]=position(p)
    if(flying&&i===fx.target){
      turningScrew(c,x,y,progress,j.out[i])
    }else if(!j.out[i])sprite(c,'screw',x,y,26)
    if(j.out[i]===(j.stage==='reassemble'))disk(c,x,y,18,'#ffc25f',1.7)
  })
  c.restore()
  lamplight(c,phase,reduced?0:offset,lift)
  if(j.coverRemoved){
    if(guided(j))for(const f of pending(j)){
      const [x,y]=position(sockets[j.device][f.id])
      disk(c,x,y,19,'#ff6946',2.5);disk(c,x,y,22+Math.sin(phase*4),'#ffdb98',1)
    }
    if(guided(j)&&focus&&sockets[j.device][focus])disk(c,...position(sockets[j.device][focus]),25,'#7fffc0',2)
    if(tool==='inspect')for(const [x,y] of Object.values(sockets[j.device]).map(position)){
      disk(c,x,y,6,'#14291f');disk(c,x,y,4,'#ffcc77')
    }
    if(stroke){
      const [x,y]=position(sockets[j.device][stroke.id])
      if(stroke.tool==='solder'){
        const k=stroke.amount
        disk(c,x,y,9,'rgb('+Math.round(67+188*k)+' '+Math.round(72+49*k)+' '+Math.round(79-54*k)+')')
        glow(c,x,y,10+35*k,'rgba(255,89,13,'+k+')')
      }
      sprite(c,stroke.tool,x+22+stroke.dx,y-22,64)
      rect(c,x-29,y-53,58,23,8,'#132421')
      c.font='bold 14px monospace';c.textAlign='center';c.fillStyle='#f9de93'
      c.fillText(Math.floor(100*stroke.amount)+'%',x,y-37)
    }
    if(fx.type==='part'&&age<.52&&!reduced){
      const [x,y]=position(sockets[j.device][fx.target])
      sprite(c,fx.tool,x+17+age*56,y-14-age*62,62,62,-age)
      if(['brush','solder'].includes(fx.tool)){
        rect(c,x-28,y-52,56,20,7,'#173729')
        c.fillStyle='#a4ffbf';c.font='bold 14px monospace';c.textAlign='center';c.fillText('100%',x,y-37)
      }
    }
  }
}

// A separate transparent canvas keeps particles moving between bench repaints.
export function particles(c,j,t,fx,stroke,reduced){
  c.clearRect(0,0,390,480)
  if(reduced)return
  const age=t-fx.time,burst=j.powerOk
  if(!stroke&&((!burst&&fx.type!=='part')||age>(burst?1.65:.72)))return
  const tool=stroke?.tool||fx.tool
  const [x,y]=burst?[195,121]:position(sockets[j.device][stroke?.id||fx.target])
  const hot=tool==='solder',dust=tool==='brush'
  c.save()
  if(!burst&&!dust&&!hot&&age<.5){
    c.globalAlpha=1-age*2
    disk(c,x,y,8+age*100,'#ffd57e',3)
  }
  for(let i=0;i<(burst?43:19);i++){
    const v=stroke?((t-stroke.start)*2+i*.23)%1:age/(burst?1.65:.72)
    const a=i*2.4,smoke=hot&&i%3===0
    const d=(burst?180:62)*(1-(1-v)**3)*(.47+(i%7)/10)
    c.globalAlpha=(1-v)*(smoke?.48:1)
    const dx=x+Math.cos(a)*d,dy=y+Math.sin(a)*d-23*v+v*v*(burst?78:45)
    if(smoke)disk(c,x+Math.sin(6*v+i)*10,y-v*71,3+v*10,'#c2d8dc')
    else if(dust)disk(c,dx,dy-26*v,1+i%3,i%2?'#cbb593':'#88b58a')
    else if(hot)path(c,i%2?'#ff7337':'#ffdc6a',2,dx,dy,dx+Math.cos(a)*7,dy+Math.sin(a)*7)
    else{
      c.save();c.translate(dx,dy);c.rotate(v*5+a)
      rect(c,-1,-5,2,10,1,'#ffdb83');rect(c,-4,-1,8,2,1,'#fff5b8')
      c.restore()
    }
  }
  c.restore()
}

export function paintGauge(c,value,goal,t){
  c.clearRect(0,0,600,120)
  const error=Math.abs(value-goal),pts=[]
  for(let x=0;x<600;x+=2){
    const wave=Math.sin(x*.039-t*5)*32
    pts.push(x,60+wave+Math.min(20,error*.55)*Math.sin(x*.42+t*18))
  }
  path(c,error<=5?'#86ffc0':'#f9ce74',4,...pts)
  path(c,'#ffcc7a',3,value*6,0,value*6,120)
}

// Small, one-time paintings on the stationery. Keep the same flecks of
// pigment when a letter is reopened or the language changes.
export function paintVignette(canvas,deviceId,reply=false){
  const d=Math.max(2,Math.min(3,Math.ceil(globalThis.devicePixelRatio||1)))
  canvas.width=320*d;canvas.height=104*d
  const c=canvas.getContext('2d')
  c.scale(d,d)
  let seed=157
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const light='#fff5c9',gold='#ffc35d',red='#bf4935',ink='#222b42',pine='#214748'
  const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
  function oval(x,y,w,h,color,angle=0){
    c.beginPath();c.ellipse(x,y,w,h,angle,0,tau);c.fillStyle=color;c.fill()
  }
  function shape(color,...pts){
    c.beginPath()
    c.moveTo(pts[0],pts[1])
    for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1])
    c.fillStyle=color;c.fill()
  }
  function wash(y,h,...colors){
    const g=c.createLinearGradient(0,y,0,y+h)
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
    box(0,y,320,h,g)
  }
  function lamp(x,y,r){
    glow(c,x,y,r*5,reply?'#ffb539ca':'#ffb53994')
    disk(c,x,y,r,gold);disk(c,x,y,r*.62,light)
  }
  function glint(x,y,r,color=light){
    shape(color,x,y-r,x+r*.22,y-r*.2,x+r*.8,y,x+r*.22,y+r*.2,x,y+r,x-r*.21,y+r*.2,x-r*.8,y,x-r*.21,y-r*.2)
  }
  function night(){
    wash(0,104,'#202642','#5a527e','#f59072')
    for(let i=0;i<60;i++)disk(c,random()*320,random()*60,random()*.82,light)
    for(const [x,y] of [[46,16],[90,42],[208,18],[282,35]])glint(x,y,3)
  }
  function street(y,colors){
    for(let x=-4;x<320;x+=25){
      const roof=y-12-random()*23,color=colors[Math.floor(random()*colors.length)]
      box(x,roof,26,y-roof,color)
      shape(color,x-2,roof+1,x+11,roof-9,x+27,roof+1)
      box(x+4,roof-9,4,9,color)
      for(let j=0;j<3;j++)box(x+4+j*7,roof+4,3,5,random()<.6?gold:'#47394888')
    }
  }
  function water(y){
    wash(y,104-y,'#4f7790','#203450','#17203b')
    for(let i=0;i<95;i++){
      const x=random()*320
      oval(x,y+random()*(104-y),1+random()*10,.3+random()*.9,
        Math.abs(x-91)<19?'#ffbf70ac':'#b1dada66',random()*.12-.06)
    }
  }
  function sill(y){
    wash(y,104-y,'#e3a55e','#a35836','#663227')
    for(let i=0;i<30;i++)oval(random()*320,y+random()*(104-y),random()*21,.45,'#62262055')
  }
  function windowLight(){
    wash(0,104,'#72ada6','#ffe8ac','#ffaf58')
    disk(c,216,29,19,light);glow(c,216,29,69,'#ffec8d')
    street(76,['#a07854','#638780','#e4965f'])
    for(const x of [12,86,182,290]){box(x,0,8,80,'#754536');box(x+7,0,2,80,'#ffd77c')}
    box(0,23,320,5,'#925437')
    shape('#fff6b63b',100,0,183,0,105,80,7,80)
    sill(72)
  }
  function leaves(x,y,dir){
    for(let i=0;i<26;i++){
      const a=random()*1.7-1.25,r=random()*47
      oval(x+dir*r*Math.cos(a),y+r*Math.sin(a),5+random()*9,3+random()*3,
        ['#234444','#39736a','#85a15a','#d4bc62'][i%4],dir*a)
    }
  }
  function steam(x,y){
    for(let i=0;i<3;i++){
      const pts=[]
      for(let k=0;k<18;k++)pts.push(x+i*8+Math.sin(k*.44+i)*2.6,y-k*1.42)
      path(c,'#fffae6b5',1.8,...pts)
    }
  }
  function notes(x,y){
    for(let i=0;i<5;i++){
      const a=i*.91,h=y-16*Math.sin(a),u=x+i*29
      glow(c,u,h,17,'#fca63c99')
      oval(u,h,5,3,gold,-.5)
      path(c,light,1.8,u+4,h-1,u+5,h-13,u+10,h-10)
    }
  }
  function festoon(festival){
    const height=x=>6+23*Math.sin(x*Math.PI/320)
    const cord=[]
    for(let x=0;x<=320;x+=4)cord.push(x,height(x))
    path(c,ink,1.7,...cord)
    for(let x=16;x<320;x+=32){
      const y=height(x)
      box(x-1,y,2,7,ink)
      if(festival){
        oval(x,y+12,9,11,x%64===16?red:'#ee8a32')
        box(x-4,y+21,8,2,ink);box(x-1,y+23,2,5,gold)
      }
      lamp(x,y+(festival?12:6),festival?6:3)
    }
  }
  switch(deviceId){
    case 'cassette':
      windowLight()
      box(0,0,124,74,'#9d4432')
      for(let i=0;i<6;i++)for(let x=-15;x<114;x+=34)
        rect(c,x+16*(i%2),i*12,32,11,2,i%2?'#b55837':'#c36a43')
      disk(c,58,56,49,'#662f2b');disk(c,58,56,40,'#3b2830')
      box(18,54,80,19,'#3b2830')
      for(let i=0;i<7;i++)oval(34+i*8,59,5,10+random()*12,i%2?gold:'#fc7227',.24)
      glow(c,57,61,59,'#ffc03a');sill(72)
      oval(134,90,74,9,'#5729239e');oval(134,84,69,10,light)
      oval(135,72,57,19,'#a84522');oval(133,67,55,18,'#e99133')
      oval(131,63,49,13,'#ffbe52')
      for(let i=0;i<4;i++){
        oval(103+i*18,61,4,12,'#bd602a',.69)
        oval(99+i*18,60,2,11,'#ffdc81',.69)
      }
      oval(235,90,34,6,'#fad893')
      disk(c,257,70,10,light,5)
      rect(c,211,58,44,31,10,'#ffefc1');box(211,69,44,5,'#398174')
      oval(233,58,22,5,light);oval(233,59,19,3,'#813e26');steam(225,52)
      leaves(316,82,-1)
      break
    case 'torch':
      night();water(66)
      shape(ink,160,104,198,74,217,69,223,56,270,54,289,37,320,34,320,104)
      shape('#46655e',182,89,217,61,265,57,310,24,320,22,320,45,258,68,220,67)
      for(let i=0;i<3;i++)shape('#ffe49470',239,23,0,6+i*19,0,18+i*19)
      shape('#ffefc6',224,63,233,23,246,23,256,63)
      shape(red,228,49,230,39,250,35,253,45)
      box(231,15,16,13,ink);box(226,27,26,3,ink)
      shape(red,226,15,239,5,252,15)
      lamp(239,21,6)
      for(let i=0;i<3;i++)lamp(81+i*11,32,2)
      for(let i=0;i<5;i++)path(c,'#b4d7ca',1.6,8+i*41,86+i%2*7,18+i*41,82+i%2*7,33+i*41,86+i%2*7)
      break
    case 'clock':
      wash(0,104,'#586786','#ffc88a','#ffe8b2')
      disk(c,199,54,30,light);disk(c,199,54,36,light,1)
      street(75,['#627689','#867080','#bd8c7a'])
      wash(43,36,'#ffdeaf00','#ffe4b6c4')
      wash(75,29,'#756175','#354564')
      for(const x of [26,265,302]){
        path(c,ink,3,x,78,x,25,x+12,25,x+12,30)
        lamp(x+12,32,4)
      }
      for(const x of [79,168])disk(c,x,79,9,ink)
      rect(c,51,29,141,52,10,'#aa4134')
      rect(c,51,28,141,34,8,'#ffe4a7')
      for(let i=0;i<5;i++)rect(c,55+i*17,37,14,21,2,pine)
      rect(c,143,37,44,21,4,'#28444b')
      path(c,'#83a093',2,157,39,148,54,165,39)
      box(51,73,139,3,'#762c30')
      for(const x of [148,183]){
        lamp(x,69,5)
        shape('#ffe49c69',x-3,69,x+3,69,x+56,102,x+13,102)
      }
      break
    case 'camera':
      windowLight();leaves(315,61,-1)
      path(c,ink,2,118,0,118,12,97,22,139,22,118,12)
      shape('#9b3540',91,27,107,17,118,24,128,17,146,27,137,38,132,33,130,45,151,84,121,89,85,84,106,45,104,33,99,38)
      shape('#d65243',108,45,124,46,136,82,99,82)
      box(105,44,26,4,gold)
      for(let i=0;i<6;i++)glint(101+i*7,75+i%2*4,2)
      path(c,gold,2,26,88,68,95,163,93,221,85,248,74,227,58)
      rect(c,201,55,34,34,4,'#c86d24')
      for(let y=56;y<88;y+=3)path(c,'#ffca51',1,201,y,235,y+3)
      for(const y of [54,88])oval(218,y,21,4,'#743e2b')
      path(c,light,1.7,223,58,235,30)
      break
    case 'radio':
      night();disk(c,81,26,13,light);glow(c,81,26,30,'#fff6bf70')
      street(69,['#31324f','#403452','#24435b']);water(69)
      for(const r of [12,20,29])disk(c,157,27,r,'#ffc674ad',1.4)
      path(c,ink,3,144,71,157,26,170,71,150,55,163,48)
      lamp(157,26,4)
      shape(ink,42,79,84,79,77,85,52,85)
      shape('#ffefc6',62,77,62,53,46,77);shape('#cb6747',65,77,65,59,79,77)
      path(c,pine,5,231,106,250,79,256,52)
      oval(232,75,19,7,'#638658',.53);oval(268,75,22,8,'#43816b',-.51)
      for(let i=0;i<12;i++){
        const a=i*2.4,r=15-i
        oval(255+r*Math.cos(a),45+r*Math.sin(a),r+6,r*.58+1,['#901633','#cf2145','#f0524c','#ae1636'][i%4],a+1.45)
      }
      break
    case 'fan':
      windowLight();leaves(6,48,1)
      box(35,11,53,43,'#ba6b3c');box(38,14,47,37,'#22645d')
      path(c,light,1.6,44,41,51,22,59,41,72,23,80,41)
      for(let i=0;i<3;i++)box(261,67-i*7,41-i*4,6,[red,pine,gold][i])
      oval(164,90,99,11,'#4821306b')
      oval(163,72,101,27,'#225786')
      oval(163,67,105,20,'#78cce3');oval(163,67,96,15,'#378abe')
      for(const [x,y] of [[111,68],[165,75],[208,62]]){
        oval(x,y,26,3,'#a5e3f1')
        shape(light,x-16,y-4,x+4,y-23,x+8,y-3)
        shape('#ffba65',x+4,y-23,x+20,y-4,x+9,y-4)
        shape(light,x-22,y-10,x,y-4,x+23,y-10,x+12,y,x-12,y)
      }
      break
    case 'handheld':
      night();street(101,['#373957','#294455','#523b56'])
      for(const x of [91,169]){
        const pts=[]
        for(let i=0;i<=32;i++)pts.push(x+i*2.7,59-34*Math.sin(i*Math.PI/32))
        c.setLineDash([2,4]);path(c,gold,2,...pts);c.setLineDash([])
        const a=x+41
        glow(c,a,25,27,'#ffbd4499')
        ;['00100','01110','11111','01110','01010'].forEach((row,j)=>
          [...row].forEach((bit,k)=>{if(bit==='1')box(a-10+4*k,15+4*j,4,4,gold)}))
        box(a-2,23,4,4,light)
      }
      for(let x=0;x<320;x+=28)box(x,73,4,31,ink)
      box(0,68,320,8,ink);box(0,68,320,2,'#e89b66')
      leaves(4,70,1);leaves(317,60,-1)
      break
    case 'turntable':
      wash(0,104,'#56273a','#be6542','#f5a451')
      for(const x of [74,248]){
        rect(c,x-32,8,64,79,27,gold);rect(c,x-28,12,56,72,23,'#517071')
        path(c,'#ffecb95c',4,x+9,22,x-19,58)
        box(x-4,80,8,18,ink);box(x-19,96,38,4,ink)
        rect(c,x-23,57,46,31,9,'#722639')
        rect(c,x-20,55,40,22,6,'#bd4040')
        path(c,ink,4,x-26,70,x-26,82,x+26,82,x+26,70)
      }
      rect(c,10,28,18,54,8,light)
      for(let y=36;y<80;y+=10)path(c,y%20===16?red:pine,5,12,y,26,y-6)
      festoon(false);notes(104,71)
      break
    case 'musicbox':
      night();sill(78)
      for(let i=0;i<4;i++){
        const x=38+i*23
        box(x,43+i%2*7,11,40,'#90553a');oval(x+5,43+i%2*7,10,5,gold)
      }
      glow(c,157,56,60,'#ffbf56b3')
      rect(c,116,74,83,21,4,'#732f30')
      oval(157,74,43,7,gold);oval(157,74,35,4,'#a5582e')
      oval(157,53,30,5,'#ffe59555')
      disk(c,157,24,6,ink);disk(c,152,19,3,ink)
      path(c,ink,4,157,30,159,45,156,60,159,72)
      path(c,ink,3,133,29,158,35,173,29,180,18)
      shape(ink,154,32,162,32,162,43,179,54,159,57,136,53,154,43)
      path(c,ink,3,162,49,178,62,188,59)
      notes(194,52)
      break
    case 'pager':
      windowLight()
      for(const x of [94,175]){
        oval(x,91,40,5,'#662f2b88')
        oval(x,68,32,24,x===94?'#356467':'#b44132')
        oval(x,65,34,9,light);oval(x,65,30,6,'#e69734')
        for(let i=0;i<6;i++)oval(x-19+i*7,65+i%2*2,3,1.4,i%2?pine:light,.32)
        steam(x-8,55)
      }
      rect(c,227,57,58,34,6,ink);rect(c,233,62,46,23,3,'#325950')
      glow(c,255,72,30,'#baff85a0')
      for(const x of [245,259]){
        rect(c,x,65,10,16,2,light);box(x+2,67,6,12,pine)
      }
      box(259,72,10,2,light)
      leaves(4,46,1)
      break
    case 'epilogue':
      night();street(77,['#834449','#734663','#2a5364'])
      street(104,['#8c4033','#74384a','#224150'])
      for(let x=3;x<320;x+=25){
        box(x,88,14,16,'#ffb64e');box(x+6,88,2,16,'#804231')
        glow(c,x+7,94,14,'#ffba6a88')
      }
      festoon(true);leaves(0,70,1);leaves(320,70,-1)
      break
  }
  // Dry brush marks and a feathered paper edge, all at logical resolution.
  for(let i=0;i<2200;i++){
    const x=random()*320,y=random()*104
    box(x,y,.6+random()*3,.45+random(),i%2?'#fff9d515':'#5a193317')
  }
  for(let x=0;x<320;x++){
    box(x,0,1,random()*3,'#fff1c99c')
    box(x,104,1,-random()*3,'#fff1c99c')
  }
  if(reply)for(const [x,y] of [[30,26],[278,17],[290,29]])glint(x,y,4)
}
