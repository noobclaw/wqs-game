import {stockLimits,hasMaterials,takeMaterials} from './items.js'
import {maps} from './maps.js'

const quarter=['军需官','Quartermaster'],smith=['枪匠','Gunsmith'],intel=['情报官','Intel']
const levels=obj=>Object.values(obj).reduce((sum,n)=>sum+n,0)
const baseLevel=n=>s=>levels(s.hideout)>=n
function extract(...ids){
 const names=lang=>ids.map(id=>'S-'+maps[id].code+' '+maps[id][lang])
 return ['成功撤离 '+names('zh').join(' 或 '),'Extract from '+names('en').join(' or '),s=>ids.some(id=>s.cleared.includes(id))]
}
function delivery(zh,en,...options){
 const available=s=>options.find(cost=>hasMaterials(s,cost))
 return [zh,en,s=>!!available(s),s=>{
  const cost=available(s)
  return !!cost&&takeMaterials(s,cost)
 },options.flatMap(Object.keys)]
}
function mission(npc,title,objective,credits,extra){
 const [npcZh,npcEn]=npc,[titleZh,titleEn]=title,[descZh,descEn,check,consume,materials=[]]=objective
 return {npcZh,npcEn,titleZh,titleEn,descZh,descEn,check,consume,materials,reward:{credits,...extra}}
}
export const quests=[
 mission(quarter,['归途','Return Route'],extract('dam'),8000,{parts:4}),
 mission(smith,['立足之地','Foothold'],['任意藏身处设施升至 1 级','Build any Lv.1 station',baseLevel(1)],10000,{plate:1,parts:4}),
 mission(quarter,['前线补给','Field Supplies'],delivery('交付合金螺栓 ×2 或军用电台 ×1','Deliver 2 bolts or 1 field radio',{bolt:2},{radio:1}),14000,{frag:2}),
 mission(intel,['打通联络线','Open the Line'],extract('rail','ridge'),18000,{stim:2}),
 mission(smith,['精调火力','Fine Tuning'],['枪匠改装累计达到 2 级','Install 2 gunsmith mod levels',s=>levels(s.mods)>=2],22000,{parts:6}),
 mission(intel,['锈潮登陆','Rust Landing'],extract('port'),26000,{keycard:1}),
 mission(quarter,['秘密运输','Covert Cargo'],delivery('交付军用燃料 ×1 和加密硬盘 ×1','Deliver 1 military fuel and 1 encrypted drive',{fuel:1,drive:1}),32000,{plate:2,parts:6}),
 mission(quarter,['截断油路','Cut the Supply Line'],extract('terminal'),38000,{frag:2,stim:2}),
 mission(intel,['静默哨兵','Silent Sentry'],extract('outpost'),45000,{keycard:1,parts:8}),
 mission(smith,['地下堡垒','Underground Fort'],['藏身处设施累计达到 5 级','Reach 5 total hideout levels',baseLevel(5)],52000,{plate:2}),
 mission(quarter,['沙海夺油','Oil Run'],extract('refinery'),62000,{parts:10}),
 mission(intel,['越过霜线','Across the Frostline'],extract('frostline'),72000,{keycard:1,stim:2}),
 mission(smith,['北极信标','Polar Beacon'],extract('polar'),88000,{plate:2,parts:12}),
 mission(intel,['长夜样本','Midnight Sample'],extract('lab'),105000,{keycard:2}),
 mission(quarter,['零号终局','Sector Zero'],extract('vault'),180000,{parts:25})
].map((q,i)=>({...q,id:'Q-'+String(i+1).padStart(2,'0')}))

export const questReady=s=>quests[s.quest]?.check(s)??false
export function claimQuest(s,id=quests[s.quest]?.id){
 const q=quests[s.quest]
 if(!q||id!==q.id||!q.check(s)||q.consume&&!q.consume(s))return false
 for(const [key,n] of Object.entries(q.reward))
  s[key]=Math.min(key==='parts'?99999:stockLimits[key]??1e10,s[key]+n)
 s.quest++
 return q.reward
}
