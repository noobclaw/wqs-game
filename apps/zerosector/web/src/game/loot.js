import {neededItems} from '../core/hideout.js'
import {colors,items} from '../core/items.js'
import {size,value,quickTransfer,lootAll,move,fits} from '../core/inventory.js'
import {cash,translate,names} from '../core/i18n.js'
import {icon,symbol} from './icons.js'
import {$,button,toast,needBadge} from './ui.js'
export class LootPanel{
 constructor(g){
  this.needed=neededItems(g.save)
  this.game=g;this.tr=translate(g.save.lang)
  this.grids={box:g.loot.g,pack:g.pack,safe:g.safe}
  const t=this.tr
  const pane=(k,name)=>{
   const grid=this.grids[k]
   return `<div class="gridhead">${name}<b id="sum-${k}"></b></div>`+(grid.w?`<div class="grid" id="${k}" style="--w:${grid.w};--h:${grid.h}"></div>`:`<p>${t('已丢包','Pack dropped')}</p>`)
  }
  const left=g.loot.empty?t('地面','Ground'):t(...names[g.loot.type])
  $('overlay').innerHTML=`<article class="inventory" style="--rows:${Math.max(g.pack.h+g.safe.h,g.loot.g.h+1)};--cols:${g.loot.g.w};--total:${g.loot.g.w+Math.max(4,g.pack.w)}"><div class="cap">${t('战术物资','Field inventory')}<small>LIVE　 /　${t('战局进行中','RAID ACTIVE')}</small>${button('interact','×')}</div>
  <div class="inventorybody"><section>${pane('box',left)}<div id="detail"></div><div class="take">${button('take',t('一键拾取','Take'))}${button('all',t('全部搜刮','Loot All'),'primary')}</div></section>
  <section>${pane('pack',t('背包','Backpack'))}<div class="protected">${pane('safe',symbol('lock')+t('安全箱','Safe box'))}</div></section></div>
  <footer>${button('rotate','R　'+t('旋转','Rotate'))}${button('drop','X　'+t('丢弃','Drop'))}<small>${t('右键 / 双击快速转移　·　拖出丢弃','Right click / double click to transfer · Drag out to drop')}</small>${button('interact',t('关闭','Close')+'　F')}</footer></article>`
  this.elements=new Map()
  this.paint()
 }
 paint(){
  // Healing can finish while the inventory is open.
  const {box,pack,safe}=this.grids
  if(this.elements.size>box.list.length+pack.list.length+safe.list.length){
   for(const [i,el] of this.elements)if(!this.owner(i)){
    if(this.drag?.i===i)this.cancel()
    if(this.selected===i){this.selected=null;$('detail').textContent=''}
    el.remove();this.elements.delete(i)
   }
  }
  document.querySelector('[data-act=take]').disabled=!this.selected
  document.querySelector('[data-act=all]').disabled=!this.grids.box.list.some(i=>i.known)
  for(const [key,g] of Object.entries(this.grids)){
   $('sum-'+key).textContent=key==='box'?'':cash(value(g))
   for(const i of g.list){
    let el=this.elements.get(i)
    if(!el){
     el=document.createElement('div');el.className='piece'
     this.elements.set(i,el)
     el.onpointerdown=e=>this.down(e,i)
     el.oncontextmenu=e=>{e.preventDefault();this.quick(i)}
     el.ondblclick=()=>this.quick(i)
     el.onpointerenter=()=>{if(!this.selected)this.describe(i)}
    }
    if(el.parentElement!==$(key))$(key).append(el)
    const [w,h]=size(i)
    Object.assign(el.style,{left:i.x/g.w*100+'%',top:i.y/g.h*100+'%',width:w/g.w*100+'%',height:h/g.h*100+'%'})
    el.classList.toggle('selected',this.selected===i)
    if(!i.known){
     if(i.progress&&!el.firstChild)el.innerHTML='<i class="scan"></i>'
     else if(!i.progress&&!el.firstChild)el.textContent='?'
     if(i.progress&&el.textContent==='?')el.innerHTML='<i class="scan"></i>'
     if(items[i.id].tier===4&&i.progress>.55)el.classList.add('slow')
     if(items[i.id].tier===5&&i.progress&&!this.game.save.reduce)el.classList.add('crimson')
     continue
    }
    const item=items[i.id],title=this.tr(item.zh,item.en)
    if(!el.classList.contains('known')){
     el.style.setProperty('--t',colors[item.tier]);el.classList.add('known')
     if(item.tier>=4&&key==='box'&&this.game.gold){
      const crimson=item.tier===5
      toast((crimson?'★★★ ':'★ ')+title.split(' · ')[0]+' '+cash(item.value))
      if(crimson)$('toast').classList.add('crimson')
      if(!this.game.save.reduce){
       el.classList.add(crimson?'relic':'golden')
       $('toast').classList.add('jackpot')
       $('box').classList.remove('burst','beam');void $('box').offsetWidth;$('box').classList.add(crimson?'beam':'burst')
      }
     }
     el.title=title+' · '+cash(item.value)
     el.innerHTML=icon(i.id)+(this.needed.has(i.id)?needBadge(this.tr):'')+'<span>'+cash(item.value)+'</span>'+symbol('lock')
    }
    el.classList.toggle('rot',!!i.rot)
   }
  }
 }
 describe(i){
  if(!i.known)return
  const it=items[i.id],detail=$('detail')
  const key=({shot:'3',aid:'3',medbox:'3',frag:'G',stim:'4',plate:'5'})[i.id]
  const hint=key==='3'?this.tr(' (按 3 可使用回血)',' (Press 3 to heal)'):key?this.tr(' (战场按 '+key+' 使用)',' (Use '+key+' in combat)'):''
  detail.textContent=this.tr(it.zh,it.en)+'    /    '+size(i).join(' × ')+'    /    '+cash(it.value)+hint
  Object.assign(detail.style,{color:colors[it.tier],height:'auto',minHeight:'40px',paddingBottom:'6px'})
 }
 owner(i){return Object.values(this.grids).find(g=>g.list.includes(i))}
 all(){
  const count=lootAll(this.grids)
  if(!count)return toast(this.tr('空间不足','No space'))
  this.game.sound.play('singlebullet1')
  this.selected=null;$('detail').textContent='';this.paint()
 }
 quick(i=this.selected){
  if(!i?.known)return
  const from=this.owner(i)
  if(quickTransfer(this.grids,i))this.changed(i,from)
  else toast(this.tr('空间不足','No space'))
 }
 changed(i,from){
  this.game.sound.play('singlebullet1',.36,1.4)
  if(from===this.grids.box&&this.owner(i)&&items[i.id].tier>=2)toast('+'+cash(items[i.id].value))
  this.selected=i;this.paint();this.describe(i)
 }
 down(e,i){
  if(!i.known||e.button!==0)return
  this.selected=i;this.describe(i);this.paint()
  this.drag={i,x:e.clientX,y:e.clientY,rot:i.rot}
 }
 dragMove(e){
  const d=this.drag
  if(!d)return
  const x=e.clientX,y=e.clientY
  if(!d.ghost&&Math.hypot(x-d.x,y-d.y)<5)return
  if(!d.ghost){
   d.ghost=document.createElement('div')
   d.ghost.className='ghost';d.ghost.innerHTML=icon(d.i.id)
   document.body.append(d.ghost)
  }
  d.pos=e
  const [w,h]=size(d.i,d.rot)
  Object.assign(d.ghost.style,{left:x+'px',top:y+'px'})
  d.ghost.classList.toggle('rot',!!d.rot)
  d.target=null
  for(const [key,g] of Object.entries(this.grids)){
   if(!g.w)continue
   const b=$(key).getBoundingClientRect()
   const cw=b.width/g.w,ch=b.height/g.h
   const inside=x>=b.left&&x<=b.right&&y>=b.top&&y<=b.bottom
   if(inside||!d.target&&g.list.includes(d.i)){
    Object.assign(d.ghost.style,{width:w*cw+'px',height:h*ch+'px'})
   }
   if(inside){
    const a=Math.min(g.w-w,Math.max(0,Math.round((x-b.left)/cw-w/2)))
    const j=Math.min(g.h-h,Math.max(0,Math.round((y-b.top)/ch-h/2)))
    d.target={g,a,j}
    d.ghost.classList.toggle('valid',fits(g,d.i,a,j,d.rot))
   }
  }
  if(!d.target)d.ghost.classList.remove('valid')
 }
 cancel(){this.drag?.ghost?.remove();this.drag=null}
 up(e){
  const d=this.drag
  if(!d?.ghost){this.cancel();return}
  this.dragMove(e)
  this.cancel()
  const from=this.owner(d.i)
  if(!d.target){
   const r=document.querySelector('.inventory').getBoundingClientRect()
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)this.drop()
   return
  }
  const {g,a,j}=d.target
  if(this.game.loot.empty&&g===this.grids.box){this.drop();return}
  if(move(from,g,d.i,a,j,d.rot))this.changed(d.i,from)
  else toast(this.tr('无法放置','Invalid placement'))
 }
 drop(){
  const i=this.selected
  if(!i)return
  this.cancel()
  if(move(this.owner(i),null,i)){
   this.elements.get(i).remove();this.elements.delete(i);this.selected=null
   $('detail').textContent='';this.paint()
  }
 }
 rotate(){
  const d=this.drag,i=this.selected
  if(d){d.rot=!d.rot;if(d.pos)this.dragMove(d.pos)}
  else if(i){
   const g=this.owner(i)
   if(move(g,g,i,i.x,i.y,!i.rot))this.changed(i,g)
   else toast(this.tr('空间不足','No space'))
  }
 }
}
