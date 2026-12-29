const xhs = window.xhs || {}
const mt = xhs.miniTool || {}
let version = 0
export const has = (k,min=0) => version>=min && typeof mt[k]==='function'
const wait = ms=>new Promise(resolve=>setTimeout(resolve,ms))
async function limited(job,ms) {
  let timer
  try {
    return await Promise.race([job,new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error('超时')),ms)
    })])
  } finally { clearTimeout(timer) }
}
async function call(k,args,ms=2200) {
  if(!has(k))throw Error('不可用')
  const r=await limited(args===undefined?mt[k]():mt[k](args),ms)
  if(!r || Number(r.errCode) || /fail|cancel|取消/i.test(r.errMsg))throw r||Error('未确认')
  return r
}
export async function readHost() {
  let opts=xhs.launchOptions||{}
  const build=o=>Number(o.miniToolEnv&&o.miniToolEnv.buildVersion)
  if(!build(opts)&&has('getLaunchOptions')){
    try{opts=Object.assign({},opts,await call('getLaunchOptions',undefined,1500))}catch(e){}
  }
  version=Math.floor(build(opts)/1000)||0
  layout()
  return opts.miniToolSnapshotInfo || (opts.query||{}).miniToolSnapshotInfo ||
    (opts.miniToolEnv||{}).miniToolSnapshotInfo
}
export let capsule=null
let revision=0
export async function layout(){
  const seq=++revision
  let info={}
  if(has('getWindowInfo',9490)){
    try{info=await call('getWindowInfo',undefined,900)}catch(e){}
  }
  if(seq!==revision)return
  const area=info.safeArea||{}, m=info.menuButtons||{}
  const c=m.capsule
  capsule=c&&[c.top,c.left,c.width,c.height].every(Number.isFinite)&&c.width>0&&c.height>0&&
    c.left>=0&&c.top>=0&&c.left+c.width<=innerWidth+1&&c.top+c.height<=innerHeight?c:null
  const buttons=capsule?[c]:[m.back,m.me,m.share].filter(b=>b&&b.width!==0&&b.height!==0)
  const style=document.documentElement.style
  function inset(name,n){style.setProperty('--'+name,Math.max(0,n)+'px')}
  const top=Math.max(area.top||0,info.statusBarHeight||0,window.xhs&&!buttons.length?62:0,
    ...buttons.map(b=>b.bottom||b.top+b.height||0))
  inset('capsule-inset-top',top+7)
  inset('capsule-inset-right',capsule?innerWidth-c.left+6:0)
  inset('side',Math.max(area.left||0,info.gestureArea?.right||0,innerWidth-(area.right||innerWidth)))
  inset('bottom',innerHeight-(area.bottom||innerHeight))
  inset('nav',capsule && c.left>218 ? Math.max(0,c.top+c.height/2-22) : top+3)
  inset('head',Math.max(top+5,parseFloat(style.getPropertyValue('--nav'))+46))
  window.dispatchEvent(new Event('sandlayout'))
}
let buzz=-100
export function vibrate(type){
  const api=type==='long'?'vibrateLong':'vibrateShort'
  if(has(api,9500)&&performance.now()-buzz>=65){
    buzz=performance.now()
    call(api,type==='long'?undefined:{type}).catch(()=>{})
  }
}
export function awake(keepScreenOn){
  if(has('setKeepScreenOn',9550))call('setKeepScreenOn',{keepScreenOn}).catch(()=>{})
}
export function retain(){
  if(has('setCloseRetentionEnabled',9533))call('setCloseRetentionEnabled',{enabled:true}).catch(()=>{})
}
export function appreciate(){return call('rewardAuthor',undefined,30000)}

