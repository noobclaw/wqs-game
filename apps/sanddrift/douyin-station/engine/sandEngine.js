export const W=96, H=144, DANGER_ROW=16, STONE=6, STEP=1000/60
const N=W*H
export const sand=c=>c>0&&c<STONE
export const tools=['magnet','vortex','leveler']
export const COST=40
function adjacent(i){
 const cells=[]
 if(i>=W)cells.push(i-W)
 if(i<N-W)cells.push(i+W)
 if(i%W)cells.push(i-1)
 if(i%W<W-1)cells.push(i+1)
 return cells
}
export const shapes={
 L:[[0,0],[0,1],[1,1],[2,1]], S:[[0,1],[1,1],[1,0],[2,0]],
 O:[[0,0],[1,0],[0,1],[1,1]], T:[[0,0],[1,0],[2,0],[1,1]],
 I:[[0,0],[1,0],[2,0],[3,0]], V:[[0,0],[0,1],[1,1]],
 P:[[0,0],[0,1],[1,1],[1,0],[2,0]], U:[[0,0],[0,1],[1,1],[2,1],[2,0]],
 J:[[0,1],[1,1],[2,1],[2,0]], B:[[0,0]]
}
export const width=p=>(1+Math.max(...shapes[p[0]].map(([x])=>x)))*8
export const origin=(piece,x)=>Math.max(0,Math.min(W-width(piece),Math.round(x-width(piece)/2)))

