export function shouldShowTouch(pref,env){
 return pref==='on'||pref==='auto'&&Boolean(env.maxTouchPoints>0||env.coarsePointer||env.width<=900)
}

export class TouchControls{
 constructor(root){
  this.root=root
  this.pointers=new Map()
  this.root.hidden=true
 }
 sync(phase,g,pref,env){
  const visible=!!g&&!g.overlay&&!g.result&&(phase==='raid'||phase==='range')&&shouldShowTouch(pref,env)
  if(this.game!==g||!visible&&this.pointers.size)this.release()
  this.game=g
  if(this.root.hidden!==!visible)this.root.hidden=!visible
  if(g)g.touchVisible=visible
 }
 down(e){
  if(this.root.hidden||e.button!==0)return
  const el=e.target.closest?.('[data-touch],.stick')
  if(!el||!this.root.contains(el))return
  e.preventDefault()
  for(const held of this.pointers.values())if(held===el)return true
  this.pointers.set(e.pointerId,el)
  el.setPointerCapture(e.pointerId)
  el.classList.add('pressed')
  const g=this.game,key=el.dataset.touch
  if(key){
   const code=key==='Swap'?(g.gun===g.save.gun?'Digit2':'Digit1'):key
   g.key(code)
   g.keys.delete(code)
  }else this.move(e)
  return true
 }
 move(e){
  const el=this.pointers.get(e.pointerId)
  if(!el)return false
  if(el.dataset.touch)return true
  const g=this.game,r=el.getBoundingClientRect(),radius=r.width*.36
  const dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2
  const len=Math.hypot(dx,dy),mag=Math.min(1,len/radius)
  const x=dx/(len||1),y=dy/(len||1)
  el.firstElementChild.style.transform='translate('+x*mag*radius+'px,'+y*mag*radius+'px)'
  if(el.id==='stick-move'){
   g.touchMove=mag>.06?{x:x*mag,y:y*mag}:null
   g.touchSprint=mag>.85
  }else{
   if(mag>.06){
    g.touchAim={x,y}
    g.p.a=Math.atan2(y,x)
    g.aimPoint={x:g.p.x+x*280,y:g.p.y+y*280}
    g.aimDistance=280
    g.holstered=false
   }
   if(mag>.38&&!g.firing){g.tap=true;g.cancelHeal()}
   g.firing=mag>.38
  }
  return true
 }
 up(e){
  const id=e.pointerId,el=this.pointers.get(id)
  if(!el)return false
  this.pointers.delete(id)
  el.classList.remove('pressed')
  if(el.hasPointerCapture?.(id))el.releasePointerCapture(id)
  const g=this.game
  if(!el.dataset.touch)el.firstElementChild.style.transform=''
  if(el.id==='stick-move'){g.touchMove=null;g.touchSprint=false}
  if(el.id==='stick-aim'){
   g.firing=false
   if(e.type!=='pointerup')g.tap=false
  }
  return true
 }
 release(){
  for(const pointerId of this.pointers.keys())this.up({pointerId})
 }
}
