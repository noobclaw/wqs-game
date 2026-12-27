export function card(canvas,snapshot,palette,text,score,name){
 canvas.width=1080;canvas.height=1350
 const c=canvas.getContext('2d')
 c.fillStyle=palette[2];c.fillRect(0,0,1080,1350)
 // Frame the occupied portion, preserving the complete horizontal bridge.
 const {grid,tone}=snapshot
 const top=Math.floor(grid.findIndex(v=>v>0)/96)
 const rows=Math.min(144,Math.max(44,144-top+8))
 const scale=1000/rows
 c.fillStyle='#dfa636ab';c.beginPath();c.arc(285,188,121,0,Math.PI*2);c.fill()
 c.strokeStyle='#b3814e55';c.lineWidth=3
 for(let i=1;i<=4;i++){
  c.beginPath();c.arc(285,188,121+i*18,0,Math.PI*2);c.stroke()
 }
 c.strokeStyle='#263840';c.lineWidth=6
 for(const [x,y,r] of [[580,170,32],[643,150,21],[685,164,13]]){
  c.beginPath();c.moveTo(x-r,y-r*.35)
  c.quadraticCurveTo(x-r*.24,y-r*.3,x,y+r*.2)
  c.quadraticCurveTo(x+r*.5,y-r*.35,x+r,y-r*.35);c.stroke()
 }
 for(let i=0;i<grid.length;i++){
  const v=grid[i]
  if(!v)continue
  const x=i%96*11.25,y=1000-(144-Math.floor(i/96))*scale
  c.fillStyle=v===6?'#6c7071':v>6?'#9bdff8':palette[v+2];c.fillRect(x,y,12,scale+1)
  c.fillStyle='rgba(0,0,0,'+(tone[i]/1800)+')';c.fillRect(x,y,12,scale+1)
 }
 c.fillStyle='#efe9dd';c.fillRect(0,1000,1080,350)
 c.fillStyle='#152026';c.font='102px Baskerville,serif';c.fillText('SandDrift',64,1166)
 c.font='bold 84px sans-serif';c.textAlign='right';c.fillText(score,1010,1166,470)
 c.font='38px sans-serif';c.fillText(name,1010,1270,460)
 c.textAlign='left';c.fillText(text,68,1270,510)
}