export function bridges(grid){
 const seen=new Uint8Array(N), queue=new Uint16Array(N), found=[]
 for(let root=0;root<N;root+=W){
  const color=grid[root]
  if(!sand(color)||seen[root])continue
  let end=1,right=false
  queue[0]=root;seen[root]=1
  function visit(i){
   if(!seen[i]&&grid[i]===color){seen[i]=1;queue[end++]=i}
  }
  for(let k=0;k<end;k++){
   const i=queue[k],x=i%W
   if(x)visit(i-1)
   if(x===W-1)right=true
   else visit(i+1)
   visit(i+W);visit(i-W)
  }
  if(right)found.push(queue.slice(0,end))
 }
 return found
}
export class SandEngine {
 constructor({level=null,pro=false,seed=Date.now(),mode=level?'puzzle':'zen'}={}){
  Object.assign(this,{level,pro,mode,seed:level?1:seed>>>0,grid:new Uint8Array(N),tone:new Uint8Array(N),
   score:0,combo:0,maxCombo:0,moves:0,clears:0,spent:0,phase:'idle',state:'playing',
   energy:0,prism:new Uint8Array(N),history:[],elapsed:0,dangerTicks:0,parity:0,active:0,index:0,events:[]})
  if(level){
   for(const [left,top,w,h] of level.stones)
    for(let y=top;y<top+h;y++)this.grid.fill(STONE,y*W+left,y*W+left+w)
   for(const [x,y,w,h,c] of level.ice??[])
    for(let dy=0;dy<h;dy++)for(let dx=0;dx<w;dx++)this.place((y+dy)*W+x+dx,STONE+c)
   for(const [x,y,r,c] of level.prisms??[]){
    for(let dy=-r;dy<=r;dy++){
     const mid=(y+dy)*W+x,span=r-Math.abs(dy)
     this.prism.fill(c,mid-span,mid+span+1)
    }
   }
   for(let y=level.surface;y<H;y++)for(let x=0;x<W;x++){
    const i=y*W+x
    if(!this.grid[i]&&(x<level.left||x>=level.right))this.place(i,level.color)
   }
   while(this.gravity()){}
   this.events.length=0
  }
  this.tray=level?[this.next(),this.next(),this.next()]:['L2','S3','O4']
 }
 get undoRemaining(){return this.pro?Infinity:3-this.spent}
 get grains(){return this.grid.reduce((n,v)=>n+(v>0&&v!==STONE),0)}
 random(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296}
 next(){
  if(this.level)return this.level.queue[this.index++]||null
  return 'LSOTIVPUJ'[Math.floor(this.random()*9)]+(1+Math.floor(this.random()*(this.clears>=5?5:4)))
 }
 place(i,c){this.grid[i]=c;this.tone[i]=this.random()*256}
 snapshot(){
  const {energy,score,combo,maxCombo,moves,clears,seed,index,parity,dangerTicks}=this
  return {grid:this.grid.slice(),tone:this.tone.slice(),tray:this.tray.slice(),energy,score,combo,maxCombo,moves,clears,seed,index,parity,dangerTicks}
 }
 drop(slot,x){
  const piece=this.tray[slot]
  if(!piece||!Number.isFinite(x)||this.state!=='playing'||this.phase!=='idle')return false
  const start=origin(piece,x), cells=[]
  for(const [dx,dy] of shapes[piece[0]])for(let j=0;j<8;j++)for(let k=0;k<8;k++){
   const i=(dy*8+j)*W+start+dx*8+k
   if(this.grid[i])return false
   cells.push(i)
  }
  this.remember()
  for(const i of cells)this.place(i,+piece[1])
  this.tray[slot]=this.next()
  this.moves++;this.combo=0;this.phase='fall';this.dangerTicks=0
  return true
 }
 remember(snapshot=this.snapshot()){
  this.history.push(snapshot)
  if(!this.pro&&this.history.length>3)this.history.shift()
 }
 get dominant(){
  const counts=[0,0,0,0,0,0]
  for(const c of this.grid)if(sand(c))counts[c]++
  return counts.indexOf(Math.max(...counts))
 }
 canUse(tool){
  if(!tools.includes(tool)||this.phase!=='idle'||this.state!=='playing'||this.energy<COST)return false
  if(tool!=='magnet')return this.grid.some(sand)
  const color=this.dominant
  return color!==0&&this.grid.some((v,i)=>v===color&&i<N-W&&this.grid[i+W]<STONE&&this.grid[i+W]!==color)
 }
 use(tool){
  if(!this.canUse(tool))return false
  const g=this.grid,t=this.tone,peak=g.findIndex(sand)
  const before=this.snapshot()
  const x=peak%W,y=Math.floor(peak/W),cells=[]
  if(tool==='vortex'){
   for(let j=y;j<=Math.min(y+14,H-1);j++)for(let a=0;a<W;a++){
    const i=j*W+a
    if((a-x)**2+(j-y)**2<=196&&sand(g[i])){
     cells.push(i);g[i]=t[i]=0
    }
   }
  }else if(tool==='magnet'){
   // Compress each uninterrupted column, displacing other minerals upward.
   const color=this.dominant
   for(let a=0;a<W;a++){
    let bottom=N-W+a
    for(let i=bottom;i>=0;i-=W){
     if(g[i]>=STONE){bottom=i-W;continue}
     if(g[i]!==color)continue
     if(i!==bottom){
      const other=g[bottom],tone=t[bottom]
      this.transfer(i,bottom)
      g[i]=other;t[i]=tone;cells.push(bottom)
     }
     bottom-=W
    }
   }
  }else{
   // Roll exposed grains over shallow terraces. Each move lowers the grain,
   // and the path one cell above the terrace must be clear of obstacles.
   for(let pass=0;pass<32;pass++){
    let changed=false
    const dir=pass%2?-1:1
    for(let a=dir>0?0:W-1;a>=0&&a<W;a+=dir){
     for(let i=a;i<N-W;i+=W){
      if(!sand(g[i])||(i>=W&&g[i-W]))continue
      let best=i
      for(const d of [dir,-dir]){
       for(let j=1;j<=16&&a+j*d>=0&&a+j*d<W;j++){
        let dst=i+j*d
        if(g[dst]>=STONE||(dst>=W&&g[dst-W]))break
        if(g[dst]||g[dst+W])continue
        while(dst<N-W&&!g[dst+W])dst+=W
        if(dst-dst%W>best-best%W)best=dst
        break
       }
      }
      if(best!==i){
       this.transfer(i,best);cells.push(best);changed=true
      }
      break
     }
    }
    if(!changed)break
   }
  }
  if(!cells.length)return false
  this.remember(before)
  this.events.push({type:tool,x,y,cells})
  this.energy-=COST;this.phase='fall';this.combo=0;this.dangerTicks=0
  return true
 }
 transfer(i,d){
  const c=this.grid[i],to=this.prism[d]||c
  this.grid[d]=to;this.tone[d]=this.tone[i];this.grid[i]=this.tone[i]=0
  if(c!==to){
   let e=this.events.at(-1)
   if(e?.type!=='spark'){e={type:'spark',cells:[]};this.events.push(e)}
   if(e.cells.length<80)e.cells.push(d)
  }
 }
 thaw(groups){
  const cells=[]
  const crack=(i,c)=>{
   if(this.grid[i]===STONE+c){this.grid[i]=c;cells.push(i)}
  }
  for(const group of groups)for(const i of group)
   for(const j of adjacent(i))crack(j,this.grid[i])
  // One connected shell of the matching mineral fractures as a unit.
  for(const i of cells)for(const j of adjacent(i))crack(j,this.grid[i])
  if(cells.length)this.events.push({type:'ice',cells})
 }
 undo(){
  if(!this.history.length||!this.undoRemaining||this.state!=='playing')return false
  Object.assign(this,this.history.pop(),{phase:'idle',elapsed:0,active:0,events:[],wave:null})
  if(!this.pro)this.spent++
  return true
 }
 gravity(){
  const g=this.grid,t=this.tone,dir=(++this.parity&1)?1:-1
  let moved=0
  for(let y=H-2;y>=0;y--){
   for(let x=dir>0?0:W-1;x>=0&&x<W;x+=dir){
    const i=y*W+x,c=g[i]
    if(!sand(c))continue
    let d=i+W
    // Vary free-fall speed per grain. Count deferred grains as active so a
    // momentary gap in the stream can never cause a premature bridge check.
    if(y<80&&!g[d]&&((t[i]+this.parity*5)&15)<(t[i]>>6)+1){
     moved++;continue
    }
    if(g[d]){
     const side=((x+y)&1)?dir:-dir
     if(x+side>=0&&x+side<W&&!g[d+side])d+=side
     else if(x-side>=0&&x-side<W&&!g[d-side])d-=side
     else continue
    }
    this.transfer(i,d);moved++
   }
  }
  return moved
 }
 tick(){
  if(this.state!=='playing')return
  if(this.phase==='fall'){
   for(let i=0;i<4;i++){
    this.active=this.gravity()
    if(!this.active){this.settle();break}
   }
  }else if(this.phase==='clear'){
   const w=this.wave
   w.frame++
   if(w.frame<=13)return
   if(w.frame===14)this.thaw(w.groups)
   const edge=(w.frame-13)*8
   for(const group of w.groups)for(const i of group){
    if(i%W<edge)this.grid[i]=this.tone[i]=0
   }
   if(edge>=W){this.phase='fall';this.wave=null}
  }else if(this.grid.subarray(0,DANGER_ROW*W).some(v=>v&&v!==STONE)){
   if(++this.dangerTicks>72)this.state='gameover'
  }else this.dangerTicks=0
 }
 settle(){
  const groups=bridges(this.grid)
  if(groups.length){
   const amount=groups.reduce((sum,g)=>sum+g.length,0)
   this.combo++;this.maxCombo=Math.max(this.maxCombo,this.combo)
   this.energy=Math.min(100,this.energy+COST*groups.length+20*(this.combo-1))
   this.score+=amount*this.combo;this.clears+=groups.length
   this.phase='clear';this.wave={groups,frame:0}
   this.events.push({type:'bridge',groups,amount,combo:this.combo,y:Math.floor(groups[0][0]/W)})
  }else{
   this.phase='idle'
   if(this.level&&this.clears>=this.level.targetBridges)this.state='won'
   else if(this.level&&this.moves>=this.level.queue.length)this.state='gameover'
  }
 }
 advance(ms){
  this.elapsed+=ms
  while(this.elapsed+1e-8>=STEP){this.elapsed-=STEP;this.tick()}
 }
}
