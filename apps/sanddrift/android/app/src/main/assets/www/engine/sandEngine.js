export const W=96, H=144, DANGER_ROW=16, STONE=6, STEP=1000/60
const N=W*H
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
  if(!color||color===STONE||seen[root])continue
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
   history:[],elapsed:0,dangerTicks:0,parity:0,active:0,index:0,events:[]})
  if(level){
   for(const [left,top,w,h] of level.stones)
    for(let y=top;y<top+h;y++)this.grid.fill(STONE,y*W+left,y*W+left+w)
   for(let y=level.surface;y<H;y++)for(let x=0;x<W;x++){
    const i=y*W+x
    if(!this.grid[i]&&(x<level.left||x>=level.right))this.place(i,level.color)
   }
   while(this.gravity()){}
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
  const {score,combo,maxCombo,moves,clears,seed,index,parity,dangerTicks}=this
  return {grid:this.grid.slice(),tone:this.tone.slice(),tray:this.tray.slice(),score,combo,maxCombo,moves,clears,seed,index,parity,dangerTicks}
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
  this.history.push(this.snapshot())
  if(!this.pro&&this.history.length>3)this.history.shift()
  for(const i of cells)this.place(i,+piece[1])
  this.tray[slot]=this.next()
  this.moves++;this.combo=0;this.phase='fall';this.dangerTicks=0
  return true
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
    if(!c||c===STONE)continue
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
    g[d]=c;t[d]=t[i];g[i]=t[i]=0;moved++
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
   this.score+=amount*this.combo;this.clears+=groups.length
   this.phase='clear';this.wave={groups,frame:0}
   this.events.push({amount,combo:this.combo,y:Math.floor(groups[0][0]/W)})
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
