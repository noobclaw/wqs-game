// Glass profile, sky, horizon, solar disc, three strata and a foreground motif.
export const scenes=[
 [0,'#739eb1','#ffe8b9','#fff2b0','#dfa256','#c35a38','#74383a','palm',74,99],
 [1,'#cc6751','#ffca81','#fff2bb','#d07946','#9b4439','#482e41','arch',119,94],
 [2,'#175280','#97edf2','#e1fff9','#80bedc','#396899','#202d59','pine',76,90],
 [3,'#548f9f','#fbe3b9','#fff1ac','#518992','#24506a','#102e45','sail',119,114],
 [4,'#45396d','#f9a5ab','#ffe6c4','#a775aa','#593e80','#262042','spire',93,95],
 [2,'#494672','#e88369','#ffeab5','#bd5551','#773e59','#2e2246','cactus',115,116],
 [1,'#244554','#ffca83','#ffeaba','#74ac9a','#376859','#133b42','pine',106,84],
 [0,'#0a2748','#55dabb','#cef3ff','#5297ac','#30488c','#162550','light',81,110],
 [3,'#804b72','#ffada2','#fff8de','#c86a6b','#823761','#382848','sail',74,107],
 [4,'#162641','#7899b7','#ffde85','#d49a4c','#805443','#262638','arch',100,104]
]
const profiles=[
 'M78 41L78 62C78 80 37 70 37 122L37 195Q37 216 56 216H144Q163 216 163 195V122C163 70 122 80 122 62V41Z',
 'M76 41V55C76 78 22 80 22 145Q22 194 62 216H138Q178 194 178 145C178 80 124 78 124 55V41Z',
 'M79 41V63L34 100V190L57 216H143L166 190V100L121 63V41Z',
 'M76 41V62Q76 71 52 77Q27 81 27 104V195Q27 216 50 216H150Q173 216 173 195V104Q173 81 148 77Q124 71 124 62V41Z',
 'M82 41V62C82 98 26 123 26 167Q26 197 55 216H145Q174 197 174 167C174 123 118 98 118 62V41Z'
]
export function bottle(canvas,id,landscape,mask,width=400){
 const [profile,sky,horizon,sun,far,mid,ink,motif,sx,sy]=scenes[id-1]
 if(canvas.width!==width)canvas.width=width
 if(canvas.height!==width*1.25)canvas.height=width*1.25
 let c=canvas.getContext('2d')
 c.setTransform(width/200,0,0,width/200,0,0)
 const path=(color,d)=>{c.fillStyle=color;c.fill(new Path2D(d))}
 const disc=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
 const skyLight=c.createLinearGradient(0,0,0,170)
 skyLight.addColorStop(0,sky);skyLight.addColorStop(1,horizon)
 const glass=new Path2D(profiles[profile])
 const bg=c.createRadialGradient(100,100,0,100,140,150)
 bg.addColorStop(0,sky);bg.addColorStop(1,'#101e29')
 c.fillStyle=bg;c.fillRect(0,0,200,250)
 c.fillStyle='#0004';c.beginPath();c.ellipse(100,219,69,6,0,0,7);c.fill()
 path('#ae7348','M79 24H121L118 48H82Z')
 c.fillStyle='#ebbc84';c.fillRect(79,23,42,4)
 c.fillStyle='#683d2f77'
 for(let i=0;i<37;i++)c.fillRect(82+i*17%36,28+i*7%11,1.5,1)
 // Draw into a reusable plate. Composite the full plate into the glass silhouette.
 const base=c
 for(const layer of [landscape,mask]){
  if(layer.width!==width)layer.width=width
  if(layer.height!==canvas.height)layer.height=canvas.height
  const pen=layer.getContext('2d')
  pen.setTransform(width/200,0,0,width/200,0,0)
  // The opaque sky repaints the landscape. Only the silhouette retains alpha.
  if(layer===mask)pen.clearRect(20,39,160,179)
 }
 c=landscape.getContext('2d')
 c.fillStyle=skyLight;c.fillRect(0,0,200,230)
 for(let i=0;i<58;i++)disc((i*37+id*11)%200,51+i*17%75,.3+i%3*.23,'#fff9')
 disc(sx,sy,28,sun+'42');disc(sx,sy,21,sun)
 const sea=['sail','light'].includes(motif)
 for(let j=0;j<3;j++){
  c.beginPath();c.moveTo(0,220)
  for(let x=0;x<=200;x++){
   const angle=x*.044+id+j*2
   const hills=10*Math.sin(angle)+6*Math.sin(angle*2.1)+Math.cos(x*.7)*.5
   const peak=profile===2?Math.abs((x+j*24)%60-30)-16:0
   c.lineTo(x,sea&&j===1?151:132+j*25+hills+peak)
  }
  c.lineTo(200,220);c.fillStyle=[far,mid,ink][j];c.fill()
 }
 if(sea){
  c.fillStyle=sun+'aa'
  for(let j=0;j<12;j++)c.fillRect(sx-8+Math.sin(j)*5,152+j*1.6,10+Math.sin(j*2)*6,.8)
 }
 c.save()
 if(sx>100){c.translate(200,0);c.scale(-1,1)}
 if(motif==='sail')path(ink,'M110 161H149L141 168H117ZM128 158V117L111 158ZM131 158V126L146 158Z')
 if(motif==='light')path(ink,'M116 194L121 125H135L141 194ZM115 124L128 112L141 124ZM119 126H137V136H119Z')
 if(motif==='palm')path(ink,'M119 200Q114 155 132 128Q121 157 128 200ZM131 130Q94 115 94 144Q109 128 131 130Q106 134 111 151Q121 135 131 130Q151 130 157 144Q161 126 131 130Q145 118 155 124Q146 110 131 130Q118 105 106 116Q119 114 131 130')
 if(motif==='cactus')path(ink,'M123 198V163Q105 165 105 148V141Q109 135 112 141V148Q112 157 123 155V127Q128 119 133 127V149Q143 149 143 140V132Q147 126 150 132V141Q150 157 133 157V198Z')
 if(motif==='arch')path(ink,'M34 196L51 139L62 123L75 120L92 139L96 189L83 189Q79 135 68 140Q55 144 55 196Z')
 if(motif==='spire')path(ink,'M110 190L109 154L119 139L127 104L136 135L148 157L145 190ZM53 190L67 131L84 191Z')
 if(motif==='pine')for(const [x,h] of [[45,41],[57,26],[119,56],[134,73],[148,39]]){
  for(let j=0;j<4;j++){
   const y=191-h+j*h*.16,w=h*(.09+.023*j)
   path(ink,`M${x} ${y}l${w} ${h*.55}h${-2*w}Z`)
  }
 }
 c.restore()
 for(let i=0;i<3;i++){
  c.save();c.translate((sx>100?61:106)+i*9,104-i*5)
  path(ink,'M-6 -2Q-2 -2 0 0Q3 -3 6 -2Q2 -1 0 2Z');c.restore()
 }
 // Fixed grain positions make thumbnails and exports match.
 let seed=id
 for(let j=0;j<9600;j++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  c.fillStyle=j%2?'#0002':'#fff3'
  c.fillRect(seed%200,50+(seed>>>12)%170,.72,.78)
 }
 const sheen=c.createLinearGradient(28,0,172,0)
 for(const [k,v] of [[0,'#04163199'],[.14,'#ffffff72'],[.21,'#fff0'],[.8,'#fff0'],[.93,'#ffffff55'],[1,'#13243099']])sheen.addColorStop(k,v)
 c.fillStyle=sheen;c.fillRect(0,0,200,225)
 c=mask.getContext('2d')
 c.fillStyle='#fff';c.fill(glass)
 c.setTransform(1,0,0,1,0,0)
 c.globalCompositeOperation='source-in'
 c.drawImage(landscape,0,0)
 c.globalCompositeOperation='source-over'
 c=base
 c.drawImage(mask,0,0,200,250)
 c.lineWidth=3;c.strokeStyle='#ebfdffbc';c.stroke(glass)
 c.fillStyle='#deffffaa';c.fillRect(72,37,56,9);c.fillRect(76,39,45,2)
}
