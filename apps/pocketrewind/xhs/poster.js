import {art} from './deviceRenderer.js'
import {stories} from './engine/stories.js'
export function poster(job,r,t,quote){
  const canvas=document.createElement('canvas')
  canvas.width=1080;canvas.height=1440
  const c=canvas.getContext('2d'),ink='#183f34',rust='#ab472e'
  function text(str,x,y,size,width=940,color=ink){
    c.font='bold '+size+'px "Kaiti SC","STKaiti","Songti SC",serif'
    c.fillStyle=color;c.textAlign='center';c.fillText(str,x,y,width)
  }
  const paper=c.createRadialGradient(540,670,140,540,670,970)
  paper.addColorStop(0,'#fffaeb');paper.addColorStop(1,'#ead3a5')
  c.fillStyle=paper;c.fillRect(0,0,1080,1440)
  for(let i=0;i<1080;i+=60){
    c.fillStyle=i%120?ink:rust
    c.fillRect(i,0,40,18);c.fillRect(i,1422,40,18)
  }
  c.strokeStyle=ink;c.lineWidth=4;c.strokeRect(34,40,1012,1360)
  text('◀◀   复古修复工坊 · 解压物语',540,120,40)
  text(r?t[job.device]+' · 修复证书':'旧物修复挑战书',540,237,81)
  const who=stories['zh-Hans'][job.device]
  text(r?(job.daily?'每日盲盒  /  '+job.daily:job.sandbox?'自由拆解':who.name+'的委托  /  0'+r.id.slice(-1)):'十台老物件，三十封街坊来信',540,310,39,885,rust)
  c.save();c.translate(540,610)
  for(let i=0;i<96;i++){c.rotate(Math.PI/48);c.fillStyle='#cc923250';c.fillRect(-2,-279,5,i%3?22:46)}
  const img=art[job.device]
  const draw=()=>{
    if(!img.naturalWidth)return
    c.save();c.translate(540,610);c.rotate(-.08)
    c.shadowColor='#49220566';c.shadowOffsetY=21;c.shadowBlur=32
    const s=Math.min(835/img.naturalWidth,530/img.naturalHeight)
    c.scale(s,s);c.drawImage(img,-img.naturalWidth/2,-img.naturalHeight/2);c.restore()
  }
  c.restore()
  const finish=()=>{
    draw()
    c.save();c.translate(870,826);c.rotate(-.22);c.beginPath();c.arc(0,0,105,0,2*Math.PI)
    c.fillStyle='#fff1d3';c.fill();c.lineWidth=8;c.strokeStyle=rust;c.stroke()
    text('✦',0,-14,61,130,rust);text(r?(r.accuracy===100?'巧手匠人':'旧物医师'):'等你接单',0,42,37,164,rust)
    c.restore()
    text(quote||who.memory,540,1004,44,910,rust)
    c.fillStyle=ink;c.fillRect(85,1057,910,3)
    const stats=r?[[r.score,'工坊分'],[r.combo,'连击'],[r.accuracy+'%','精准度'],[r.seconds+'秒','用时']]:[['10','设备'],['30','委托'],['5','工具'],['2','模式']]
    stats.forEach(([n,label],i)=>{text(n,197+228*i,1160,57,205);text(label,197+228*i,1222,35,195,rust)})
    text(!job.profile.hideName&&job.profile.name?'修复师  /  '+job.profile.name:'让旧日的声音，再响一次。',540,1341,43,880)
  }
  finish()
  return canvas
}
