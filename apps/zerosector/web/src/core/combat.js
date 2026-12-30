export const tacticalGuns={
 glock18:{slot:'secondary',cls:'pistol',name:'Glock 18C',caliber:'9×19mm',damage:19,penetration:.14,mag:33,rate:60/1100,reload:1.38,spread:.022,range:410,auto:true,price:12800,speed:1680,kick:2.3,muzzleOffset:27.6,port:17},
 revolver:{slot:'secondary',cls:'pistol',name:'RSH-12 .50',caliber:'12.7×55mm',damage:112,penetration:.68,mag:5,rate:.56,reload:2.05,spread:.005,range:570,price:21000,speed:2150,kick:8.2,muzzleOffset:31.2,port:16},
 mp7:{slot:'primary',cls:'smg',name:'HK MP7A2',caliber:'4.6×30mm',damage:27,penetration:.52,mag:40,rate:60/980,reload:1.35,spread:.011,range:510,auto:true,price:24500,speed:2220,kick:1.9,muzzleOffset:35.6,port:18,silent:true},
 hk416:{slot:'primary',cls:'ar',name:'HK416A5',caliber:'5.56×45mm',damage:42,penetration:.48,mag:30,rate:60/820,reload:1.55,spread:.012,range:720,auto:true,price:31500,speed:2420,kick:3.1,muzzleOffset:41.2,port:19},
 val:{slot:'primary',cls:'ar',name:'AS VAL',caliber:'9×39mm',damage:46,penetration:.72,mag:30,rate:60/850,reload:1.68,spread:.01,range:640,auto:true,price:39000,speed:2280,kick:2.6,muzzleOffset:42.4,port:18,silent:true},
 aa12:{slot:'primary',cls:'shotgun',name:'AA-12 Auto',caliber:'12 GA',damage:23,penetration:.22,mag:20,rate:60/320,reload:2.65,spread:.185,range:380,pellets:8,auto:true,price:44000,speed:1650,kick:5.8,muzzleOffset:42,port:18},
 pkp:{slot:'primary',cls:'lmg',name:'PKP Pecheneg',caliber:'7.62×54mmR',damage:48,penetration:.58,mag:120,rate:60/680,reload:3.6,spread:.02,range:770,auto:true,price:56000,speed:2460,kick:4.4,muzzleOffset:47.2,port:21},
 vss:{slot:'primary',cls:'dmr',name:'VSS Vintorez',caliber:'9×39mm',damage:76,penetration:.78,mag:20,rate:.24,reload:1.75,spread:.004,range:820,auto:true,price:34000,speed:2380,kick:3.5,muzzleOffset:45.6,port:18,silent:true},
 barrett:{slot:'primary',cls:'dmr',name:'M82A1 .50 BMG',caliber:'.50 BMG',damage:260,penetration:1,mag:5,rate:1.15,reload:2.85,spread:0,range:1080,price:78000,speed:2620,kick:12,muzzleOffset:54.4,port:20,pierceThrough:true}
}
// Model origins and muzzle distances match studio.mm (0.4 world px per sample).
export const guns={
 m9:{slot:'secondary',cls:'pistol',penetration:.05,name:'M9A3',caliber:'9×19mm',damage:32,mag:15,rate:.22,reload:1.05/.78,spread:.009,range:465,price:0,speed:1610,muzzleOffset:26.8,port:17,kick:3},
 mp5:{slot:'primary',cls:'smg',penetration:.08,name:'MP5A5',caliber:'9×19mm',damage:20,mag:30,rate:60/900,reload:1.45,spread:.012,range:415,price:3500,auto:true,speed:1750,muzzleOffset:35.2,port:18,kick:2},
 m4:{slot:'primary',cls:'ar',penetration:.22,name:'M4A1 SOPMOD',caliber:'5.56×45mm',damage:31,mag:30,rate:60/680,reload:1.75,spread:.016,range:650,price:6900,auto:true,speed:2270,muzzleOffset:40,port:19.2,kick:3.6},
 m870:{slot:'primary',cls:'shotgun',penetration:.06,name:'M870 Tactical',caliber:'12 GA',damage:26,mag:7,rate:.68,reload:2.2,spread:.18,range:335,price:5400,pellets:8,speed:1550,muzzleOffset:42.8,port:17,kick:8},
 sr:{slot:'primary',cls:'dmr',name:'SR-25 / M110',caliber:'7.62×51mm',damage:107,mag:20,rate:.55,reload:2,spread:0,range:850,price:12500,penetration:.7,speed:2600,muzzleOffset:47.6,port:19.2,kick:7},
 deagle:{slot:'secondary',cls:'pistol',name:'Desert Eagle .50',caliber:'.50 AE',damage:68,penetration:.42,mag:8,rate:.34,reload:1.65,spread:.01,range:520,speed:1920,price:8800,kick:6.2,muzzleOffset:30,port:18},
 p90:{slot:'primary',cls:'smg',name:'FN P90 TR',caliber:'5.7×28mm',damage:23,penetration:.38,mag:50,rate:60/950,reload:1.95,spread:.012,range:470,speed:2150,auto:true,price:11500,kick:2.1,muzzleOffset:33.6,port:13},
 vector:{slot:'primary',cls:'smg',name:'KRISS Vector .45',caliber:'.45 ACP',damage:26,penetration:.24,mag:36,rate:60/1150,reload:1.55,spread:.014,range:430,speed:1880,auto:true,price:19500,kick:1.7,muzzleOffset:34,port:19},
 ak12:{slot:'primary',cls:'ar',name:'AK-12M Tactical',caliber:'5.45×39mm',damage:38,penetration:.42,mag:30,rate:60/650,reload:1.85,spread:.016,range:680,speed:2360,auto:true,price:14800,kick:4.1,muzzleOffset:41.6,port:18},
 scar:{slot:'primary',cls:'ar',name:'FN SCAR-H CQC',caliber:'7.62×51mm',damage:52,penetration:.56,mag:24,rate:60/560,reload:1.95,spread:.014,range:740,speed:2480,auto:true,price:28500,kick:5.2,muzzleOffset:39.6,port:19},
 saiga:{slot:'primary',cls:'shotgun',name:'Saiga-12K',caliber:'12 GA',damage:24,penetration:.16,mag:12,rate:.29,reload:2.35,spread:.17,range:365,pellets:8,speed:1620,price:22500,kick:7,muzzleOffset:41.2,port:18},
 m249:{slot:'primary',cls:'lmg',name:'M249 SAW Para',caliber:'5.56×45mm',damage:34,penetration:.36,mag:100,rate:60/780,reload:3.15,spread:.018,range:710,speed:2320,auto:true,price:36000,kick:3.4,muzzleOffset:44.8,port:20},
 awm:{slot:'primary',cls:'dmr',name:'AWM .338 Lapua',caliber:'.338 LM',damage:185,penetration:.94,mag:6,rate:.95,reload:2.45,spread:0,range:960,speed:2620,price:48000,kick:9.5,muzzleOffset:51.2,port:18},
 ...tacticalGuns
}
export const modPrices={
 muzzle:[9500,24000,52000],mag:[11000,28000,60000],
 optic:[12500,32000,68000],ammo:[14000,36000,78000]
}
export const grades=['STD','AP','AP+','AP-X']
export const bonuses={
 noise:[0,15,28,40],recoil:[0,12,24,36],capacity:[0,15,30,50],reload:[0,8,16,24],
 optic:[0,6,12,20],crit:[0,8,16,25],penetration:[0,8,16,26],damage:[0,8,16,25]
}
export function effectiveGun(id,mods){
 const base=guns[id],{muzzle=0,mag=0,optic=0,ammo=0}=mods??{}
 if(!muzzle&&!mag&&!optic&&!ammo)return base
 const b=bonuses,zoom=1+b.optic[optic]/100
 return {...base,alertRadius:530*(1-b.noise[muzzle]/100),recoilScale:1-b.recoil[muzzle]/100,
  mag:Math.ceil(base.mag*(100+b.capacity[mag])/100),reload:base.reload*(1-b.reload[mag]/100),
  zoom,range:base.range*zoom,critChance:b.crit[optic]/100,grade:grades[ammo],
  penetration:Math.min(1,base.penetration+b.penetration[ammo]/100),damage:base.damage*(1+b.damage[ammo]/100)}
}
export function mount(u,id){
 const boss=u.type==='boss',w=guns[id]
 const reach=boss?112*1.28*.4:w.muzzleOffset
 const offset=(d,r=0)=>({x:u.x+d*Math.cos(u.a)-r*Math.sin(u.a),y:u.y+d*Math.sin(u.a)+r*Math.cos(u.a)})
 return {tip:offset(reach),port:offset(boss?24.6:w.port,3),reach}
}
export const armor=[0,50,90,140,200,270,360]
export const mitigation=[0,.45,.55,.65,.72,.78,.84]
export const armorCost=[0,1500,4300,8900,16500,32000,58000]
export function damage(hp,ap,level,raw,pierce=0){
 const hit=Math.max(0,raw)
 const absorbed=Math.min(ap,Math.round(hit*(mitigation[level]??0)*(1-pierce)))
 return {hp:Math.max(0,hp-hit+absorbed),armor:ap-absorbed,broken:ap>0&&ap===absorbed}
}
export const dist=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y)
export const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x)
export const blast=d=>Math.round(180*Math.max(0,1-d/172))
export function detonate(barrels,first,explode){
 const queue=[first]
 for(const b of queue){
  if(b.dead)continue
  b.dead=true
  explode(b)
  for(const other of barrels)if(!other.dead&&blast(dist(b,other))>=other.hp)queue.push(other)
 }
}
