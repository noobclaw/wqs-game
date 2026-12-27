import {alive} from '../deviceRenderer.js'
export function certificate(canvas,j,text,seconds,time){
  const c=canvas.getContext('2d'),ink='#194436',rust='#9f452a'
  const label=(str,x,y,size,max=940,color=ink,face='Georgia,serif')=>{
    c.font='bold '+size+'px '+face;c.fillStyle=color;c.textAlign='center';c.fillText(str,x,y,max)
  }
  c.fillStyle='#f6eed8';c.fillRect(0,0,1080,1350)
  c.strokeStyle=ink;c.lineWidth=5;c.strokeRect(25,25,1030,1300)
  c.lineWidth=2;c.strokeRect(38,38,1004,1274)
  c.fillStyle=ink;c.fillRect(80,168,920,4);c.fillRect(80,1038,920,4);c.fillRect(540,1070,2,190)
  label('◀◀  Pocket Rewind',293,129,46,420)
  label(j.profile.hideName||!j.profile.name?(j.daily?j.daily:j.sandbox?text.sandbox:text.job+'  /  0'+j.id.slice(-1)):j.profile.name,783,127,33,381,ink,'monospace')
  label(text.cert,540,285,86)
  label(text[j.device].toUpperCase(),540,364,39,900,'#80512c','sans-serif')
  c.save();c.translate(540,699)
  for(let i=0;i<108;i++){c.rotate(Math.PI/54);c.fillStyle='#c8873c99';c.fillRect(-2,-292,4,i%3?26:50)}
  c.shadowColor='#49300daf';c.shadowBlur=32;c.shadowOffsetY=23
  c.rotate(-.11);c.scale(.86,.86);alive(c,j.device,time,true,j.id);c.restore()
  c.save();c.translate(873,898);c.rotate(-.21);c.beginPath();c.arc(0,0,110,0,Math.PI*2)
  c.fillStyle='#f5ecd6';c.fill();c.lineWidth=8;c.strokeStyle=rust;c.stroke()
  label('✓',0,-22,69,120,rust);label(text.tested,0,29,36,178,rust);label(text.repaired,0,68,25,170,rust,'monospace')
  c.restore()
  for(const [x,title,value,note] of [
    [302,text.fixed,j.faults.length+'/'+j.faults.length,Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')],
    [776,text.learned,String(j.learned.length),j.steps+' '+text.steps]]){
    label(title,x,1126,39,425,ink,'sans-serif');label(value,x,1212,80,414);label(note,x,1282,32,390,rust,'monospace')
  }
}
