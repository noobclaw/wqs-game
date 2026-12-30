import {createCloudProgress} from '../cloud-progress.js'
import {tools} from './sandEngine.js'
const day=86400000
const integer=n=>Number.isSafeInteger(n)&&n>=0
const ids=(a,max)=>Array.isArray(a)&&a.every(i=>integer(i)&&i>0&&i<=max)&&new Set(a).size===a.length
export const utcDay=()=>Math.floor(Date.now()/day)
export function streak(s,today=utcDay()){
 const days=new Set(s.dailyDone)
 let end=days.has(today)?today:today-1,count=0
 while(days.has(end-count))count++
 return count
}
function add(list,id){if(!list.includes(id))list.push(id)}
export function record(s,g,date=null){
 const before=s.gallery.length
 if(g.state==='won'){
  if(date!==null){
   add(s.dailyDone,date)
   // Retain over four years in the native bridge's 16 KiB save budget.
   s.dailyDone.sort((a,b)=>b-a).splice(1600)
  }else{
   const id=g.level.id
   add(s.completed,id)
   s.unlockedLevels=Math.max(s.unlockedLevels,id+1)
   if(id%20===0)add(s.gallery,id/20)
  }
 }
 if(g.maxCombo>=2)s.chains++
 for(let n=2;n<=4;n++)if(g.maxCombo>=n)add(s.gallery,n+4)
 if(s.chains>=5)add(s.gallery,9)
 if(s.chains>=12)add(s.gallery,10)
 return s.gallery.slice(before)
}

// The original unlock, UTC streak and gallery rules above operate on this object.
// Reserve charges are earned once per completed chapter milestone or daily puzzle.
const preferences=['theme','sound','track','colorblind']
export function progress(onRestore){
 const s={completed:[],dailyDone:[],gallery:[],bestScore:0,chains:0,unlockedLevels:1,
  theme:0,sound:true,track:0,colorblind:false,magnet:0,vortex:0,leveler:0}
 const touched=new Set()
 function merge(r){
  if(!r||r.version!==1||!ids(r.completed,100)||!ids(r.gallery,10)||
    !ids(r.dailyDone,Number.MAX_SAFE_INTEGER)||!integer(r.bestScore)||!integer(r.chains)||
    !tools.every(k=>integer(r[k]))||!integer(r.theme)||r.theme>4||
    ![0,1].includes(r.track)||typeof r.colorblind!=='boolean'||typeof r.sound!=='boolean')
   throw new Error('无效的流沙存档')
  const duplicates=s.dailyDone.filter(d=>r.dailyDone.includes(d)).length+
    s.completed.filter(i=>i%20===0&&r.completed.includes(i)).length
  for(const k of ['dailyDone','completed','gallery'])s[k]=[...new Set([...r[k],...s[k]])]
  s.dailyDone.sort((a,b)=>b-a).splice(1600)
  s.unlockedLevels=Math.max(0,...s.completed)+1
  s.bestScore=Math.max(s.bestScore,r.bestScore)
  s.chains+=r.chains
  if(s.chains>=5)add(s.gallery,9)
  if(s.chains>=12)add(s.gallery,10)
  for(const k of tools)s[k]=Math.max(0,s[k]+r[k]-duplicates)
  for(const k of preferences)if(!touched.has(k))s[k]=r[k]
  onRestore()
 }
 const cloud=createCloudProgress(()=>({version:1,...s,streak:streak(s)}),merge)
 function change(k,value){
  touched.add(k);s[k]=value;cloud.changed()
 }
 function finish(g,date){
  const reward=g.state==='won'&&(date!==null?!s.dailyDone.includes(date):
   g.level.id%20===0&&!s.completed.includes(g.level.id))
  if(reward)for(const k of tools)s[k]++
  if(!g.level)s.bestScore=Math.max(s.bestScore,g.score)
  const art=record(s,g,date)
  cloud.changed()
  return {art,reward}
 }
 return {s,start:cloud.start,change,finish,changed:cloud.changed}
}
