(cfg=>{
  const env={buildVersion:(cfg.version||9550)*1000}
  const launch={miniToolEnv:env,miniToolSnapshotInfo:cfg.snapshot}
  const calls=window.calls=[],seen=window.seen=(k)=>calls.filter(a=>a.k===k)
  window.storage=cfg.local||null
  window.remote=cfg.remote||null
  window.cfg=cfg
  let hidden=false,now=0
  const date=Date.now.bind(Date)
  window.tick=n=>now+=n
  Date.now=()=>date()+now
  Object.defineProperty(document,'hidden',{get:()=>hidden})
  window.visibility=(value)=>{hidden=value;document.dispatchEvent(new Event('visibilitychange'))}
  const original=HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play=function(){
    calls.push({k:'audio',src:this.src,muted:this.muted})
    if(cfg.denyAudio)return Promise.reject(Error('NotAllowed'))
    return original.call(this)
  }
  const mt={}
  const hang=()=>new Promise(()=>{})
  function method(k,fn){
    mt[k]=async arg=>{
      calls.push({k,arg:k==='writeTempFile'?arg.data.length:arg,t:Date.now(),ms:performance.now()})
      return fn?fn(arg):{errMsg:k+':ok'}
    }
  }
  method('getLaunchOptions',()=>cfg.hang?hang():launch)
  method('getStorage',()=>cfg.badRead?Promise.reject({errCode:11}):{data:storage?JSON.stringify(storage):''})
  method('setStorage',arg=>{
    if(cfg.badWrite)throw {errCode:1}
    storage=JSON.parse(arg.data)
    return {errMsg:'setStorage:ok'}
  })
  method('queryCloudStorage',()=>cfg.noCloud?Promise.reject({errCode:1006}):{items:remote?[{id:'row',content:remote}]:[]})
  for(const k of ['addCloudStorage','updateCloudStorage'])method(k,arg=>{
    if(cfg.cloudDenied)throw {errCode:1006}
    remote=arg.items[0].content
    return {data:[{status:'SUCCESS',id:'row'}]}
  })
  method('getWindowInfo',()=>({menuButtons:cfg.separate?{back:{left:10,top:22,width:34,height:33},share:{top:21,left:innerWidth-47,width:34,height:38}}:
    {capsule:{top:18,left:innerWidth-100,width:88,height:36}},safeArea:{top:14,bottom:innerHeight-16}}))
  method('submitScore')
  method('getMyRank',arg=>({status:cfg.me||({day:'EXACT',week:'OVER_LIMIT',all:'NO_SCORE'})[arg.period],rank:7}))
  method('getRankList',()=>{
    if(cfg.retries>0){cfg.retries--;throw {errCode:2002}}
    if(cfg.rankError)throw {errCode:cfg.rankError}
    return {data:cfg.empty?[]:[96420,83020,51250,31150,19150,13650,13200].map((score,i)=>({rank:i+1,score,nickname:'MockPrivate'}))}
  })
  method('writeTempFile',arg=>{window.png=arg.data;return {filePath:'temp/card.png'}})
  for(const k of ['interactionOpenApi','postNote','saveImageToPhotosAlbum','share']){
    method(k,()=>{
      if(cfg.cancel)return {success:true,data:{isCancelled:true}}
      if(cfg.panel)return {success:true,panelOpened:true}
      if(cfg.reject)throw {errCode:1005}
      if(cfg.timeout)return hang()
      return k==='interactionOpenApi'?{routed:true}:{errMsg:k+':ok'}
    })
  }
  for(const k of ['vibrateShort','vibrateLong','rewardAuthor','setCloseRetentionEnabled','setKeepScreenOn'])method(k)
  if(cfg.timeout){
    const start=window.setTimeout
    window.setTimeout=(f,ms,...args)=>start(f,ms===60000||ms===15000?150:ms,...args)
  }
  if(cfg.omit)delete mt[cfg.omit]
  if(!cfg.browser)window.xhs={miniTool:mt,launchOptions:cfg.asyncVersion?null:launch,AI:{createModel(id){
    calls.push({k:'ai',id})
    return {generateText:async()=>{
      if(cfg.aiFail||cfg.secondary&&id.startsWith('dots'))throw Error('model')
      return {choices:[{message:{content:'磁带又转起来，面包房里也有了歌声。'}}]}
    }}
  }}}
})
