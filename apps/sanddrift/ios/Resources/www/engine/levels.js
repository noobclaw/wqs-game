// Bed profile (two rows per notch), channel, mineral, goal, hand-ordered tray.
const dunes=[
 '110000000011 32 64 1 1 T1 L2 O1',
 '000022210000 18 53 2 1 L2 S3 V2',
 '002211002210 42 80 3 1 O1 S3 J3',
 '112000000321 26 70 4 1 I4 S2 L4 V3',
 '233200001100 0 34 2 1 V2 L1 T2 S2',
 '001100002332 62 96 1 1 O3 V1 J1 T1',
 '121210012121 22 74 3 1 S3 U3 T1 V3',
 '002220000300 14 70 2 1 J2 T4 L2 P2',
 '321000023210 30 88 4 1 T1 V4 L4 I4',
 '000033330000 12 84 1 1 U1 L2 O1 S1 T1',
 '442100001244 18 78 2 1 V3 P2 J2 L2 O2',
 '102030030201 8 88 3 1 T3 I1 U3 P3 O3 S3',
 '112222221100 0 48 4 1 O4 J3 V4 T4',
 '221133221100 50 96 1 1 J1 L2 T1 O1',
 '011233332110 20 76 2 1 V2 I3 S2 V2 T2',
 '432100001234 10 86 3 1 L2 V3 T3 J3 V3 P3',
 '303030303030 6 76 4 2 S4 O2 L4 O4 I4 J2 U2 S2 I2 V2 P2',
 '131313131313 25 96 1 2 J1 T2 S1 P1 L1 O2 S2 U2 P2 J2 I2',
 '000055550000 0 76 2 2 T1 V2 L2 I2 U2 S1 V1 T1 I1 L1 U1 P1',
 '510020020015 2 94 3 2 I3 S4 V3 L3 J3 I3 L4 I4 U4 P4 J4 V4 S4',
]
// Each route pairs a bed and a gap with a diversion point, span and elevation.
// The longer routes introduce a second and third mineral after the bank clears.
const routes=[
 //       bed     left right   x  radius  y    pieces in the opening supply
 ['110022220011', 24, 72, 48, 10, 59,'TIO'],
 ['001230032100',  0, 57, 32,  8, 68,'JUSV'],
 ['320011110023', 40, 96, 65, 12, 48,'VPLJ'],
 ['112332233211', 15, 81, 50, 14, 66,'SLTO'],
 ['331002200133',  6, 70, 39, 10, 53,'OUJI'],
 ['301221122103', 23, 94, 57, 13, 70,'PSVIT'],
 ['220033330022', 13, 83, 45, 15, 57,'JIPLT'],
 ['121201102121',  0, 77, 33, 11, 44,'VITUO'],
 ['011222222110', 22, 96, 63,  9, 69,'UTOJS'],
 ['330012210033',  8, 88, 48, 12, 52,'SLPIJ'],
 ['222200002222', 12, 91, 56, 16, 64,'TPIUO'],
 ['010123321010',  4, 79, 41, 14, 47,'LUITJ'],
 ['302103301203', 14, 92, 59, 10, 60,'PTVISJ'],
 ['101232232101',  0, 84, 37, 13, 58,'VIOPUL'],
 ['012321123210', 10, 96, 54, 16, 43,'JTPLSU'],
 ['321001100123',  6, 90, 49, 15, 67,'PUTLSO'],
 ['230310013032',  0, 92, 42,  9, 49,'OSILPU'],
 ['121323323121',  4, 96, 60, 12, 65,'LSVPIU'],
 ['322001100223',  2, 94, 38, 14, 55,'JUIOTP'],
 ['303030030303',  0, 96, 48, 17, 50,'TSPULIJ']
]
function bed(profile){
 return [...profile].flatMap((n,i)=>+n?[[8*i,144-2*n,8,2*n]]:[])
}
function barrier(stones,x,y,r,arch){
 // A peaked cap sheds grains down both slopes. Arches leave an open passage.
 for(let dx=-r;dx<=r;dx++){
  const edge=Math.abs(dx)
  stones.push([x+dx,y+edge,1,arch?5+(edge>r-5?15:0):r+17-edge])
 }
}
function funnel(stones,x,y,gap,reach){
 for(let d=0;d<reach;d++){
  for(const a of [x-gap-d-1,x+gap+d]){
   if(a>=0&&a<96)stones.push([a,y-d,1,7])
  }
 }
}
function route(chapter,k){
 const [base,left,right,x,r,y,opening]=routes[k]
 const id=(chapter-1)*20+k+1,color=1+(k*3+chapter)%5
 const alt=color%5+1,last=alt%5+1,stones=bed(base),ice=[],prisms=[]
 let surface=126,targetBridges=1+(k>=4)+(k>=14)
 const queue=[...opening].map(s=>s+color)
 queue.splice(1,0,'S'+alt)
 if(chapter===2){
  barrier(stones,x,y,r,k%2)
  if(k>=7)barrier(stones,x<48?80:15,34+k,6+k%5,true)
  if(k>=16)barrier(stones,x<48?12:82,80,7,false)
 }
 if(chapter===3){
  const layers=1+(k%4===1||k%4===3)+(k%4===3)
  // Suspended shelves touch only after the previous one thaws and falls.
  const top=133-13*(layers-1)
  surface=top-15
  ice.push([0,top,96,5,color])
  for(let j=1;j<layers;j++)ice.push([0,top+j*13,96,5,color])
  targetBridges+=layers
 }
 if(chapter===4){
  const dual=k%3===1
  if(dual){
   funnel(stones,21+k%7,83,4+k%3,23)
   funnel(stones,74-k%6,83,4,23)
  }else funnel(stones,x,86,4+k%6,26+k%9)
  if(k>=10)barrier(stones,96-x,28,9+k%4,true)
 }
 if(chapter===5){
  const twins=[7,8,9,11,13,14,16,18,19].includes(k)
  const offset=k%5-2
  // Three refracting paths. Smaller upstream crystals change stray grains
  // passing between the diamonds. Later maps stagger the outer paths.
  if(twins){
   prisms.push([23,79+offset*4,22,color],[72,80-offset*4,22,color])
  }else for(let i=0;i<3;i++){
   const cx=16+32*i+offset
   const radius=Math.min(14+(i+k)%3,cx,95-cx)
   prisms.push([cx,i===1?y+12:87-k%6,radius,color])
  }
  prisms.push([x<48?32:64,40,9+k%5,alt])
  if(k>=6&&!twins)prisms.push([x<48?64:32,64,6+k%4,last])
  for(let j=0;j<queue.length;j++)if(j!==1)queue[j]=queue[j][0]+last
 }
 if(k>=4)queue.push(...[...'IPUTLJSO'].map(s=>s+alt))
 if(k>=14)queue.push(...[...'LOIPUJST'].map(s=>s+last))
 return {id,chapter,free:false,width:96,height:144,queue,targetBridges,left,right,color,surface,stones,ice,prisms}
}
export const levels=dunes.map((row,k)=>{
 const [profile,left,right,color,target,...queue]=row.split(' ')
 return {id:k+1,chapter:1,free:true,width:96,height:144,queue,
  targetBridges:+target,left:+left,right:+right,color:+color,surface:126,stones:bed(profile)}
})
for(let chapter=2;chapter<=5;chapter++)routes.forEach((_,k)=>levels.push(route(chapter,k)))

// Rotate colors together across every mineral-bearing rule. This preserves
// each puzzle's solution while giving each UTC date a repeatable challenge.
export function dailyLevel(day){
 const seed=(Math.imul(day,1664525)+1013904223)>>>0
 const l=levels[20+((seed>>>8)%80)]
 const rotate=c=>1+(c-1+seed%5)%5
 const recolor=row=>[...row.slice(0,-1),rotate(row.at(-1))]
 return {...l,color:rotate(l.color),queue:l.queue.map(p=>p[0]+rotate(+p[1])),
  ice:l.ice.map(recolor),prisms:l.prisms.map(recolor)}
}
