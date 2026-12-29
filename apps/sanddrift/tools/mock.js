(function(){
 const opts=window.qaOptions
 if(!opts)return
 const calls=window.calls=[]
 let local=JSON.parse(sessionStorage.getItem('record')||'null')||opts.local||''
 let cloud=JSON.parse(sessionStorage.getItem('cloud')||'null')||opts.cloud
 const delay=n=>new Promise(resolve=>setTimeout(resolve,n))
 const launch={miniToolEnv:{buildVersion:(opts.version||9550)*1000},miniToolSnapshotInfo:opts.snapshot}
 window.xhs={miniTool:{},AI:{createModel:id=>({generateText:async()=>{
  calls.push({key:'model',id})
  if(!opts.ai||id==='dots-3-note-prev')throw Error('unavailable')
  return {text:'落日沉入沙海，拾得一缕星光。'}
 }})}}
 if(!opts.asyncVersion)xhs.launchOptions=launch
 const mt=xhs.miniTool
 const api={
  getLaunchOptions:async()=>{await delay(opts.timeout?1900:25);return launch},
  getWindowInfo:()=>({safeArea:{top:38,bottom:innerHeight-18,left:0,right:innerWidth},
   menuButtons:opts.separate?{back:{left:10,top:40,width:40,height:34},me:{top:45,height:35,width:40,left:innerWidth-100}}:
    {capsule:{left:innerWidth-108,top:innerHeight<500?9:43,width:96,height:36}}}),
  getStorage:()=>{if(opts.readError)throw {errCode:1001};return {data:local}},
  setStorage:({data})=>{local=data;sessionStorage.setItem('record',JSON.stringify(data));return {errMsg:'setStorage:ok'}},
  queryCloudStorage:()=>{if(opts.cloudError)throw {errCode:opts.cloudError};return {items:cloud?[{id:'000000000000000000000001',content:cloud}]:[]}},
  addCloudStorage:({items})=>{cloud=items[0].content;sessionStorage.setItem('cloud',JSON.stringify(cloud));return {data:[{id:'000000000000000000000001',status:'SUCCESS'}]}},
  updateCloudStorage:o=>api.addCloudStorage(o),
  getRankList:({period})=>{
   const errCode=(opts.rankErrors||[]).shift()
   if(errCode)throw {errCode}
   return {data:opts.empty?[]:[81104,55390,37625,23808,13206,7576,3366,1344].map((n,i)=>({rank:i+1,score:n*(period==='week'?2:period==='all'?5:1),nickname:['潮汐来信','橘子汽水','芋圆小岛','云间散步','松风','晚安灯塔','一粒海盐','明天去看海'][i]}))}
  },
  getMyRank:({period})=>({status:opts.my||({day:'EXACT',week:'OVER_LIMIT',all:'NO_SCORE'})[period],rank:8,score:1344}),
  writeTempFile:({data})=>{window.lastImage=data;return {filePath:'local-card.png'}},
  interactionOpenApi:()=>({routed:true}),postNote:()=>({errMsg:'postNote:ok'}),
  saveImageToPhotosAlbum:()=>({success:true}),submitScore:({score})=>({score})
 }
 for(const key of [...Object.keys(api),'rewardAuthor','vibrateShort','vibrateLong','setCloseRetentionEnabled','setKeepScreenOn']){
  if(opts.missing===key)continue
  mt[key]=async arg=>{
   calls.push({key,t:performance.now(),arg:key==='writeTempFile'?arg.data.slice(0,25):arg})
   if(opts.reject===key)throw {errCode:1005}
   if(['postNote','interactionOpenApi'].includes(key)){
    const choice=(opts.outcomes||[]).shift()
    if(choice==='hang')return new Promise(()=>{})
    if(choice==='reject')throw Error('cancel')
    if(choice==='slow')await delay(350)
    else if(choice)return choice
   }
   return api[key]?api[key](arg):{success:true}
  }
 }
 window.store=()=>typeof local==='string'&&local?JSON.parse(local):local
 window.cloudRecord=()=>cloud
})()
