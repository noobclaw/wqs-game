import {devices,tools} from './engine/contracts.js'
import {pending} from './engine/repairEngine.js'
const art={}
export async function preload(){
  const names=[...Object.keys(devices),...Object.keys(devices).map(d=>d+'-front'),...tools,
    ...Object.keys(devices).slice(1).flatMap(d=>[d+'-lid',d+'-inside']),
    'gear','cover','open','lock','screw','emblem','guard','blades','walnut','mat',...Array.from({length:5},(_,i)=>'dish'+i)]
  await Promise.all(names.map(n=>{
    const img=art[n]=new Image()
    img.src='assets/'+n+'.png'
    return img.decode()
  }))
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
  for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
  c.strokeStyle=color;c.lineWidth=width;c.lineJoin='round';c.lineCap='round';c.stroke()
}
function sprite(c,id,x,y,w,h=w,angle=0){
  c.save();c.translate(x,y);c.rotate(angle);c.drawImage(art[id],-w/2,-h/2,w,h);c.restore()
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
  fan:{axle:[393,347],motor:[222,258],switch:[562,237],joint:[579,476],wire:[320,543],board:[187,421]}
}
function mounts(id){
  const [x,y]={cassette:[292,252],torch:[264,160],clock:[201,201],fan:[201,201]}[id]||[295,211]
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
  sprite(c,id==='cassette'?'open':id+'-inside',400,370,800,740)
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
  if(['oxide','dust'].includes(issue)){
    for(let i=0;i<38;i++)disk(c,39*Math.sin(i*2.34),24*Math.cos(i*3.6),4+i%9,issue==='dust'?'#d4c6a6b5':'#488964dd')
  }else if(issue&&issue!=='blown')path(c,'#501f14',7,-15,-31,6,-11,-8,7,13,29)
}
function interior(c,j){
  board(c,j.device)
  c.shadowColor='transparent'
  for(const [id,[x,y]] of Object.entries(sockets[j.device])){
    const fault=pending(j).find(f=>f.id===id)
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
    component(c,id,issue);c.restore()
  }
}
export function alive(c,id,t,working=true){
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
      if(t<.8)glow(c,-272,-166,330,'#fffde5')
      c.save();c.translate(231,Math.min(179,t*248));c.rotate(.15)
      rect(c,-86,-86,172,197,3,'#fff8df');rect(c,-75,-74,150,145,1,metal(c,74,['#31576c','#f4b761']))
      disk(c,19,-29,23,'#ffde87');path(c,'#20473d',28,-61,45,-24,3,8,35,48,14,59,53);c.restore()
    }
  }
  c.restore()
}
export function render(c,j,t,fx,tool,focus,reduced){
  c.clearRect(0,0,390,480)
  const age=t-fx.time
  const failed=j.stage==='teardown'&&fx.type==='power'&&age<1.05
  const progress=Math.min(1,age/.43)
  const phase=reduced?1:t
  const flying=fx.type==='screw'&&progress<1&&!reduced
  c.save()
  c.shadowColor='#070a09b8';c.shadowOffsetY=9;c.shadowBlur=14
  if(j.stage==='diagnostic'||failed||j.powerOk||(!flying&&j.stage==='reassemble'&&!j.coverRemoved&&!j.out.some(Boolean))){
    c.translate(195,226);c.scale(.42,.42)
    if(failed&&!reduced)c.translate(Math.sin(t*42)*5,0)
    if(!failed&&!j.powerOk)sprite(c,j.device,0,0,938,675)
    else alive(c,j.device,phase,j.powerOk)
    c.restore()
    if(!failed&&!j.powerOk)glow(c,195,380,74+Math.sin(phase*3)*6,'#fdc65a4a')
    if(failed){glow(c,195,380,48,'#ff713a');disk(c,195,380,11,'#ef583c')}
    return
  }
  let count=j.out.filter(Boolean).length
  if(flying&&j.out[fx.target])count--
  sprite(c,'dish'+count,307,78,130)
  c.restore()
  const opening=fx.type==='cover'&&!reduced&&progress<1
  const eased=1-(1-progress)**3
  const slide=opening?(j.coverRemoved?eased:1-eased):j.coverRemoved?1:0
  function lid(){
    c.save();c.translate(195-96*slide,282-157*slide);c.rotate(-.21*slide)
    c.shadowColor='#040806bd';c.shadowBlur=16;c.shadowOffsetY=8
    sprite(c,j.device==='cassette'?'cover':j.device+'-lid',0,0,352-57*slide,325.6-53*slide)
    c.restore()
  }
  if(slide===1)lid()
  c.save();c.translate(195,282);c.scale(.44,.44)
  if(slide>0){
    c.shadowColor='#040806a0';c.shadowOffsetY=9;c.shadowBlur=14
    c.translate(-400,-370)
    interior(c,j)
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
      const a=j.out[i]?progress:1-progress
      sprite(c,'screw',x+(307-x)*a,y+(78-y)*a-54*Math.sin(a*Math.PI),25-6*a,25-6*a,a*tau*2)
    }else if(!j.out[i])sprite(c,'screw',x,y,26)
    if(j.out[i]===(j.stage==='reassemble'))disk(c,x,y,18,'#ffc25f',1.7)
  })
  if(j.coverRemoved){
    for(const f of pending(j)){
      const [x,y]=position(sockets[j.device][f.id])
      disk(c,x,y,19,'#ff6946',2.5);disk(c,x,y,22+Math.sin(phase*4),'#ffdb98',1)
    }
    if(focus&&sockets[j.device][focus])disk(c,...position(sockets[j.device][focus]),25,'#7fffc0',2)
    if(tool==='inspect')for(const [x,y] of Object.values(sockets[j.device]).map(position)){
      disk(c,x,y,6,'#14291f');disk(c,x,y,4,'#ffcc77')
    }
    if(fx.type==='part'&&age<.52&&!reduced){
      const [x,y]=position(sockets[j.device][fx.target])
      for(let i=0;i<17;i++)disk(c,x+Math.cos(i*4)*age*84,y+Math.sin(i*4)*age*82+age*age*69,2*(1-age/.53),fx.tool==='solder'?'#ffad39':'#b3ffce')
      sprite(c,fx.tool,x+17+age*56,y-14-age*62,62,62,-age)
    }
  }
}