const key='sanddrift.v1',collection='sanddrift'
let writable=false, cloud=false, cloudId='', pending, timer, busy=false, next=0
let writes=Promise.resolve()
const bytes=s=>new Blob([s]).size
const count=n=>Number.isSafeInteger(n)&&n>=0
const valid=d=>d&&[1,2,3].includes(d.schemaVersion)&&count(d.bestScore)&&count(d.completedRuns)&&
  (d.schemaVersion===1?count(d.unlockedLevels):
    ['completed','gallery','dailyDone'].every(k=>Array.isArray(d[k])&&d[k].every(count)))&&
  (d.schemaVersion!==3||(Array.isArray(d.redeemedCodes)&&count(d.shareRewardCount)&&
   typeof d.followGiftClaimed==='boolean'&&['magnet','vortex','leveler'].every(k=>count(d[k]))))
const date=d=>Number(d.savedAt||d.last)||0
export async function records(){
  const all=[]
  if(has('getStorage',9460)&&has('setStorage',9460)){
    try{
      const {data}=await call('getStorage',{key})
      const raw=data===''?null:typeof data==='string'?JSON.parse(data):data
      if(valid(raw))all.push(raw)
      writable=data===''||data===null||valid(raw)
    }catch(e){}
  }
  const hasLocal=all.length>0
  if(has('queryCloudStorage',9510)){
    try{
      const {items,hasMore}=await call('queryCloudStorage',{collection})
      if(hasMore)throw Error()
      const rows=items.filter(r=>r.id&&valid(r.content)).sort((a,b)=>date(b.content)-date(a.content))
      if(rows.length===items.length){
        cloudId=rows.length?rows[0].id:''
        cloud=true
        rows.forEach(r=>all.push(r.content))
      }
    }catch(e){cloud=false}
  }
  return {all:all.sort((a,b)=>date(b)-date(a)),writable,hasLocal}
}
function fit(state,limit){
  const raw=JSON.stringify(state)
  return bytes(raw)<=limit?raw:null
}
function schedule(){
  if(cloud&&!timer&&!busy&&pending)timer=setTimeout(upload,Math.max(0,next-Date.now()))
}
async function upload(){
  timer=null
  const content=pending
  pending=null
  busy=true
  next=Date.now()+60000
  try{
    const items=[cloudId?{id:cloudId,content}:{content}]
    const r=await call(cloudId?'updateCloudStorage':'addCloudStorage',{collection,items})
    const item=r.data?.[0]
    if(item?.status!=='SUCCESS'||!item.id)throw Error()
    cloudId=item.id
  }catch(e){
    if(e?.errCode===2009)pending=pending||content
    else cloud=false // including 1006 or ambiguous write, reconcile on next launch
  }finally{busy=false;schedule()}
}
export function save(d,syncCloud=true){
  if(!writable)return Promise.resolve(false)
  d.savedAt=Date.now()
  const data=fit(d,1000000)
  if(!data)return Promise.resolve(false)
  writes=writes.then(async()=>{
    try{
      const res=await call('setStorage',{key,data})
      if(res.errMsg!=='setStorage:ok'&&res.success!==true)return false
      if(cloud&&syncCloud){
        const raw=fit(JSON.parse(data),65536)
        if(raw){pending=JSON.parse(raw);schedule()}
      }
      return true
    }catch(e){return false}
  })
  return writes
}

let cooldown=0,disabled=false
const cache=new Map()
export const ranked=()=>!disabled&&['getRankList','getMyRank','submitScore'].every(k=>has(k,9510))
async function rankCall(name,args){
  for(const delay of [0,500,1000,2000,4000]){
    if(delay)await wait(delay)
    if(!ranked()||Date.now()<cooldown)throw Error()
    try{return await call(name,args)}
    catch(e){
      if(e?.errCode===1005){
        disabled=true
        document.querySelectorAll('[data-ranking]').forEach(el=>el.hidden=true)
      }
      if(e?.errCode===2009)cooldown=Date.now()+60000
      if(e?.errCode!==2002)throw e
    }
  }
  throw Error()
}
export async function submit(score){
  if(!Number.isFinite(score)||!ranked())return
  try{
    await rankCall('submitScore',{board:1,score:Math.max(-1000000,Math.min(1000000,Math.trunc(score)))})
    cache.clear()
  }catch(e){}
}
export async function ranks(period,onList){
  const id='1:'+period,old=cache.get(id)
  if(old&&Date.now()<old.until)return old.value
  const args={board:1,period}
  const listRequest=rankCall('getRankList',args)
  listRequest.then(list=>{if(Array.isArray(list.data))onList(list.data)},()=>{})
  const value=Promise.all([listRequest,rankCall('getMyRank',args)])
    .then(([list,me])=>{
      if(!Array.isArray(list.data)||!me.status)throw Error()
      return {rows:list.data.map(({rank,score})=>({rank,score})),status:me.status,rank:me.rank}
    })
  cache.set(id,{until:Date.now()+45000,value})
  try{return await value}catch(e){cache.delete(id);throw e}
}

