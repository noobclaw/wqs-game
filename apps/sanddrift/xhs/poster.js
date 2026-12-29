import {painter,palettes} from './engine/paint.js'
import {levels} from './engine/levels.js'

export function poster(r,theme,star){
 const canvas=document.createElement('canvas')
 canvas.width=1080;canvas.height=1440
 const c=canvas.getContext('2d'),p=palettes[theme]
 function text(value,x,y,size,color='#fff6e6',weight=600){
  c.font=weight+' '+size+'px "PingFang SC",sans-serif'
  c.fillStyle=color;c.fillText(String(value),x,y)
 }
 c.fillStyle=p[1];c.fillRect(0,0,1080,1440)
 c.fillStyle='#fff2dd';c.fillRect(50,50,980,845)
 c.fillStyle='#f7b74e';c.beginPath();c.arc(817,308,107,0,Math.PI*2);c.fill()
 for(let i=1;i<=4;i++){
  c.strokeStyle='#95612d66';c.lineWidth=2;c.beginPath();c.arc(817,308,108+16*i,0,Math.PI*2);c.stroke()
 }
 text('禅意流沙',105,192,98,'#17383d',800)
 const label=!r?'百关挑战':r.mode==='zen'?'无尽禅境':(r.mode==='daily'?'每日一关':'解压拼图')+'   ·   第 '+r.level+' 关'
 text(label,110,272,39,'#905230')
 if(r){
  const art=document.createElement('canvas')
  art.width=384;art.height=576
  const grid=Uint8Array.from(r.grid,v=>parseInt(v,16))
  painter(art,p,false,true)({level:levels[r.level-1],grid,tone:grid.map((_,i)=>i*157%256)})
  c.drawImage(art,0,358,384,218,50,340,980,555)
 }else{
  for(let j=0;j<5;j++){
   c.fillStyle=p[3+j]
   c.beginPath()
   for(let x=0;x<=980;x++)c.lineTo(50+x,507+j*76+Math.sin(x*.008+j*1.9)*62)
   c.lineTo(1030,895);c.lineTo(50,895);c.fill()
  }
 }
 text(star?'✦  星辉流沙':!r?'✦  初见沙海':r.combo>=3?'✦  极光织梦师':r.won?'✦  逐浪筑桥师':'✦  听潮旅人',66,1000,51,'#ffd395')
 const items=r?[['得分',r.score],['连壁',r.clears],['连击','×'+r.combo],['落块',r.moves]]:
  [['关卡',100],['机关',4],['配色',5],['沙瓶',10]]
 items.forEach(([k,v],i)=>{
  const x=66+i*248
  text(k,x,1110,38,'#c4d7d8')
  text(v,x,1210,String(v).length>5?47:75)
 })
 c.fillStyle='#ffffff45';c.fillRect(66,1277,948,2)
 text('同色细沙，连起两岸。你能连消几次？',66,1366,42)
 return canvas
}