export async function review(game,fallback){
  if(typeof xhs.AI?.createModel!=='function')return fallback
  for(const id of ['dots-3-note-prev','DeepSeek-V4.1-Flash-1017']){
    try{
      const model=xhs.AI.createModel(id)
      const content='用一句不超过22字的中文小诗点评禅意流沙拼图，只写诗句。得分'+game.score+'，连壁'+game.clears+'次，最高连击'+game.combo+'。'
      const r=await limited(model.generateText({messages:[{role:'user',content}]}),1000)
      const text=(r.choices?.[0]?.message?.content||r.text||'').trim()
      return text&&text.length<=24&&!/[<>a-z]|商[城铺]/i.test(text)?text:fallback
    }catch(e){
      if(/超时|AI_NOT_ALLOWED/.test([e?.code,e?.errCode,e?.errMsg,e?.message,e].join(' ')))break
    }
  }
  return fallback
}

function confirmed(r){
  return ![r,r.data,r.result].some(o=>o===false||o&&(
    o.success===false||o.ok===false||o.routed===false||Number(o.errCode)||o.cancel||o.cancelled||
    o.canceled||o.isCancel||o.isCanceled||o.isCancelled||o.shared===false||o.published===false||
    o.completed===false||o.draft||o.result===false||o.isDraft||o.panelOpened||
    /cancel|fail|draft|open|pending|取消|草稿/i.test([o.status,o.result,o.message,o.action,o.state].join(' '))))
}
export async function distribute(note,png,game,content){
  if(!window.xhs)return 'preview'
  const album=!note&&!has('interactionOpenApi',9490)
  if(note&&!has('postNote',9430))throw Error()
  try{
    const filePath=has('writeTempFile')?(await call('writeTempFile',{data:png},5000)).filePath:album?png:null
    if(!filePath)throw Error()
    if(album){
      if(!has('saveImageToPhotosAlbum',9420))return 'preview'
      const r=await call('saveImageToPhotosAlbum',{filePath},30000)
      return confirmed(r)?'saved':'preview'
    }
    if(note){
      const r=await call('postNote',{pageType:'photo_publish',title:'禅意流沙，谁能接住这一片海？',content,
        mediaInfo:{image_resources:[{url:filePath}]}},60000)
      return confirmed(r)&&(r.errMsg==='postNote:ok'||r.success===true||r.published===true)
    }
    const miniToolSnapshotInfo=JSON.stringify({level:game.level,seed:game.seed,mode:game.mode})
    if(bytes(miniToolSnapshotInfo)>2048)throw Error()
    const r=await call('interactionOpenApi',{payload:{action:'post_comment',content,
      media_bean:[{media_type:'image',cover_image_url:filePath}],miniToolSnapshotInfo},saveToAlbum:false},15000)
    return confirmed(r)&&(r.routed===true||r.success===true||r.errMsg==='interactionOpenApi:ok')
  }catch(e){if(album)return 'preview';throw e}
}

// The poster's optional actions never count towards the daily sharing bonus.
export async function sendCard(image,album){
  const filePath=has('writeTempFile')?(await call('writeTempFile',{data:image},5000)).filePath:image
  if(!filePath)throw Error()
  if(album&&has('saveImageToPhotosAlbum',9420)){
    const r=await call('saveImageToPhotosAlbum',{filePath},30000)
    return confirmed(r)?'战报已保存到相册':'未保存，仍可预览战报'
  }
  throw Error()
}
