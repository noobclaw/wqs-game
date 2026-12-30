import * as T from '../../vendor/three.module.min.js'
import {guns,tacticalGuns,mount,dist,angle} from '../core/combat.js'
import {melees,meleeOrder} from '../core/progression.js'
import {clear,radius} from './vision.js'
import {finish,surface,texture,fieldWear} from './textures3d.js'
import {M,barrelY,to3,cutaway} from './space3d.js'
import {random} from './paint.js'

const pi=Math.PI,tau=2*pi,both=[-1,1]
const ink=0x24292a,rubber=0x161c21,iron=0x535959,silver=0xb5bab2,olive=0x697047,fde=0xc0965e,gold=0xe2ad4c,white=0xffffff
const geometries=new Map()
function geometry(key,create){
 if(!geometries.has(key))geometries.set(key,create())
 return geometries.get(key)
}
const group=(parent,x=0,y=0,z=0)=>{
 const o=new T.Group()
 o.position.set(x,y,z);parent?.add(o);return o
}
const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(.5,12,8),rock=new T.DodecahedronGeometry(.54,0)
const bevel=new T.BoxGeometry(1,1,1,3,3,3)
// Round all twelve edges, retaining flat central panels and their UVs.
const v=new T.Vector3(),q=new T.Vector3()
for(let i=0;i<bevel.attributes.position.count;i++){
 v.fromBufferAttribute(bevel.attributes.position,i)
 q.copy(v).clampScalar(-.39,.39)
 v.sub(q).normalize()
 bevel.attributes.normal.setXYZ(i,v.x,v.y,v.z)
 v.multiplyScalar(.11).add(q)
 bevel.attributes.position.setXYZ(i,v.x,v.y,v.z)
}
function part(parent,geo,color,x,y,z,w,h,d,kind='steel'){
 const o=new T.Mesh(geo,typeof kind==='string'?finish(kind):kind)
 o.position.set(x,y,z);o.scale.set(w,h,d);o.tint=new T.Color(color)
 parent.add(o);return o
}
const box=(o,...args)=>part(o,cube,...args)
const soft=(o,...args)=>part(o,bevel,...args)
const oval=(o,...args)=>part(o,ball,...args)
function cylinder(o,c,x,y,z,r,h,k='steel',ratio=1,n=16){
 const geo=geometry('c'+ratio+','+n,()=>new T.CylinderGeometry(ratio,1,1,n))
 return part(o,geo,c,x,y,z,r,h,r,k)
}
function rod(o,c,a,b,r,k='steel',ratio=1){
 const vec=new T.Vector3(...b).sub(new T.Vector3(...a))
 const center=vec.clone().multiplyScalar(.5).add(new T.Vector3(...a))
 const mesh=cylinder(o,c,...center.toArray(),r,vec.length(),k,ratio,10)
 mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),vec.normalize())
 return mesh
}
const luminous=new T.MeshBasicMaterial({toneMapped:false})
const glass=()=>{const m=finish('steel');return geometry('glass',()=>{const g=m.clone();g.roughness=.17;g.metalness=.72;return g})}
function halo(o,c,y,r,t=.023){
 const geo=geometry('ring'+t,()=>new T.RingGeometry(1-t,1,64))
 const m=part(o,geo,c,0,y,0,r,r,1,luminous)
 m.rotation.x=-pi/2;return m
}
// Batch rigid and skeletal parts separately. Instance colors let all the anodized
// hardware share one PBR draw per geometry, including the transient hit flash.
class Batch{
 constructor(parent,source,dynamic=false,fade=false){
  this.bins=new Map();this.source=source;this.root=group(parent)
  source.traverse(o=>{
   if(!o.isMesh)return
   const key=o.geometry.id+'/'+o.material.id
   if(!this.bins.has(key))this.bins.set(key,{parts:[]})
   const bin=this.bins.get(key)
   bin.parts.push(o);o.bin=bin
  })
  for(const bin of this.bins.values()){
   const {geometry,material}=bin.parts[0]
   const mat=fade?material.clone():material
   if(fade)mat.transparent=true
   const mesh=bin.mesh=new T.InstancedMesh(geometry,mat,bin.parts.length)
   if(dynamic){mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)}
   mesh.castShadow=mesh.receiveShadow=!mat.isMeshBasicMaterial
   this.root.add(mesh)
  }
  this.sync()
 }
 sync(){
  for(const {mesh} of this.bins.values())mesh.count=0
  this.source.updateMatrixWorld(true)
  this.source.traverseVisible(o=>{
   if(!o.bin)return
   const m=o.bin.mesh,i=m.count++
   m.setMatrixAt(i,o.matrixWorld);m.setColorAt(i,o.flash?flashColor:o.tint)
  })
  for(const {mesh} of this.bins.values()){
   if(mesh.material.userData.cloak)mesh.castShadow=!mesh.material.transparent&&!mesh.material.isMeshBasicMaterial
   mesh.visible=!!mesh.count
   mesh.instanceMatrix.needsUpdate=true
   if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
  }
 }
 fade(a){
  this.root.visible=a>.005
  for(const {mesh} of this.bins.values()){
   mesh.material.opacity=a;mesh.castShadow=a>.62;mesh.material.depthWrite=a>.95
  }
 }
}
const flashColor=new T.Color(8,8,8)
// Receiver coordinates are relative to the shoulder. The muzzle plane is
// shared with the ballistic sweep, including the last baffle or brake.
function tacticalFirearm(gun,mag,id,end,grip){
 const tube=(a,b,r,c=iron,y=0)=>rod(gun,c,[a,y,0],[b,y,0],r)
 const rail=(x,n,y=.079)=>{
  for(let i=0;i<n;i++)box(gun,iron,x+i*.034,y,0,.022,.025,.115)
 }
 const reflex=(x,y=.155)=>{
  soft(gun,rubber,x,y,0,.116,.14,.128)
  box(gun,0x47c7d7,x+.058,y+.012,0,.012,.085,.086,glass())
  box(gun,iron,x,y-.075,0,.19,.033,.135)
 }
 const suppress=(x,r)=>{
  tube(x,end,r)
  for(const d of [x+.015,x+.048,end-.052,end-.014])tube(d-.01,d+.01,r+.005,ink)
 }
 const bipod=(x,folded=false)=>{
  for(const s of both){
   const tip=folded?[x-.48,-.113,s*.104]:[x+.133,-.434,s*.274]
   rod(gun,iron,[x,-.047,.066*s],tip,.024)
   soft(gun,rubber,...tip,.082,.04,.061)
  }
 }
 const scope=(x,y,size)=>{
  const optic=group(gun,x,y)
  optic.scale.setScalar(size)
  rod(optic,ink,[-.31,0,0],[.24,0,0],.046)
  rod(optic,iron,[-.32,0,0],[-.21,0,0],.065)
  rod(optic,ink,[.14,0,0],[.23,0,0],.045,'steel',1.84)
  rod(optic,iron,[.23,0,0],[.329,0,0],.085)
  rod(optic,0x379bb5,[.328,0,0],[.338,0,0],.074,glass())
  for(const d of [-.135,.098])box(optic,rubber,d,-.054,0,.045,.192,.124)
  cylinder(optic,iron,0,.069,0,.047,.08)
 }
 soft(gun,rubber,grip,-.144,0,.101,.204,.088).rotation.z=-.22
 box(gun,ink,grip+.09,-.147,0,.138,.018,.049)
 box(gun,ink,grip+.155,-.11,0,.018,.092,.049)
 if(id==='glock18'){
  soft(gun,ink,.626,-.04,0,.421,.08,.102)
  soft(gun,iron,end-.225,.019,0,.45,.082,.109)
  for(let i=0;i<5;i++){
   box(gun,ink,.45+.021*i,.028,0,.011,.068,.112)
   box(gun,rubber,end-.048-.028*i,.062,0,.017,.006,.061)
  }
  tube(.81,end,.032,ink)
  soft(gun,ink,.773,-.096,0,.13,.068,.09)
  tube(.82,.853,.033,0x7ecde8,-.1)
  soft(mag,iron,-.205,-.194,0,.082,.245,.074).rotation.z=-.22
  box(mag,ink,-.23,-.31,0,.105,.043,.094)
 }else if(id==='revolver'){
  soft(gun,iron,.586,.016,0,.296,.167,.129)
  soft(gun,iron,.736,.165,0,.465,.05,.136)
  tube(.747,end,.056,silver)
  soft(gun,ink,.865,.084,0,.2,.084,.118)
  for(let i=0;i<4;i++)box(gun,iron,.817+.038*i,.086,0,.02,.062,.125)
  rod(mag,iron,[-.123,.122,0],[.103,.122,0],.112).name='cylinder'
  for(let i=0;i<5;i++){
   const a=i*tau/5,y=.122+Math.cos(a)*.104,z=Math.sin(a)*.104
   rod(mag,ink,[-.086,y,z],[.07,y,z],.02)
  }
  rail(.52,11,.198);reflex(.649,.278)
 }else if(id==='mp7'){
  soft(gun,ink,.581,-.012,0,.579,.133,.116)
  for(const s of both)rod(gun,iron,[.12,0,s*.047],[.47,0,s*.047],.014)
  soft(gun,rubber,.12,-.055,0,.044,.184,.105)
  soft(mag,iron,-.19,-.188,0,.079,.257,.078).rotation.z=-.22
  soft(gun,ink,.777,-.172,0,.079,.229,.089)
  rail(.34,15,.066);reflex(.519,.145);suppress(.854,.05)
 }else if(id==='val'||id==='vss'){
  const wood=id==='vss',stock=wood?0xb26034:iron,material=wood?'wood':'steel'
  // Open thumbhole and separate cheek piece on the VSS.
  soft(gun,stock,.163,-.024,0,.319,wood?.092:.039,.089,material)
  soft(gun,stock,.051,-.113,0,wood?.106:.032,.204,.095,material)
  rod(gun,stock,[.035,-.2,0],[.322,wood?-.2:-.054,0],wood?.037:.018,material)
  if(wood){
   soft(gun,stock,.314,-.145,0,.1,.21,.102,material).rotation.z=-.27
   soft(gun,stock,.132,.018,0,.22,.053,.105,material)
   scope(.505,.164,.87)
  }else reflex(.464,.131)
  soft(gun,ink,.483,-.012,0,.426,.137,.116)
  soft(gun,rubber,.737,0,0,.206,.121,.13)
  for(let i=0;i<6;i++){
   box(gun,iron,.659+.03*i,.007,0,.013,.111,.135)
   const a=i*.139
   soft(mag,wood?ink:0x643956,.41*(1-Math.cos(a)),-.41*Math.sin(a),0,.111,.074,.085).rotation.z=a
  }
  suppress(.806,.064)
  box(gun,ink,end-.083,.084,0,.024,.081,.027)
 }else if(id==='hk416'){
  soft(gun,fde,.132,-.065,0,.227,.185,.128)
  soft(gun,rubber,.031,-.091,0,.034,.225,.13)
  tube(.13,.37,.044)
  soft(gun,0xae854d,.555,-.012,0,.544,.154,.144)
  soft(gun,iron,.915,-.01,0,.37,.141,.145)
  for(let i=0;i<10;i++){
   const x=.764+i*.034
   box(gun,ink,x,0,0,.018,.055,.161)
   box(gun,ink,x,-.079,0,.018,.025,.112)
  }
  rail(.343,22);reflex(.623);tube(.309,.503,.056,ink,.158)
  box(gun,iron,.41,.11,0,.082,.092,.08)
  soft(gun,fde,.915,-.13,0,.187,.049,.08).rotation.z=-.45
  soft(mag,ink,.04,-.144,0,.135,.319,.097).rotation.z=.2
  tube(1.08,end,.031);tube(end-.11,end,.045,ink)
 }else if(id==='aa12'){
  soft(gun,rubber,.18,-.059,0,.348,.216,.156)
  soft(gun,iron,.657,-.012,0,.826,.168,.171)
  soft(gun,silver,.623,.031,0,.76,.089,.175)
  soft(gun,ink,.973,-.058,0,.23,.117,.187)
  tube(1.03,end,.054);tube(end-.114,end,.063,ink)
  for(const x of [.384,1.026])box(gun,ink,x,.124,0,.028,.123,.064)
  rod(mag,ink,[.093,-.186,-.16],[.093,-.186,.16],.217).name='drum'
  for(const s of both){
   rod(mag,iron,[.093,-.186,s*.16],[.093,-.186,s*.176],.106)
   for(let i=0;i<12;i++){
    const a=i*pi/6
    box(mag,iron,.093+.152*Math.cos(a),-.186+.152*Math.sin(a),s*.161,.071,.02,.012).rotation.z=a
   }
  }
 }else if(id==='pkp'){
  soft(gun,ink,.17,-.035,0,.309,.082,.121)
  rod(gun,0x765336,[.034,-.198,0],[.31,-.046,0],.031,'wood')
  soft(gun,rubber,.035,-.094,0,.058,.227,.124)
  soft(gun,iron,.512,-.014,0,.539,.176,.181)
  tube(.743,end,.048);tube(end-.105,end,.061,ink)
  for(let i=0;i<12;i++)tube(.787+i*.043,.811+i*.043,.054,ink)
  rod(gun,ink,[.762,.203,0],[.974,.203,0],.036).name='carryHandle'
  for(const s of both)rod(gun,iron,[.868+s*.17,.023,0],[.868+s*.09,.199,0],.02)
  soft(mag,olive,.075,-.154,0,.328,.315,.318).name='ammoBox'
  soft(mag,ink,.075,-.034,0,.342,.06,.333)
  for(let i=0;i<11;i++){
   const a=i*.16,y=.164*Math.sin(a)-.033,z=-.179*Math.cos(a)
   rod(mag,gold,[.032,y,z],[.202,y,z],.014)
   box(mag,iron,.107,y,z,.031,.031,.031)
  }
  bipod(1.284,true)
 }else if(id==='barrett'){
  soft(gun,rubber,.04,-.086,0,.078,.241,.151)
  soft(gun,iron,.516,-.008,0,1.012,.184,.167)
  soft(gun,ink,.186,.084,0,.295,.065,.147)
  soft(mag,ink,.08,-.147,0,.223,.282,.13)
  for(let i=0;i<7;i++)box(gun,rubber,.712+i*.044,.014,0,.027,.061,.172)
  tube(.99,end-.203,.049)
  for(const s of both)rod(gun,ink,[1.045,.01,s*.046],[end-.239,.01,s*.046],.009)
  scope(.53,.221,1.17);bipod(.991)
  // Two open chambers with swept baffles on either side of the bore.
  const brake=group(gun,end,0,0);brake.name='arrowheadBrake'
  for(const s of both){
   box(brake,iron,-.125,.064*s,0,.216,.023,.199)
   for(let j=0;j<3;j++)
    box(brake,iron,-.212+j*.077,0,s*.056,.036,.133,.125).rotation.y=-s*.5
  }
 }
}
export function firearm(parent,u,id,scale=1){
 const gun=group(parent),boss=u.type==='boss',pistol=guns[id].cls==='pistol',mp=id==='mp5',pump=id==='m870',sr=id==='sr'
 const awm=id==='awm',scar=id==='scar',pdw=id==='p90',vector=id==='vector',saw=id==='m249',ak=id==='ak12',drum=id==='saiga'
 const length=mount(u,id).reach/M/scale,coat=awm?olive:id==='deagle'?silver:pistol||sr||scar?fde:ink
 const grip=pistol?.54:id==='mp7'?.48:pdw?.57:.37
 const rear=grip-.12,front=length-(pistol?.04:mp?.31:awm?.64:sr?.22:.17)
 const barrel=(x,end,y,r,c=ink)=>rod(gun,c,[x,y,0],[end,y,0],r)
 gun.name=id
 const mag=group(gun,grip+.145,-.068,0)
 if(Object.hasOwn(tacticalGuns,id)){
  tacticalFirearm(gun,mag,id,length,grip)
 }else{
  soft(gun,coat,(rear+front)/2,-.026,0,front-rear,.121,.102)
  soft(gun,ink,grip,-.15,0,.089,.19,.077).rotation.z=-.24
  barrel(rear,length,0,boss?.052:.029,iron)
  barrel(length-(mp?.28:pistol?.03:.1),length,0,mp||boss?.055:.039,ink)
  if(id==='deagle'){
   soft(gun,silver,.69,.042,0,.47,.112,.128)
   barrel(.51,length,.075,.042,silver)
   for(let i=0;i<6;i++)box(gun,iron,.47+i*.019,.05,0,.009,.085,.132)
   box(gun,rubber,.897,.111,0,.034,.032,.028)
   soft(mag,ink,-.164,-.177,0,.117,.042,.103)
  }else if(pdw){
   // Bullpup bridge and two open grip loops under a longitudinal magazine.
   soft(gun,rubber,.166,-.065,0,.317,.26,.16)
   soft(gun,ink,.54,-.189,0,.6,.064,.109)
   soft(gun,ink,.839,-.109,0,.09,.209,.13).rotation.z=-.38
   soft(gun,iron,.497,.014,0,.77,.088,.15)
   soft(mag,0x69462a,-.227,.157,0,.655,.071,.138,glass())
   for(let i=0;i<16;i++)rod(mag,gold,[-.51+i*.038,.173,-.054],[-.51+i*.038,.173,.054],.013)
   for(const x of [.49,.742])soft(gun,ink,x,.154,0,.044,.114,.109)
   soft(gun,iron,.628,.211,0,.357,.035,.122)
   soft(gun,rubber,.609,.273,0,.115,.123,.133)
   box(gun,0x46c1c9,.669,.276,0,.009,.086,.084,glass())
  }else if(!pistol){
   barrel(.06,rear,-.04,.032,silver)
   if(vector||saw){
    for(const s of both)rod(gun,iron,[.04,-.16,s*.048],[rear,-.047,s*.048],.018)
   }else if(awm){
    soft(gun,olive,.134,-.044,0,.26,.094,.131)
    soft(gun,olive,.193,-.203,0,.343,.054,.097)
    soft(gun,olive,.089,-.139,0,.106,.14,.13)
   }else soft(gun,mp?iron:coat,.124,-.072,0,.205,mp?.05:scar?.214:.14,scar?.14:.089)
   box(gun,rubber,.036,-.096,0,.03,.19,.096)
   soft(gun,pump?0x6e462f:sr||scar?fde:coat,(front+.59)/2,-.02,0,front-.59,.14,.12)
   for(let i=0;i<12;i++)box(gun,pump?ink:iron,.6+i*(front-.6)/12,pump?-.05:.061,0,.016,pump?.12:.026,.13)
   if(pump){
    barrel(.52,length-.15,-.083,.032)
    for(let j=0;j<5;j++)for(const s of both){
     const x=.29+.053*j
     cylinder(gun,0xd42e19,x,-.02,s*.07,.021,.119)
     cylinder(gun,gold,x,.04,s*.07,.022,.025)
    }
   }else if(vector){
    soft(gun,iron,.572,-.194,0,.208,.304,.135).rotation.z=.31
    soft(gun,rubber,.614,-.316,0,.242,.087,.148)
    soft(mag,ink,.21,-.19,0,.083,.43,.083)
    soft(mag,iron,.21,-.406,0,.102,.039,.102)
    for(let i=0;i<4;i++)box(gun,rubber,.484+i*.039,-.179,0,.013,.091,.142).rotation.z=.31
   }else if(drum){
    rod(mag,rubber,[.051,-.146,-.147],[.051,-.146,.147],.171)
    for(const s of both)rod(mag,iron,[.051,-.146,s*.148],[.051,-.146,s*.16],.108)
    barrel(length-.19,length,0,.058,iron)
   }else if(saw){
    soft(mag,olive,.06,-.156,0,.32,.305,.32)
    soft(mag,fde,.06,-.049,0,.334,.074,.336)
    for(let i=0;i<9;i++){
     const a=i*.21
     rod(mag,gold,[0,.129*Math.sin(a)-.03,-.165*Math.cos(a)],[.155,.129*Math.sin(a)-.03,-.165*Math.cos(a)],.014)
    }
    for(const s of both)rod(gun,iron,[1.14,-.07,s*.084],[.73,-.144,s*.102],.022)
    for(let i=0;i<7;i++)box(gun,ink,.78+i*.055,.02,0,.031,.045,.133)
   }else if(ak){
    for(let i=0;i<6;i++){
     const a=i*.15
     soft(mag,iron,.45*(1-Math.cos(a)),-.45*Math.sin(a),0,.109,.078,.08).rotation.z=a
    }
    const hood=geometry('hood',()=>new T.TorusGeometry(.05,.012,6,16))
    part(gun,hood,iron,front,.105,0,1,1,1).rotation.y=pi/2
    box(gun,ink,front,.05,0,.03,.124,.024)
   }else if(awm||scar){
    soft(mag,iron,.053,-.109,0,.151,awm?.17:.239,.09)
    if(scar){
     soft(gun,ink,.85,-.197,0,.081,.232,.084)
     soft(gun,0xb58855,.661,.049,0,.77,.083,.146)
     barrel(.363,.807,.182,.055)
     for(const x of [.458,.67])box(gun,ink,x,.132,0,.047,.118,.101)
     barrel(.733,.825,.182,.069)
    }
   }else if(boss){
    rod(mag,iron,[0,-.14,-.145],[0,-.14,.145],.17)
    for(let i=0;i<7;i++)cylinder(gun,gold,i*.044,-.06,-.14,.016,.135)
   }else{
    soft(mag,ink,.01,-.085,0,.105,.18,.073)
    soft(mag,iron,sr?.01:.041,-.212,0,.103,sr?.088:.15,.072).rotation.z=sr?0:.38
    if(!sr&&!mp)soft(gun,fde,.78,-.149,0,.071,.165,.08)
   }
   if(awm){
    barrel(.31,1.053,.173,.063)
    barrel(.853,1.12,.173,.102)
    barrel(1.12,1.126,.173,.086,0x486875)
    for(const x of [.45,.712])box(gun,ink,x,.12,0,.043,.167,.104)
    cylinder(gun,iron,.59,.259,0,.058,.111)
    rod(gun,silver,[.417,0,0],[.382,-.074,.197],.018)
    oval(gun,rubber,.382,-.074,.197,.089,.084,.089)
    for(const s of both)rod(gun,iron,[front-.04,-.071,s*.061],[front+.19,-.462,s*.283],.019)
    barrel(front,length,0,.044,iron)
    for(let i=0;i<3;i++)box(gun,ink,length-.034-i*.067,0,0,.05,.129,.158)
   }else if(sr){
    barrel(.28,.8,.159,.055)
    for(const x of [.38,.61])box(gun,ink,x,.106,0,.036,.132,.09)
    barrel(.704,.842,.159,.084);barrel(.843,.847,.159,.069,0x39bbae)
    cylinder(gun,iron,.54,.233,0,.045,.078)
    for(const s of both)rod(gun,iron,[.84,-.08,s*.06],[1.21,-.105,s*.09],.018)
    for(let i=0;i<3;i++)box(gun,iron,length-.04-i*.039,0,0,.019,.102,.092)
   }else if(!pump&&!scar){
    soft(gun,ink,.47,.126,0,.13,.126,.132)
    box(gun,0x376b75,.538,.135,0,.009,.071,.085,glass())
   }
  }else{
   soft(gun,fde,.615,.04,0,.354,.082,.105)
   for(let i=0;i<5;i++)box(gun,iron,.46+i*.021,.047,0,.009,.076,.108)
   box(mag,ink,-.16,-.166,0,.09,.03,.08)
  }
 }
 const peq=id==='vss'||id==='val'?.79:id==='mp7'?.84:id==='barrett'?.985:length-(pistol?.116:mp?.35:.29)
 soft(gun,pistol?ink:fde,peq-.055,-.01,-.06,.133,.075,.069)
 const port=(u.type==='boss'?24.6:guns[id].port)/M/scale
 box(gun,iron,port,0,3/M/scale,.086,.038,.012).name='port'
 group(gun,length,0,0).name='muzzle'
 const emitter=group(gun,peq,0,0)
 return {gun,mag,emitter,grip}
}
// Local +X runs from the grip to the point. Keep the broad face up for the overhead camera.
// Each section gives x, spine, grind line and cutting edge in the XZ plane.
function bladeProfile(o,sections,steel,edge,energy=false){
 for(let face=0;face<2;face++){
  const shape=geometry(o.name+':facet'+face,()=>{
   const outline=new T.Shape()
   outline.moveTo(sections[0][0],sections[0][1+face])
   for(let i=1;i<sections.length;i++)outline.lineTo(sections[i][0],sections[i][1+face])
   for(let i=sections.length-2;i>=0;i--)outline.lineTo(sections[i][0],sections[i][2+face])
   const depth=face?.022:.046
   return new T.ExtrudeGeometry(outline,{depth,bevelEnabled:false}).translate(0,0,-depth/2).rotateX(pi/2)
  })
  part(o,shape,face?edge:steel,0,0,0,1,1,1,face||energy?luminous:'steel')
 }
}

export function meleeBlade(parent,id){
 const o=group(parent)
 o.name=id
 const band=(x,r,width,color,kind='steel',sides=12)=>{
  const m=cylinder(o,color,x,0,0,r,width,kind,1,sides)
  m.rotation.z=pi/2
  return m
 }
 if(id==='knife'){
  soft(o,olive,0,0,0,.32,.115,.127,'fabric')
  for(let i=-3;i<=3;i++)band(i*.04,.07,.018,0x879450,'fabric')
  band(-.17,.078,.045,iron)
  soft(o,silver,.177,0,.018,.047,.092,.286)
  const ring=geometry('bayonetRing',()=>new T.TorusGeometry(.069,.019,8,20))
  part(o,ring,silver,.177,0,-.135,1,1,1).rotation.y=pi/2
  bladeProfile(o,[[.19,-.088,.044,.09],[.73,-.088,.044,.09],[.87,-.046,.026,.078],
   [1.04,-.027,-.027,-.027]],0x586878,0xf3fbff)
  soft(o,ink,.51,0,-.023,.47,.052,.042)
  box(o,silver,.51,0,-.051,.43,.054,.009)
 }else if(id==='machete'){
  soft(o,0x804428,0,0,0,.38,.128,.157,'wood')
  for(const x of [-.115,0,.115])cylinder(o,gold,x,0,0,.019,.136)
  band(-.19,.104,.056,gold)
  band(.19,.102,.075,gold)
  band(.149,.089,.019,rubber)
  bladeProfile(o,[[.22,-.078,.04,.093],[.42,-.129,.005,.067],[.63,-.137,.037,.11],
   [.85,-.082,.167,.25],[1.02,.003,.223,.309],[1.16,.104,.245,.299],
   [1.27,.222,.222,.222]],0x8995a1,0xfff2ce)
  rod(o,iron,[.31,.023,-.052],[.613,.023,-.097],.012)
 }else if(id==='katana'){
  soft(o,0xe5cd99,-.053,0,0,.478,.09,.116,'fabric')
  for(let i=0;i<8;i++)for(const sign of both){
   const wrap=box(o,rubber,-.259+i*.059,0,0,.033,.114,.138,'fabric')
   wrap.rotation.y=sign*.39
  }
  band(-.303,.074,.038,gold)
  band(.19,.166,.043,gold,'steel',6)
  band(.19,.135,.051,ink,'steel',6)
  band(.25,.071,.076,gold)
  bladeProfile(o,[[.276,-.071,.026,.072],[.57,-.074,.025,.071],[.85,-.09,.008,.053],
   [1.13,-.122,-.019,.019],[1.39,-.166,-.076,-.035],[1.59,-.211,-.128,-.086],
   [1.696,-.235,-.235,-.235]],0xc9ecf7,0x71f6ff)
 }else if(id==='plasma'){
  const neon=0xff3ee0,ion=0x4efaff
  band(-.024,.084,.409,rubber,'fabric')
  for(const x of [-.204,-.148,-.092,.101])band(x,.09,.031,iron)
  band(-.167,.092,.022,ion,luminous)
  band(.176,.15,.125,ink,'steel',8)
  band(.161,.158,.046,neon,luminous)
  band(.213,.154,.024,ion,luminous)
  for(const s of both){
   soft(o,iron,.29,0,s*.134,.243,.135,.086).rotation.y=s*.28
   box(o,ion,.283,0,s*.134,.157,.14,.025,luminous).rotation.y=s*.28
  }
  bladeProfile(o,[[.23,-.127,.05,.126],[.52,-.14,.063,.145],[1.31,-.14,.063,.145],
   [1.53,-.104,-.037,.05],[1.61,-.1,-.1,-.1]],neon,ion,true)
  box(o,0xffedfd,.847,0,-.055,1.22,.051,.039,luminous)
 }
 return o
}

function bladeRig(torso,suit,g){
 const sheath=group(torso,-.68,.54,0),mount=group(torso,.35,.34,.3)
 const hand=group(mount,.43,.052,0)
 sheath.name='bladeSheath';mount.name='bladeMount';hand.name='bladeHand'
 sheath.rotation.set(-.46,-1.76,-.37,'YZX')
 const centers={knife:.425,machete:.525,katana:.686,plasma:.69}
 for(const id of meleeOrder){
  meleeBlade(sheath,id).position.x=-centers[id]
  meleeBlade(hand,id)
 }
 // Open pack clips leave the blade silhouette and finish visible.
 for(const side of both){
  soft(torso,rubber,-.604,.54-side*.08,side*.19,.185,.116,.058)
  box(torso,iron,-.711,.54-side*.08,side*.19,.047,.133,.058)
 }
 // The gun assembly includes both arms. Give the blade pose its own bent off hand.
 const sleeves=group(torso)
 rod(sleeves,suit,[0,.47,.29],[.35,.34,.3],.122,'fabric',.83)
 oval(sleeves,suit,.35,.34,.3,.215,.215,.215,'fabric')
 rod(mount,suit,[0,0,0],[.41,.052,0],.103,'fabric',.75)
 oval(mount,ink,...hand.position.toArray(),.177,.186,.16,'fabric')
 rod(mount,ink,[.288,.036,0],[.34,.043,0],.092)
 rod(sleeves,suit,[0,.47,-.29],[.056,.14,-.395],.12,'fabric',.86)
 rod(sleeves,suit,[.056,.14,-.395],[.334,.284,-.272],.1,'fabric',.72)
 oval(sleeves,ink,.334,.284,-.272,.162,.159,.153,'fabric')
 let equipped
 return stride=>{
  const id=g.save.melee,swing=g.meleeSwing>0,drawn=swing||g.holstered
  if(id!==equipped){
   for(let i=0;i<meleeOrder.length;i++)sheath.children[i].visible=hand.children[i].visible=meleeOrder[i]===id
   equipped=id
  }
  sheath.visible=!drawn
  mount.visible=hand.visible=sleeves.visible=drawn
  const t=swing?1-g.meleeSwing/g.meleeSwingMax:0
  mount.rotation.y=swing?melees[id].arc*pi/180*.58*(2*(1-t)**3-1):-.19
  mount.position.x=swing?.4+.055*Math.cos(pi*t):.35+.025*stride
  mount.position.y=swing?.395-.09*t:.34+.04*stride
  hand.rotation.y=swing?-.18*(1-t)**3:0
  hand.rotation.z=swing?.08-.15*t:.2+.036*stride
  hand.rotation.x=swing?-.12:.32
  return drawn
 }
}
const uniforms={
 hawk:[0x526b56,0x3a4643,0x8a8f73],bastion:[0x445264,0x3b5061,0x536375],
 viper:[0x232633,0x343743,0x181d29],pyro:[0x373337,0x2d3036,0x3c3c42],
 medic:[0x208379,0xe5ece2,0xfff9e9],reaper:[0x242435,0x171b23,0x292836]
}
export function soldier(parent,u,g){
 const me=u===g.p,boss=u.type==='boss',elite=u.type==='elite',scav=u.type==='rival'
 const scale=boss?2.2/1.88:1
 const role=me?g.operator.id:null,viper=role==='viper'
 const [suit,vest,helmet]=me?uniforms[role]:
  boss||elite?[0x333b44,boss?iron:ink,ink]:scav?[0x505846,ink,olive]:[0x918568,0x555936,0xbd9b66]
 const base=group(parent),pivot=group(base,0,.94,0),body=group(pivot,0,-.94,0)
 base.scale.setScalar(scale)
 const legs=both.map(s=>{
  const leg=group(body,0,.85,s*.137)
  leg.name=s<0?'leftLeg':'rightLeg'
  oval(leg,suit,0,-.204,0,.27,.55,.235,'fabric')
  soft(leg,vest,0,-.22,s*.094,.182,.205,.073,'fabric')
  const shin=group(leg,0,-.385,0)
  oval(shin,suit,-.021,-.174,0,.217,.43,.211,'fabric')
  soft(shin,ink,.089,-.036,0,.11,.194,.184)
  soft(shin,rubber,.034,-.384,0,.33,.167,.214)
  box(shin,iron,.048,-.452,0,.32,.044,.207)
  return {leg,shin,s}
 })
 const torso=group(body,0,.84,0);torso.name='torso'
 oval(torso,suit,-.03,.331,0,.43,.747,.538,'fabric')
 soft(torso,vest,0,.327,0,.458,.511,.536,'fabric')
 soft(torso,ink,.203,.375,0,.097,.354,.414)
 soft(torso,ink,0,.043,0,.465,.109,.554)
 box(torso,silver,.243,.05,0,.04,.07,.102)
 for(let i=-1;i<=1;i++){
  soft(torso,vest,.255,.261,i*.136,.122,.226,.12,'fabric')
  box(torso,iron,.312,.307,i*.136,.028,.033,.116)
 }
 const back=scav?.405:.265
 soft(torso,vest,-.226-back/2,.35,0,back,scav?.729:.52,.467,'fabric')
 for(const s of both){
  soft(torso,olive,-.239-back,.346,s*.114,.108,.37,.204,'fabric')
  soft(torso,vest,0,.564,s*.188,.483,.111,.121,'fabric')
  box(torso,ink,-.255-back,.298,s*.101,.103,.043,.232)
  if(boss||elite)soft(torso,iron,0,.486,s*.36,.44,.284,.24)
 }
 if(scav)oval(torso,olive,-.116,.641,0,.573,.378,.633,'fabric')
 const head=group(torso,.052,.781,0);head.name='head'
 oval(head,ink,0,-.041,0,.372,.441,.35,'fabric')
 oval(head,helmet,-.025,.087,0,.492,.346,.486,scav?'fabric':'steel')
 soft(head,ink,-.225,.063,0,.074,.093,.32)
 soft(head,iron,.202,.106,0,.091,.12,.101)
 soft(head,boss?iron:rubber,.154,-.044,0,.125,boss?.31:.141,.375)
 if(me&&g.save.rig){
  for(const s of both){
   soft(torso,olive,.208,.32,s*.253,.164,.256,.101,'fabric')
   box(torso,silver,.242,.541,s*.191,.084,.08,.09)
  }
  if(g.save.rig>=3)rod(torso,ink,[-.18,.42,-.29],[-.23,.855,-.29],.011)
 }
 if(me&&g.save.helmet){
  for(const s of both)soft(head,iron,0,.086,s*.238,.287,.047,.034)
  if(g.save.helmet===3)soft(head,iron,.216,-.09,0,.078,.199,.399)
  if(g.save.helmet>=4)for(const z of [-.168,-.056,.056,.168]){
   rod(head,ink,[.17,.146,z],[.341,.146,z],.054)
   rod(head,g.save.helmet===5?0x52ffff:0x8fff6b,[.34,.146,z],[.349,.146,z],.042,luminous)
  }
 }
 if(role==='pyro'){
  soft(head,0x903914,.197,-.013,0,.148,.254,.47)
  soft(head,0xff710b,.244,.004,0,.088,.158,.429,luminous).name='blastVisor'
  for(const side of both){
   const z=.32*side
   const tank=cylinder(torso,0xe9530a,-.294,.468,z,.125,.642)
   tank.name='incendiaryTank'
   for(const y of [.22,.67,.79])cylinder(torso,ink,-.294,y,z,.131,.056)
   cylinder(torso,0xff9820,-.294,.833,z,.068,.073,luminous)
   for(let j=0;j<3;j++)box(torso,0xff5609,.1-j*.09,.619,z*.79,.048,.051,.124,luminous)
  }
 }else if(role==='medic'){
  soft(head,0x23ffc1,.22,-.009,0,.084,.115,.406,luminous).name='nanoVisor'
  soft(torso,0x087768,-.57,.36,0,.116,.53,.485)
  for(const [h,d] of [[.1,.34],[.34,.1]]){
   box(torso,0x44ff94,-.637,.36,0,.027,h,d,luminous).name='medPackCross'
   box(head,0x12d481,0,.275,0,h*.88,.032,d*.88,luminous)
  }
  for(const side of both)oval(head,0x16d6aa,-.04,-.049,side*.254,.13,.13,.059,luminous)
  rod(head,ink,[0,-.1,.242],[.24,-.16,.1],.016)
 }else if(role==='reaper'){
  part(head,rock,0x292936,-.084,.05,0,.64,.57,.601,'fabric').name='sniperHood'
  soft(head,0x100f17,.202,-.057,0,.109,.212,.408,'fabric')
  for(const [x,r,c,mat] of [[.269,.12,ink,'steel'],[.33,.099,gold,'steel'],[.35,.072,0xff143b,luminous],[.364,.027,0xffbb45,luminous]])
   rod(head,c,[x-.055,.007,.121],[x,.007,.121],r,mat).name='rangefinder'
  for(const side of both){
   const collar=soft(torso,0x474352,-.08,.68,side*.24,.569,.209,.136,'fabric')
   collar.rotation.z=-.38
   for(let i=0;i<3;i++)box(torso,silver,-.19+i*.087,.755-i*.03,side*.25,.033,.064,.138)
  }
 }else if(role==='bastion'){
  soft(head,0x26394a,.15,.013,0,.221,.342,.498)
  soft(head,0xffbb47,.261,.019,0,.045,.049,.405,luminous).name='shieldSlit'
  for(const side of both)soft(torso,0x577798,0,.52,side*.359,.517,.316,.276)
 }else if(role==='hawk'){
  for(const side of both){
   rod(head,ink,[.15,.02,side*.107],[.273,.02,side*.107],.105)
   rod(head,0x62eeff,[.27,.02,side*.107],[.294,.02,side*.107],.076,luminous).name='reconLens'
  }
 }else if(viper){
  for(const side of both){
   const lens=soft(head,side<0?0x56faff:0xaf74ff,.223,.002,side*.093,.078,.089,.158,luminous)
   lens.name='viperVisor'
   lens.rotation.x=side*.19
  }
  box(torso,0x86edff,-.29,.658,0,.091,.083,.305,luminous).name='collarBeacon'
  box(torso,0xb57aff,-.29,.628,0,.121,.042,.376,luminous)
 }else soft(head,boss?0xff982c:elite?0xc82c23:scav?0xdc8e3d:0x315461,.212,-.024,0,.063,boss?.041:.084,.338,boss?luminous:glass())
 for(const s of both){
  oval(head,ink,-.031,-.032,s*.206,.161,.194,.084)
  box(head,iron,-.048,.055,s*.22,.224,.04,.035)
 }
 for(const s of both){
  box(head,iron,.011,.233,s*.091,.191,.046,.053)
  box(torso,me?0x9cc387:vest,-.174,.587,s*.198,.151,.042,.063,'fabric')
  for(let i=0;i<3;i++)box(torso,0x958667,-.213-back,.287+i*.093,s*.178,.056,.042,.123,'fabric')
  soft(torso,ink,-.07,.128,s*.281,.122,.159,.084,'fabric')
 }
 rod(torso,ink,[-.33,.48,-.177],[-.392,1.032,-.239],.012)
 if(me||elite)box(torso,elite?0xc13929:0x99cc82,-.05,.523,.315,.17,.068,.047)
 const arms=group(torso),weaponMount=group(arms,0,barrelY/scale-.84,0)
 weaponMount.name='weaponMount'
 const weapons={}
 // Batch every weapon that can be drawn in this raid, including lost gear.
 const gear=g.corpse?.corpseGear
 const slots=[g.save.gun,g.save.sidearm,gear?.gun,gear?.sidearm].filter(Boolean)
 for(const id of me?new Set(slots):[u.weapon]){
  const hand=group(weaponMount)
  const w=weapons[id]={...firearm(hand,u,id,scale),hand}
  for(const s of both){
   const elbow=[.149,-.135,s*.347],wrist=[s>0?w.grip:guns[id].cls==='pistol'?.58:.711,-.111,s*.058]
   rod(hand,suit,[-.031,.154,s*.302],elbow,.124,'fabric',.82)
   rod(hand,suit,elbow,wrist,.102,'fabric',.72)
   oval(hand,ink,...wrist,.154,.16,.154,'fabric')
  }
 }
 const poseBlade=me?bladeRig(torso,suit,g):null
 if(me)weaponMount.visible=!poseBlade(0)
 if(boss)halo(base,0xff792e,.04,1.16,.048)
 if(g.map.biome==='night'){
  const rim=me?cyan:boss?amber:0xff6149
  for(const k of both)box(torso,rim,0,.58,k*.29,.239,.044,.062,luminous)
  if(!me&&!boss)halo(base,rim,.045,.491,.038)
 }
 if(me)halo(base,0xbdee73,.04,.64,.034)
 // Isolate VIPER's batch materials so cloak never fades NPCs or terrain.
 const shimmer=new Map(),violetTint=new T.Color(0x7549ce)
 if(viper)base.traverse(o=>{
  if(!o.isMesh)return
  const src=o.material
  if(!shimmer.has(src))shimmer.set(src,src.clone())
  o.material=shimmer.get(src)
  o.material.userData.cloak=true
 })
 let death,phase=0,lastX=u.x,lastY=u.y
 return (dt,deathTime=0)=>{
  for(const [src,mat] of shimmer){
   const active=g.cloak>0
   if(mat.transparent!==active){
    mat.transparent=active;mat.depthWrite=!active;mat.needsUpdate=true
   }
   mat.opacity=active?.28+.07*Math.sin(g.clock*14):1
   if(active)mat.color.setHex(0x78dbff)
   else mat.color.copy(src.color)
   if(mat.emissive){
    if(active)mat.emissive.setHex(0x4288bd).lerp(violetTint,.5+.5*Math.sin(g.clock*5))
    else mat.emissive.copy(src.emissive)
   }
  }
  if(!u.hp)death??=g.clock
  const fall=death===undefined?0:Math.min(1,(g.clock+deathTime-death)*2.35)
  const visible=me||dist(g.p,u)<=radius(g,angle(g.p,u))*g.sightScale&&clear(g,g.p,u)
  base.visible=visible
  const dx=(u.x-lastX)/M,dz=(u.y-lastY)/M
  lastX=u.x;lastY=u.y
  if(!base.visible)return
  base.position.set(u.x/M,0,u.y/M)
  const roll=me&&g.dash?1-g.dash/.23:0
  const yaw=roll?Math.atan2(g.dir.y,g.dir.x):u.a
  base.rotation.y=-yaw
  const moving=Math.hypot(dx,dz)
  phase+=moving*2.35
  const stride=Math.min(1,moving/Math.max(.001,dt*4))*Math.sin(phase)
  const dir=Math.atan2(dz,dx)-yaw
  for(const {leg,shin,s} of legs){
   leg.rotation.z=.14+s*.245+s*stride*Math.cos(dir)*.67+Math.sin(roll*pi)*1.23
   leg.rotation.x=-s*.12-s*stride*Math.sin(dir)*.59
   shin.rotation.z=-.23-Math.max(0,-s*stride)*.62-1.57*Math.sin(roll*pi)
  }
  pivot.rotation.z=-roll*tau+fall*1.64+(u.flash>0?.104:0)
  pivot.position.y=.94-.6*fall-.23*Math.sin(roll*pi)**2
  torso.rotation.z=-.51*Math.sin(roll*pi)+.26*fall
  const id=me?g.gun:u.weapon,w=weapons[id]
  for(const key in weapons)weapons[key].hand.visible=key===id
  const reload=me&&g.reload?Math.sin(pi*g.reload/g.reloadTime):0
  const kick=u.kick||0
  if(poseBlade)weaponMount.visible=!poseBlade(stride)
  weaponMount.rotation.y=me&&g.holstered?.44:0
  weaponMount.rotation.x=reload*1.1
  weaponMount.rotation.z=(me&&g.holstered?-.82:0)+kick*.013-reload*.62-1.11*Math.sin(roll*pi)
  weaponMount.position.x=-kick*.017
  w.mag.position.y=-.068+reload*(id==='p90'?.28:-.37)
  base.traverse(o=>{if(o.isMesh)o.flash=u.flash>0&&!g.save.reduce})
  return u.hp&&weaponMount.visible?w.emitter:null
 }
}

function drum(o,red=true){
 const color=red?0xbc311e:0x60715b
 cylinder(o,color,0,.65,0,.546,1.29,'steel',1,24)
 for(const y of [.05,.38,.914,1.29])cylinder(o,y===.05?iron:color,0,y,0,.568,.056,'steel',1,24)
 cylinder(o,ink,.24,1.313,.17,.092,.042)
 cylinder(o,silver,.24,1.34,.17,.063,.025)
 if(red){
  cylinder(o,0xf3e4c9,0,.65,0,.551,.26,'steel',1,24)
  cylinder(o,0xfae4bb,0,1.308,0,.354,.013,'steel',1,24)
  cylinder(o,color,0,1.319,0,.286,.014,'steel',1,24)
  for(const s of both){
   box(o,0xc72317,0,.65,s*.55,.256,.256,.019).rotation.z=pi/4
   box(o,white,0,.65,s*.566,.186,.186,.018).rotation.z=pi/4
   box(o,ink,0,.675,s*.58,.039,.087,.015)
   box(o,ink,0,.585,s*.58,.039,.033,.015)
  }
 }
}
function tank(o,color,wreck=false){
 const hull=group(o)
 soft(hull,ink,0,.64,0,3.16,.793,3.54)
 soft(hull,color,0,1.08,0,3.22,.668,3.12)
 soft(hull,color,0,1.096,1.47,2.87,.322,.746).rotation.x=.66
 for(const s of both){
  soft(hull,rubber,s*1.336,.441,0,.615,.865,3.594)
  for(let i=0;i<6;i++){
   const z=-1.39+i*.55
   rod(hull,iron,[s*1.58,.406,z],[s*1.666,.406,z],.253)
   rod(hull,color,[s*1.62,.406,z],[s*1.679,.406,z],.173)
   box(hull,color,s*1.53,.949,z,.222,.38,.514)
   box(hull,iron,s*1.34,.8,z,.59,.058,.099)
  }
  for(let i=0;i<15;i++)box(hull,iron,s*1.33,.447,1.805-i*.003,.541,.032,.047).position.y=.1+i*.044
  box(hull,0xffdf96,s*1.182,1.09,1.754,.299,.105,.044,glass())
  rod(hull,ink,[s*1.05,1.438,-1.373],[s*1.199,3.01,-1.58],.023)
 }
 for(const s of both){
  box(hull,iron,s*1.38,1.428,-.331,.34,.074,2.19)
  for(let i=0;i<11;i++)box(hull,ink,s*1.38,1.473,-1.35+i*.186,.29,.021,.043)
  for(let i=0;i<4;i++)cylinder(hull,silver,s*1.092,1.439,-1.394+i*.78,.037,.029)
  box(hull,ink,s*.787,1.452,1.18,.48,.13,.235)
  box(hull,0x63969c,s*.787,1.476,1.309,.412,.067,.029,glass())
  box(hull,0xeae4cc,s*1.35,1.413,1.054,.144,.023,.784)
 }
 for(let i=0;i<10;i++)box(hull,ink,0,1.436,-1.47+i*.064,1.62,.042,.026)
 const turret=group(o,0,1.471,0)
 turret.rotation.y=-.72+Math.sin(o.position.x*1.23+o.position.z)*.794
 if(wreck){
  hull.rotation.z=.09
  turret.rotation.z=-.36
  turret.position.set(.39,1.28,-.24)
  for(let j=0;j<6;j++)part(hull,rock,j%3?ink:0x93472d,-1+j*.32,1.46,-1,.48,.32,.5)
 }
 cylinder(turret,iron,0,.045,0,1.03,.206)
 cylinder(turret,color,0,.384,0,1.143,.629,'steel',.757,8)
 for(const s of both){
  for(let i=0;i<3;i++)rod(turret,iron,[s*.784,.377,.39-.155*i],[s*1.026,.71,.549-.129*i],.069)
  box(turret,iron,s*.604,.688,-.39,.322,.203,.536)
  box(turret,ink,s*.604,.792,-.385,.064,.031,.482)
  rod(turret,silver,[s*.365,.716,.289],[s*.365,.777,.56],.021)
 }
 cylinder(turret,ink,.17,.731,-.264,.399,.123)
 cylinder(turret,color,.17,.8,-.264,.362,.07)
 soft(turret,ink,-.442,.74,.32,.42,.19,.272)
 box(turret,0x458593,-.442,.755,.463,.315,.088,.034,glass())
 rod(turret,iron,[0,.408,.735],[0,.523,2.425],.148,'steel',.692)
 for(const z of [1.1,1.452,2.345])rod(turret,color,[0,.49,z-.145],[0,.503,z+.087],.176)
}
const cyan=0x56f5ff,amber=0xffb449
function shipping(o,s,length,depth){
 const color=s.endsWith('Red')?0xb43721:s.endsWith('Blue')?0x25619f:s.endsWith('Ochre')?0xe49b31:0x929fa8
 const x=length/2,z=depth/2
 for(let n=0;n<(s.includes('Tall')?2:1);n++){
  const tier=group(o,0,n*2.6)
  box(tier,color,0,1.3,0,length-.1,2.53,depth-.1,'rib')
  for(const t of both){
   for(const y of [.086,2.514])box(tier,color,0,y,t*z,length,.17,.11)
   for(const k of both){
    box(tier,iron,x*t,1.3,z*k,.13,2.6,.14)
    for(const y of [.108,2.492])box(tier,silver,x*t,y,z*k,.196,.2,.193)
    box(tier,color,x*t,1.3,z*k*.48,.08,2.27,z*.91,'rib')
    for(const f of [.23,.73]){
     cylinder(tier,silver,(x+.082)*t,1.3,k*z*f,.031,2.26)
     box(tier,iron,(x+.116)*t,.91,k*z*f,.053,.096,.35)
    }
   }
   for(let i=0;i<4;i++)box(tier,white,t*(x-.44)-i*.113,2.118,t*z,.068,.25,.018)
  }
  for(let u=.34-x;u<x-.22;u+=.415)box(tier,color,u,2.59,0,.112,.04,depth-.18)
 }
}
function industrial(o,b,i,lamps){
 const s=b.s,w=Math.max(b.w,b.h)/M,d=Math.min(b.w,b.h)/M
 if(b.h>b.w)o.rotation.y=pi/2
 if(s.startsWith('container'))return shipping(o,s,w,d)
 if(s==='blastWall'){
  box(o,white,0,.184,0,w,.368,d,'slab')
  for(const k of both)box(o,white,0,.672,k*d*.31,w,.803,d*.205,'slab').rotation.x=-k*.41
  box(o,0xc6c7be,0,1.274,0,w,.817,d*.49,'slab')
  for(const k of both)box(o,white,0,1.363,k*d*.25,w*.94,.225,.032,'hazard')
 }else if(s==='rockDesert'){
  const boulder=part(o,rock,i%2?0xeaa86b:0xd69b62,0,.69,0,w*1.07,2.31+i%3*.49,d*1.13,'slab')
  boulder.rotation.set(.14,(i%4)*.11,.19)
  part(o,rock,0xc37e4a,-w*.28,.35,d*.24,w*.44,1.13,d*.5,'slab')
 }else if(s==='fuelTank'){
  for(const k of both){
   const x=k*w*.315
   box(o,iron,x,.46,0,.37,.92,2.26)
   box(o,ink,x,.119,0,.65,.235,2.44)
   rod(o,iron,[x-.09,1.49,0],[x+.09,1.49,0],1.127)
   rod(o,0xb5471c,[k*w*.41,1.49,0],[k*w*.44,1.49,0],1.109)
  }
  rod(o,0xe3d3ab,[-w*.48,1.49,0],[w*.48,1.49,0],1.09)
  cylinder(o,iron,0,2.57,0,.396,.24)
  cylinder(o,0xb74320,0,2.73,0,.312,.1)
  rod(o,silver,[-w*.48,1.49,0],[-w*.48,.12,0],.112)
 }else if(s==='solarPanel'){
  for(const k of both)box(o,iron,k*w*.32,.84,0,.19,1.68,.22)
  const panel=group(o,0,1.72);panel.rotation.x=.41
  box(panel,silver,0,0,0,w,.16,d)
  for(let j=0;j<8;j++)for(const k of both)
   box(panel,0x285596,w*((j+.5)/8-.5),.089,k*d*.245,w/8-.047,.034,d*.46,glass())
 }else if(s==='serverRack'){
  soft(o,0x273340,0,1.384,0,w,2.76,d)
  for(const k of both)for(let j=0;j<16;j++){
   const y=.24+j*.155
   box(o,ink,0,y,k*d/2,w*.911,.134,.058)
   for(let m=0;m<3;m++)box(o,[0x3cffae,cyan,amber][(m+j+i)%3],m*.22-w*.36,y,k*(d/2+.04),.146,.048,.025,luminous)
  }
  for(const k of both)box(o,k<0?cyan:amber,0,2.771,k*d*.42,w*.934,.02,.041,luminous)
  lamps.push(new T.Vector3(b.x/M,3.38,b.y/M))
 }else if(s==='cryoPod'){
  cylinder(o,0x126987,0,1.36,0,.623,2.14,glass())
  for(const y of [.24,2.49]){
   cylinder(o,iron,0,y,0,.834,.463)
   cylinder(o,cyan,0,y+.09,0,.849,.067,luminous)
  }
  cylinder(o,0x35dbe6,0,1.36,0,.63,1.789,luminous)
  for(let j=0;j<6;j++){
   const strut=group(o);strut.rotation.y=pi*j/3
   box(strut,iron,0,1.37,.671,.097,2.22,.129)
   box(strut,white,.091,1.56,.644,.028,1.198,.027,luminous)
  }
  halo(o,cyan,2.731,.631,.093)
  lamps.push(new T.Vector3(b.x/M,1.96,b.y/M+.98))
 }else if(s==='labConsole'){
  box(o,ink,0,.571,0,w*.935,1.142,d*.896)
  box(o,iron,0,1.146,0,w,.12,d)
  for(const k of [-1,0,1]){
   const screen=group(o,k*w*.312,1.677,-.225+Math.abs(k)*.173)
   screen.rotation.set(-.153,-k*.245,0)
   soft(screen,rubber,0,0,0,w*.311,.856,.149)
   box(screen,0x12688d,0,0,.08,w*.29,.729,.035,luminous)
   for(let j=0;j<5;j++)box(screen,cyan,-.172,.261-j*.123,.102,.68+.25*Math.sin(j+k),.042,.019,luminous)
   box(o,cyan,k*w*.3,1.221,.457,.74,.031,.124,luminous)
  }
 }
}
function iceBarrier(o,b){
 const w=Math.max(b.w,b.h)/M
 if(b.h>b.w)o.rotation.y=pi/2
 box(o,0xb3cbdb,0,.25,0,w,.5,1,'concrete')
 box(o,0xc4dbe6,0,.97,0,w,1.19,.66,'concrete')
 soft(o,white,0,1.6,0,w,.2,.79,'snow')
 for(const s of both){
  box(o,0x394858,0,1.07,s*.34,w,.45,.04)
  for(let x=.34;x<w-.18;x+=.48)box(o,0xff7518,x-w/2,1.07,s*.37,.25,.49,.025).rotation.z=-.47
  cylinder(o,iron,s*w*.36,1.7,0,.06,.15)
 }
}
function siloCap(o,b,lamps){
 const radius=b.w/(2*M)
 o.scale.setScalar(radius/5)
 box(o,0x8297ab,0,.23,0,10,.46,10,'concrete')
 cylinder(o,0xccd7dc,0,.51,0,4.94,.72,'slab',1,48)
 cylinder(o,ink,0,.88,0,4.17,.045,'steel',1,48)
 cylinder(o,0x516678,0,.91,0,3.91,.06,'steel',1,48)
 box(o,rubber,0,.95,0,.12,.06,7.81)
 halo(o,0xffac37,.96,3.63,.014)
 for(let j=0;j<32;j++){
  const rim=group(o);rim.rotation.y=j*pi/16
  cylinder(rim,iron,0,.91,4.76,.083,.11)
  for(const s of both)box(rim,j%2?ink:0xff9a30,s*.12,.9,4.42,.15,.04,.45).rotation.y=s*.5
  if(j%8===0){
   box(rim,iron,0,1.02,3.91,1.26,.23,.68)
   cylinder(rim,ink,0,1.12,4.56,.24,.53)
   cylinder(rim,j%16?amber:0xff3421,0,1.45,4.56,.21,.23,luminous)
  }
 }
 lamps.push(Object.assign(new T.Vector3(b.x/M,2,b.y/M),{light:0xff6321}))
}
function polarTank(o){
 tank(o,0xd6e5ef)
 for(const s of both){
  soft(o,0x586e84,s*1.5,1.18,0,.28,.43,2.88)
  for(const z of [-.7,.65])box(o,white,s*1.5,1.41,z,.32,.05,.73,'snow')
 }
}
function cover(o,b,i,lamps){
 const s=b.s
 if(s.startsWith('container')||['blastWall','rockDesert','solarPanel','fuelTank','serverRack','cryoPod','labConsole'].includes(s))return industrial(o,b,i,lamps)
 if(s==='iceBarrier')return iceBarrier(o,b)
 if(s==='siloCap')return siloCap(o,b,lamps)
 if(s==='tank_arctic')return polarTank(o)
 if(s.startsWith('tank'))return tank(o,s.includes('sand')?0xad935d:s.includes('dark')?0x444f51:olive)
 if(s.startsWith('barrel'))return drum(o,false)
 if(s.startsWith('sandbag')){
  for(let row=0;row<4;row++){
   const n=row%2?3:2
   for(let j=0;j<n;j++){
    const width=1.68/n
    const bag=soft(o,(i+row+j)%2?0xada071:0x958863,(j+.5-n/2)*width,.172+row*.306,0,width*1.035,.348,.879,'fabric')
    bag.position.z=.036*Math.cos(i+row+j)
    bag.rotation.set(.037*j,(j-1)*.08,Math.sin(i+j+row)*.06)
    box(o,0x716849,bag.position.x,bag.position.y,.44,width*.82,.021,.023,'fabric')
   }
  }
 }else if(s==='throne'){
  soft(o,iron,0,.36,0,2.4,.69,1.25)
  soft(o,0x5f2320,0,1.42,-.43,1.82,2.14,.39,'fabric')
  for(const k of both){
   box(o,gold,k*.98,1.34,-.43,.14,2.5,.42)
   box(o,ink,k,1,.13,.32,.46,1)
   box(o,amber,k,1.24,.13,.23,.04,.93,luminous)
  }
  box(o,gold,0,2.06,-.2,.46,.46,.08).rotation.z=pi/4
 }else if(s==='desk'){
  box(o,white,0,1,0,2.432,.14,1.212,'wood')
  for(const x of [-.899,.899])soft(o,iron,x,.49,0,.513,.978,1.15)
  box(o,ink,0,1.327,-.266,.907,.584,.098)
  box(o,0x3b5961,0,1.337,-.204,.81,.471,.035,glass())
  box(o,ink,0,1.088,.226,.741,.047,.303)
  box(o,white,.763,1.079,.134,.32,.012,.427,'fabric').rotation.y=.334
 }else if(s==='couch'){
  soft(o,0x4a5243,0,.38,0,3.78,.66,1.366,'fabric')
  soft(o,0x40483e,0,.85,-.492,3.77,.828,.418,'fabric')
  for(const x of [-1.2,0,1.2])soft(o,0x747864,x,.732,.11,1.17,.25,.996,'fabric')
 }else if(s.startsWith('barricade')){
  if(b.h>b.w)o.rotation.y=pi/2
  const w=Math.max(b.w,b.h)/M
  box(o,white,0,.2,0,w,.4,1.17,'slab')
  for(const t of both)box(o,white,0,.546,t*.367,w,.663,.189,'slab').rotation.x=-t*.53
  box(o,white,0,.998,0,w,.616,.611,'slab')
  for(const t of both)box(o,white,0,1.098,t*.316,w*.95,.187,.02,'hazard')
 }else{
  const metal=s==='box'
  soft(o,metal?0x617980:white,0,.786,0,1.744,1.561,1.744,metal?'rib':'wood')
  for(const t of both){
   for(const j of both){
    box(o,iron,.806*t,.794,.806*j,.155,1.6,.155)
    box(o,metal?iron:white,0,.78+.674*t,.875*j,1.744,.129,.052,metal?'steel':'wood')
    box(o,iron,t*.575,1.574,j*.778,.148,.081,.21)
   }
   box(o,metal?iron:0x6a5032,t*.548,1.573,0,.086,.061,1.735)
   if(!metal)box(o,white,0,.759,t*.893,1.899,.153,.057,'wood').rotation.z=t*.731
  }
  box(o,0xe3d8b0,.303,.992,.907,.452,.28,.027,'fabric')
  box(o,ink,.31,1,.93,.294,.05,.013)
 }
}
function pineSnow(parent,wind,b,r){
 const x=b.x/M,z=b.y/M
 cylinder(parent,0x4e413b,x,1.7,z,.38,3.4,'wood',.47,9)
 const crown=group(wind,x,1.18,z)
 crown.scale.setScalar(.83+r()*.3)
 for(let j=0;j<4;j++){
  const tier=group(crown,0,j*.96),radius=1.86-j*.32
  tier.rotation.y=j*1.31
  cylinder(tier,0x224b45,0,.95,0,radius,2.36,'leaves',.035,11)
  cylinder(tier,white,0,1.29,0,radius*.88,2.12,'snow',.02,11)
  for(let i=0;i<8;i++){
   const branch=group(tier);branch.rotation.y=i*pi/4
   const y=r()*.32
   part(branch,rock,0x294f4c,0,y,radius*.68,radius*.59,.6,radius*.86,'leaves').rotation.x=.35
   part(branch,rock,white,0,y+.24,radius*.68,radius*.56,.47,radius*.86,'snow').rotation.x=.35
  }
 }
 return crown
}
function tree(parent,wind,b,index,r){
 const o=group(parent,b.x/M,0,b.y/M),broad=index%3===1
 cylinder(o,0x89684b,0,1.65,0,.366,3.31,'wood',.491,9)
 const crown=group(wind,b.x/M,1.2,b.y/M)
 for(let i=0;i<4;i++){
  const radius=1.899-i*.301
  const tier=group(crown,0,i*.89,0)
  tier.rotation.y=i*1.724
  const col=[0x405c45,0x5b7649,0x749052,0xa1aa5e][i]
  if(!broad)cylinder(tier,col,0,1.04,0,radius*.74,2.147,'leaves',.048,11)
  for(let j=0;j<7;j++){
   const a=j*tau/7+r()*.233,d=radius*(broad?.84:.694)
   if(!broad){
    const branch=cylinder(tier,col,d*Math.cos(a),.481+r()*.271,d*Math.sin(a),radius*.439,1.731,'leaves',.091,7)
    branch.rotation.set(-.58*Math.sin(a),0,.58*Math.cos(a))
    continue
   }
   const twig=part(tier,rock,col,d*Math.cos(a),r()*.431,d*Math.sin(a),radius*(broad?1.248:.758),broad?1.935:1.151,radius*.905,'leaves')
   for(let k=0;k<3;k++)part(tier,rock,k===2?0xa6b25c:col,(d+.417)*Math.cos(a+k*.196),.321+r()*.716,(d+.417)*Math.sin(a+k*.196),.72,.764,.668,'leaves')
   twig.rotation.set(r()*.697,a,r()*.472)
  }
 }
 return crown
}
function loot(parent,b){
 const air=b.type==='airdrop',corpse=b.type==='corpse'
 const o=group(parent,b.x/M,0,b.y/M),safe=b.type==='safe',medical=b.type==='medical',body=corpse||['guard','elite','rival','boss'].includes(b.type)
 const color=corpse?0x56ecff:air||safe||b.type==='boss'?0xffca4d:medical?0xff6850:0x68ffd1
 const marker=group(o),hinge=group(o)
 halo(marker,color,.055,body?.636:1.012)
 const pin=group(marker)
 for(const s of both)box(pin,color,s*.119,0,0,.292,.058,.061,luminous).rotation.z=s*.55
 let led
 if(safe){
  soft(o,iron,0,1,0,1.83,2,1.513)
  box(o,rubber,0,1,.758,1.578,1.731,.033)
  hinge.position.set(-.8,0,.832)
  soft(hinge,ink,.797,1,0,1.601,1.74,.166)
  for(const y of [.476,1.54])cylinder(hinge,silver,0,y,.068,.099,.34)
  rod(hinge,gold,[1.176,1.475,.08],[1.176,1.475,.164],.143)
  rod(hinge,silver,[.656,.885,0],[.656,.885,.25],.138)
  for(let i=0;i<3;i++)rod(hinge,silver,[.656,.885,.205],[.656+.421*Math.sin(i*tau/3),.885+.421*Math.cos(i*tau/3),.205],.053)
  led=box(hinge,gold,.428,1.562,.104,.115,.082,.04,luminous)
 }else if(body){
  if(corpse){
   halo(marker,gold,.063,.824,.061)
   box(o,gold,0,.527,0,.321,.033,.214,luminous)
  }
  soft(o,corpse?0x243849:olive,0,.252,0,1.24,.513,.732,'fabric')
  for(const s of both)soft(o,ink,s*.361,.272,0,.118,.55,.774,'fabric')
  cylinder(marker,color,0,.771,0,.015,.72,luminous)
 }else{
  const w=medical?1.16:b.type==='weapon'?2:1.625
  const coat=air?0x303845:medical?0xefe9d9:b.type==='weapon'?0x323c40:0x707c58
  soft(o,coat,0,.288,0,w,.575,.948)
  box(o,rubber,0,.564,0,w*.92,.041,.86)
  hinge.position.set(0,.568,-.477)
  soft(hinge,medical?0xd73728:coat,0,.097,.477,w,.186,.959)
  for(const s of both){
   for(const x of [.31,.414]){
    box(o,air?gold:ink,w*x*s,.277,0,.066,.534,.969)
    box(hinge,air?gold:iron,w*x*s,.119,.478,.061,.186,.971)
   }
   soft(o,silver,w*.279*s,.469,.501,.136,.188,.069)
   rod(o,iron,[s*.182,.317,.459],[s*.182,.317,.591],.034)
   if(medical)box(hinge,white,0,.204,.473,s<0?.389:.142,.026,s>0?.389:.142)
  }
  rod(o,rubber,[-.184,.317,.591],[.184,.317,.591],.046)
  if(!medical){
   box(hinge,0xc5ae79,0,.199,.49,.581,.021,.287)
   for(let i=0;i<8;i++)box(hinge,ink,-.207+i*.059,.215,.49,.031,.016,i%3?.151:.099)
  }
 }
 let open=0
 return (g,dt)=>{
  marker.visible=!!b.corpseGear||!!b.g.list.length
  if(body)o.rotation.y=b.x*.083
  pin.position.y=(safe?2.426:1.292)+.096*Math.sin(4*g.clock+b.x)
  open+=((b.opened?1:0)-open)*(1-Math.exp(-dt*8))
  if(safe){
   hinge.rotation.y=-open*1.72
   led.tint.setHex(b.opened?0x54ff9b:Math.sin(g.clock*7)>0?0xffbc31:0x9b4a12)
  }else hinge.rotation.x=open*75*pi/180
 }
}

function painted(parent,text,x,y,z,w,d){
 const c=surface(512,128)
 c.fillStyle='#efe5c2';c.font='900 99px Arial';c.textAlign='center'
 c.fillText(text,256,100,490)
 const r=random(400)
 c.globalCompositeOperation='destination-out'
 for(let i=0;i<1600;i++)c.fillRect(r()*512,r()*128,r()*8,1+r()*3)
 const mat=new T.MeshBasicMaterial({map:texture(c),alphaTest:.45})
 const plane=part(parent,new T.PlaneGeometry(),white,x,y,z,w,d,1,mat)
 plane.rotation.x=-pi/2
}
function building(scene,ground,map,site,lamps){
 const {structures:blocks,theme}=map,{x,y,w,h,id}=site
 const night=map.biome==='night',slab=night?'concrete':'slab',wallKind=night?'concrete':'wall'
 const roof=group(),upper=group(),cx=(x+w/2)/M,cz=(y+h/2)/M,W=w/M,D=h/M
 const top=group(roof,cx,3.4,cz),ventZ=-Math.min(4,D/2-1.65)
 box(ground,white,cx,-.052,cz,W,.154,D,finish(slab,W/5,D/5))
 box(top,map.biome==='arctic'?0xc6dbea:night?0x394d67:0x747e80,0,.094,0,W+.647,.198,D+.647,finish('rib',5,2))
 for(const s of both){
  box(top,white,0,.296,s*D/2,W+.704,.477,.432,'slab')
  box(top,white,s*W/2,.296,0,.431,.477,D,'slab')
  box(top,iron,s*W*.27,.615,ventZ,3.6,.841,2.44)
  for(const j of both){
   cylinder(top,ink,s*W*.27+j*.84,1.059,ventZ,.76,.076)
   cylinder(top,silver,s*W*.27+j*.84,1.098,ventZ,.205,.091)
   for(let i=0;i<6;i++)box(top,iron,s*W*.27+j*.84,1.11,ventZ,1.385,.034,.058).rotation.y=i*pi/6
  }
 }
 painted(top,site.stencil,0,.204,Math.min(3.31,D/2-2),Math.min(11.68,W-1),2.61)
 if(site.landmark==='watchtower'){
  const tower=group(top)
  for(const s of both)for(const k of both){
   box(tower,iron,1.27*s,1.55,1.27*k,.2,2.9,.2)
   rod(tower,silver,[1.27*s,.35,1.27*k],[-1.27*s,2.85,1.27*k],.061)
  }
  box(tower,iron,0,3,0,3.9,.32,3.9)
  box(tower,0x214558,0,3.8,0,2.92,1.34,2.92,glass())
  box(tower,theme.lamp,0,4.4,0,3,.1,3,luminous)
  box(tower,0x828984,0,4.62,0,3.7,.31,3.7,'rib')
  rod(tower,iron,[1,4.7,1],[1,6.5,1],.057)
  oval(tower,0xff4726,1,6.5,1,.2,.25,.2,luminous)
 }else if(site.landmark==='radome'){
  cylinder(top,iron,0,.58,0,2.68,.76)
  cylinder(top,theme.lamp,0,.94,0,2.55,.12,luminous)
  part(top,geometry('radome',()=>new T.IcosahedronGeometry(1,1)),0xd7e7e9,0,1.6,0,2.54,2.66,2.54,'slab')
 }else if(site.landmark==='glass'){
  box(top,0x24798e,0,.36,0,8,.27,10,glass())
  for(let i=-4;i<=4;i+=2)box(top,theme.lamp,i,.51,0,.065,.06,10,luminous)
  for(let i=-5;i<=5;i+=2)box(top,iron,0,.53,i,8,.12,.1)
 }
 if(id==='hq'||site.landmark==='dish'){
  cylinder(top,iron,0,1.21,-3,.17,2)
  const dish=group(top,0,2.239,-3);dish.rotation.x=-.74
  if(id!=='hq'){
   dish.scale.setScalar(2.16)
   for(let i=0;i<12;i++){
    const rib=group(dish);rib.rotation.y=i*pi/6
    rod(rib,iron,[.3,-.32,0],[1.7,.32,0],.028)
   }
   cylinder(dish,0xff4330,0,1.734,0,.08,.09,luminous)
  }
  cylinder(dish,0xd7d7cc,0,0,0,.52,.611,'steel',3.212,28)
  for(const s of both)rod(dish,silver,[s*1.55,.31,0],[0,1.59,0],.048)
  cylinder(dish,ink,0,1.526,0,.173,.346)
 }
 for(const b of blocks){
  if(b.s!=='wall'||!cutaway(site,b))continue
  const X=b.x/M,Z=b.y/M,a=b.w/M,d=b.h/M
  box(ground,0x797976,X,.239,Z,a,.49,d,'slab')
  box(ground,white,X,.844,Z,a,.714,d,wallKind)
  box(upper,white,X,2.301,Z,a,2.205,d,wallKind)
  if(b.w===64&&(b.y===y+h||b.y===y)){
   const wall=group(upper,X,0,Z),sign=b.y===y+h?1:-1
   wall.rotation.y=sign<0?pi:0
   if((b.x-x)%192===32){
    box(wall,iron,0,2.145,.354,1.632,1.044,.123)
    box(wall,0x254354,0,2.153,.421,1.424,.812,.024,glass())
    box(wall,ink,0,2.119,.454,.064,.931,.053)
    box(wall,white,0,1.553,.466,1.791,.114,.338,'slab')
   }else if(b.x===x+w-96){
    soft(wall,0xa9aca9,0,2.276,.564,1.576,.84,.497)
    rod(wall,ink,[-.32,2.286,.81],[-.32,2.286,.854],.343)
    for(let i=0;i<7;i++)box(wall,silver,-.32,2.033+i*.084,.87,.687,.027,.041)
    rod(wall,iron,[.582,2.16,.548],[.582,3.42,.548],.054)
    rod(wall,iron,[.582,3.42,.548],[2.44,3.42,.548],.054)
   }
  }
 }
 for(const [X,Z,rotation] of site.doors){
  const door=group(upper,X/M,0,Z/M),threshold=group(ground,X/M,0,Z/M)
  door.rotation.y=threshold.rotation.y=rotation
  box(threshold,white,0,.025,0,4,.033,1.15,'hazard')
  for(const s of both){
   box(threshold,ink,s*2.048,.592,0,.162,1.188,.923)
   box(door,iron,s*2.048,2.241,0,.162,2.125,.923)
   box(door,gold,s*2.048,2.889,.506,.21,.356,.167,luminous)
  }
  if(night||map.biome==='arctic')box(threshold,theme.lamp,0,.05,.57,3.77,.022,.062,luminous)
  box(door,iron,0,3.175,0,4.207,.415,.934)
  box(door,theme.lamp,0,3.107,.493,1.301,.136,.116,luminous)
  lamps.push(new T.Vector3(X/M+Math.sin(rotation)*.928,2.518,Z/M+Math.cos(rotation)*.928))
 }
 const roofBatch=new Batch(scene,roof,false,true),walls=new Batch(scene,upper,false,true)
 roofBatch.root.name='roof:'+site[0]
 walls.root.name='upper:'+site[0]
 let opacity=1
 return (g,aim,dt)=>{
  const target=cutaway(site,g.p,aim)?0:1
  opacity+=(target-opacity)*(1-Math.exp(-dt*13))
  if(Math.abs(target-opacity)<.005)opacity=target
  roofBatch.root.position.y=(1-opacity)*.75
  roofBatch.fade(opacity);walls.fade(opacity)
 }
}
function extraction(fixed,movers,{exits,lever,biome,code}){
 const [a,b,c]=exits.map(p=>group(fixed,p.x/M,0,p.y/M))
 const spinner=group(movers,exits[0].x/M,0,exits[0].y/M)
 cylinder(a,white,0,-.09,0,3.49,.266,'slab',1,48)
 halo(a,white,.059,3.196,.026)
 painted(a,biome==='port'?code:'H',0,.069,0,3.126,2.745)
 cylinder(a,ink,2.38,.234,0,.127,.398)
 cylinder(a,0x61ff9a,2.38,.458,0,.136,.069,luminous)
 for(let i=0;i<8;i++){
  const v=group(spinner)
  v.rotation.y=i*pi/4
  for(const s of both)box(v,0x46ffba,s*.157,.1,2.728,.396,.046,.081,luminous).rotation.y=-s*.599
 }
 const frame=group(movers,b.position.x,0,b.position.z)
 for(const s of both){
  box(b,iron,s*2.996,1.527,1.718,.56,3.05,.582)
  box(b,white,s*2.996,1.255,1.718,.591,1.223,.607,'hazard')
 }
 box(b,ink,0,3.029,1.718,6.577,.406,.664)
 const arm=group(frame,-2.72,1.138,1.718)
 box(arm,white,2.722,0,0,5.44,.38,.194,'hazard')
 const signal=cylinder(frame,0xff3c21,2.992,3.392,1.716,.213,.349,luminous)
 const panel=group(fixed,lever.x/M,0,lever.y/M)
 box(panel,iron,0,.614,0,.259,1.218,.302)
 soft(panel,ink,0,1.356,0,1.204,.914,.617)
 box(panel,gold,0,1.363,.316,.766,.662,.061,'hazard')
 const handle=group(movers,lever.x/M,1.36,lever.y/M+.39)
 rod(handle,iron,[0,0,0],[0,.39,.35],.061)
 rod(handle,0xba372b,[-.34,.39,.35],[.34,.39,.35],.104)
 cylinder(c,iron,0,.006,0,2.36,.044)
 cylinder(c,rubber,0,.035,0,2.046,.026)
 for(let i=-8;i<=8;i++)box(c,iron,0,.057,i*.231,2*Math.sqrt(4.17-(i*.231)**2),.047,.112)
 for(const x of [-1.12,1.12]){
  rod(c,iron,[x,.674,-3.916],[x,.674,-1.986],.891)
  rod(c,silver,[x,.674,-2.223],[x,.674,-1.89],.947)
  rod(c,rubber,[x,.674,-1.903],[x,.674,-1.865],.801)
 }
 for(const zone of [b,c])halo(zone,zone===b?gold:0x64ffbe,.083,3)
 return (g,dt)=>{
  spinner.rotation.y=g.clock*.639;spinner.position.y=.089+.046*Math.sin(g.clock*4)
  signal.tint.setHex(g.ex.gate?0x55ff99:0xff3821)
  arm.rotation.z+=((g.ex.gate?1.42:0)-arm.rotation.z)*(1-Math.exp(-dt*4))
  handle.rotation.x+=((g.ex.leverPulled?1.53:0)-handle.rotation.x)*(1-Math.exp(-dt*9))
 }
}
// Quays and bridge decks use the same top-left rectangles as navigation.
// Keep water below the coping and ties, but above the ground wear overlay.
function infrastructure(fixed,moving,map,r){
 const ice=map.biome==='arctic',ripples=[]
 for(const [X,Y,len,vertical] of map.rails??[]){
  const track=group(fixed,X/M,0,Y/M),length=len/M
  if(vertical)track.rotation.y=-pi/2
  box(track,0x605853,length/2,.012,0,length,.066,3.42,'slab')
  for(let x=.31;x<length;x+=.63){
   box(track,0x765340,x,.074,0,.23,.08,2.7,'wood')
   for(const s of both){
    box(track,ink,x,.12,s*.78,.26,.05,.34)
    part(track,rock,x%1>.5?0x877d68:iron,x,.05,s*(1.34+r()*.29),.34,.18,.25,'slab')
   }
  }
  for(const s of both){
   box(track,iron,length/2,.147,s*.78,length,.091,.094)
   box(track,silver,length/2,.193,s*.78,length,.034,.134)
  }
 }
 for(const [X,Y,W,H] of map.water??[]){
  const w=W/M,d=H/M,x=X/M+w/2,z=Y/M+d/2
  box(fixed,ice?0x226785:0x095366,x,.025,z,w,.052,d,glass())
  for(let i=0;i<w*d*.46;i++){
   const u=x+(r()-.5)*(w-2),v=z+(r()-.5)*(d-.42)
   const glint=box(moving,i%5?ice?0x549dba:0x227888:0x99e3ea,u,.057,v,1,.008,.032,luminous)
   glint.rotation.y=(r()-.5)*.18
   ripples.push({glint,u,v,phase:r()*tau})
  }
  for(let i=0;i<4;i++){
   const edge=group(fixed,x,0,z),len=i%2?d:w,side=(i%2?w:d)/2-.16
   edge.rotation.y=i*pi/2
   box(edge,ice?0xb0daeb:0xa09c8c,0,.055,side,len,.145,.34,'slab')
   for(let u=-len/2+.6;u<len/2;u+=1.2){
    box(edge,ink,u,.131,side,1.14,.016,.22)
    for(const offset of [-.32,.16])box(edge,gold,u+offset,.141,side,.24,.018,.23).rotation.y=-.35
   }
  }
 }
 for(const [x,y,w,h] of map.bridges??[]){
  const deck=group(fixed,(x+w/2)/M,0,(y+h/2)/M),len=Math.max(w,h)/M,width=Math.min(w,h)/M
  if(h>w)deck.rotation.y=pi/2
  box(deck,0x889ca5,0,.094,0,len+.46,.138,width,'rib')
  for(let u=-len/2;u<=len/2;u+=1)box(deck,iron,u,.17,0,.072,.02,width)
  for(const s of both){
   box(deck,ink,0,.19,s*(width/2-.105),len+.2,.18,.21)
   box(deck,white,0,.29,s*(width/2-.105),len+.2,.03,.21,finish('hazard',len/2,1))
   for(let u=-len/2;u<=len/2;u+=2)box(deck,ice?0x90fbff:gold,u,.315,s*(width/2-.11),.24,.04,.11,luminous)
  }
 }
 return time=>{
  for(const {glint,u,v,phase} of ripples){
   const t=time*1.4+phase
   glint.position.x=u+.11*Math.sin(t)
   glint.position.z=v+.12*Math.cos(t)
   glint.scale.x=.12+.98*(.5+.5*Math.sin(t*1.7))
  }
 }
}

function fortification(o,b,ice,r){
 const length=Math.max(b.w,b.h)/M,width=Math.min(b.w,b.h)/M
 if(b.h>b.w)o.rotation.y=pi/2
 if(b.s==='trenchSandbag'){
  box(o,iron,0,.43,0,length,.86,.56,'wood')
  for(let row=0;row<4;row++){
   const count=Math.ceil(length/1.1)+row%2,span=length/count
   for(let i=0;i<count;i++){
    const x=(i+.5-count/2)*span
    soft(o,row===3?0xe4f6ff:i%2?0x838f95:0xa4a89f,x,.17+row*.31,0,span,.36,width*.93,row===3?'snow':'fabric').rotation.y=(r()-.5)*.14
   }
  }
  for(let x=.4;x<length;x+=2.5)box(o,0x634534,x-length/2,.6,width*.49,.16,1.2,.13,'wood')
  return
 }
 const layers=ice?[0x477792,0x8abed3,0xdaedfa]:[0x803e2a,0xad6240,0xe4a164]
 const count=Math.ceil(length/2.8),span=length/count
 if(!rock.boundingBox)rock.computeBoundingBox()
 for(let i=0;i<count;i++){
  const x=(i+.5-count/2)*span,height=i===0?3.6:2.8+r()*.8
  for(let j=0;j<3;j++){
   const stone=part(o,rock,layers[j],x,height*(.16+j*.292),(r()-.5)*width*.09,
    span*(1.6-j*.16),height*.256/rock.boundingBox.max.y,width*(1.17-j*.13),'slab')
   stone.rotation.y=(r()-.5)*.39
  }
 }
}

export function battlefield(scene,g){
 const fixed=group(),moving=group(),lamps=[],r=random(177),crowns=[]
 const map=g.map,{theme,id,biome}=map,snow=biome==='arctic',night=biome==='night'
 const roofs=map.buildings.map(site=>building(scene,fixed,map,site,lamps))
 // The terrain extends beyond the fence, and has large scale chroma variation independent of the tile UVs.
 const wear=new T.Mesh(new T.PlaneGeometry(80,60),new T.MeshBasicMaterial({
  map:fieldWear(g.map),transparent:true,depthWrite:false,toneMapped:false
 }))
 wear.position.set(40,.031,30);wear.rotation.x=-pi/2;wear.renderOrder=-1
 wear.name='surfaceWear';scene.add(wear)
 const land=new T.PlaneGeometry(140,110,70,55),colors=[]
 for(let i=0;i<land.attributes.position.count;i++){
  const x=land.attributes.position.getX(i),z=land.attributes.position.getY(i)
  const k=.76+.13*Math.sin(x*.46+z*.61)+r()*.16
  colors.push(k,.755+r()*.194,.68+r()*.24)
 }
 land.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const turf=finish(theme.field,16,13).clone()
 turf.color.setHex(theme.tint)
 if(night){turf.roughness=.65;turf.metalness=.21}
 turf.vertexColors=true
 const field=new T.Mesh(land,turf);field.name='field'
 field.rotation.x=-pi/2;field.position.set(40,-.044,30);field.receiveShadow=true;scene.add(field)
 for(const [i,[x,y,w,h]] of map.roads.entries()){
  const length=Math.max(w,h)/M,width=Math.min(w,h)/M
  const color={temperate:white,port:0xc1d8df,desert:0xffdfaf,arctic:0xc3dcef,night:0xb4d4f9}[biome]
  const road=box(fixed,color,(x+w/2)/M,-.071+i*.006,(y+h/2)/M,length,.096,width,finish('road',length/6,1))
  if(h>w)road.rotation.y=pi/2
 }
 for(const site of map.sites){
  if(site.roof)continue
  const {x,y,w,h}=site,lz=site===map.sites[0]
  box(fixed,night?0x647c97:lz?0xd8d3bf:white,(x+w/2)/M,-.052,(y+h/2)/M,w/M,.112,h/M,finish(night?'concrete':'slab',3,4))
  if(lz||id!=='dam')painted(fixed,site.stencil,(x+w/2)/M,.014,(y+70)/M,5.51,1.427)
 }
 for(const [i,b] of map.structures.entries()){
  if(b.s==='wall')continue
  if(b.s==='rockRidge'||b.s==='trenchSandbag')fortification(group(fixed,b.x/M,0,b.y/M),b,snow,r)
  else if(id==='canyon'&&b.s==='tank_sand')tank(group(fixed,b.x/M,0,b.y/M),i%2?0x734a36:0x51423b,true)
  else if(b.s==='pineSnow')crowns.push(pineSnow(fixed,moving,b,r))
  else if(b.s.startsWith('tree'))crowns.push(tree(fixed,moving,b,i,r))
  else cover(group(fixed,b.x/M,0,b.y/M),b,i,lamps)
 }
 for(const [s,x,y,size] of g.map.decor){
  const o=group(fixed,x/M,0,y/M)
  if(s==='chair'){
   soft(o,ink,0,.524,0,.71,.169,.739)
   soft(o,iron,0,.899,.327,.719,.814,.122)
   cylinder(o,iron,0,.252,0,.098,.504)
  }else for(let j=0;j<6;j++){
   const a=j*2.4
   part(o,rock,j%2?0x899551:olive,.312*Math.cos(a),.197,.312*Math.sin(a),.54,size/102,.524,'leaves').rotation.y=a
  }
 }
 const waves=infrastructure(fixed,moving,map,r)
 if(id==='polar')for(const x of [46,56,67]){
  const mast=group(fixed,x,0,-2)
  cylinder(mast,iron,0,5,0,.2,10,'steel',.55)
  for(let y=6;y<10;y++)box(mast,silver,0,y,0,2.1,.14,.18)
  cylinder(mast,0xff4e23,0,10,0,.14,.22,luminous)
 }
 // Off-map silhouettes and pooled security lights follow the playable boundary.
 if(biome==='port'){
  const water=glass().clone()
  water.color.setHex(0x1f6078);water.roughness=.29
  for(const [x,z,w,d] of [[40,-10,128,20],[90,30,20,60]]){
   box(fixed,white,x,-.028,z,w,.035,d,water)
   for(let i=0;i<280;i++)box(fixed,i%4?0x316979:0x8fb8c6,x+(r()-.5)*w,0,z+(r()-.5)*d,.25+r()*2,.012,.028)
  }
  // Moored barge and the rail-mounted crane sit outside the seawall.
  const barge=group(fixed,map.exits[0].x/M,0,-2.81)
  soft(barge,ink,0,.21,0,12,.81,4.68)
  box(barge,0x889899,0,.635,0,11.82,.135,4.45,'rib')
  shipping(group(barge,-2,.706,0),'containerRed',6.67,2.61)
  box(barge,white,3.96,1.71,0,2.79,2.04,3.04)
  box(barge,0x264656,3.96,2.17,0,2.86,.62,3.08,glass())
  const crane=group(fixed,83.2,0,41)
  for(const k of both){
   const foot=group(crane,0,0,k*3.18)
   box(foot,iron,0,.42,0,4.8,.87,1.55)
   for(const s of both)rod(foot,0xe38726,[s*1.88,.69,0],[s*.73,7.91,0],.34)
   box(foot,0xdf8023,1.2,8,0,10.7,.76,.66)
   box(foot,amber,-4.18,8,0,.19,.26,.56,luminous)
  }
  for(let i=0;i<6;i++)box(crane,gold,-3.48+i*1.88,7.94,0,.293,.316,6.34)
  for(let i=0;i<10;i++)shipping(group(fixed,4+8*i,0,62),'containerBlue',6.8,2.55)
  for(let i=0;i<6;i++){
   const p=group(fixed,81,0,5+i*10)
   cylinder(p,iron,0,.42,0,.42,1.24)
   cylinder(p,amber,0,.89,0,.43,.111,luminous)
  }
 }else if(biome==='desert'||snow){
  for(const s of both)for(let i=0;i<32;i++){
   const x=i<18?i*4.65:s<0?-3:83,z=i<18?s<0?-3:63:(i-18)*4.6
   const ridge=group(fixed,x,0,z)
   part(ridge,rock,snow?0xd9efff:0xc08a53,0,0,0,5+r()*5,3+r()*9,5+r()*3,'slab').rotation.y=i*.561
   if(i%5===0)industrial(group(ridge,0,0,s*3),{s:'blastWall',w:192,h:42},i)
  }
 }else if(night){
  for(const s of both)for(let i=0;i<18;i++){
   const x=i<10?4+i*8:s<0?.84:79.16,z=i<10?s<0?.84:59.16:4+(i-10)*7.5
   const light=i%3?theme.lamp:amber
   const pole=group(fixed,x,0,z)
   cylinder(pole,iron,0,2,0,.114,4)
   box(pole,ink,0,4.12,0,1.42,.38,.68)
   box(pole,light,0,3.977,0,1.269,.184,.702,luminous)
   lamps.push(Object.assign(new T.Vector3(x,3.66,z),{light}))
  }
  for(const site of map.sites.filter(s=>!s.roof))for(const s of both){
   const x=(site.x+site.w/2+s*(site.w/2-19))/M,z=(site.y+site.h/2)/M
   box(fixed,theme.lamp,x,.036,z,.059,.027,site.h/M-.86,luminous)
   for(const k of both){
    const p=group(fixed,x,.039,z+k*(site.h/2-25)/M)
    cylinder(p,iron,0,.711,0,.108,1.422)
    cylinder(p,amber,0,1.342,0,.121,.189,luminous)
    lamps.push(Object.assign(p.position.clone().setY(2.51),{light:k<0?theme.lamp:amber}))
   }
  }
 }else for(const s of both)for(let i=0;i<10;i++){
  const o=group(fixed,4+8*i,0,s<0?-2.022:62.022)
  box(o,[0x994833,0x485f64,olive][i%3],0,1.375,0,6.39,2.75,2.542,'rib')
  for(const t of both){
   box(o,iron,t*3.112,1.375,0,.173,2.789,2.617)
   box(o,iron,0,1.38+t*1.291,0,6.382,.173,2.616)
  }
 }
 const barrels=g.map.barrels.map(b=>{
  const o=group(moving,b.x/M,0,b.y/M);drum(o);return ()=>o.visible=!b.dead
 })
 const crates=g.map.boxes.map(b=>loot(moving,b))
 const gates=extraction(fixed,moving,g.map)
 const player=soldier(moving,g.p,g),enemies=g.enemies.map(u=>soldier(moving,u,g))
 new Batch(scene,fixed).root.name='static'
 const lights=Array.from({length:Math.min(lamps.length,night?5:3)},()=>new T.PointLight(theme.lamp,night?19:snow?25:biome==='port'?14:5.6,night||snow?9:id==='dam'?5:6))
 scene.add(...lights)
 const fill=night?new T.PointLight(0x9adfff,28,13):null
 if(fill)scene.add(fill)
 const motes=(biome==='desert'||snow)?Array.from({length:snow?188:96},()=>{
  const mote=part(moving,rock,snow?0xe9faff:0xffde9f,0,0,0,.027,.018,.019,luminous)
  if(snow)mote.scale.setScalar(.025+r()*.036)
  return {mote,x:r()*28,y:r()*4,z:r()*22}
 }):[]

 const dynamic=new Batch(scene,moving,true)
 return (dt,aim,deathTime=0)=>{
  for(const roof of roofs)roof(g,aim,dt)
  const pos=to3(g.p)
  lamps.sort((a,b)=>a.distanceToSquared(pos)-b.distanceToSquared(pos))
  lights.forEach((l,i)=>{
   l.position.copy(lamps[i])
   l.color.setHex(i===0&&id!=='dam'?theme.lamp:lamps[i].light??theme.lamp)
  })
  if(fill)fill.position.copy(pos).add(new T.Vector3(0,4,-1))
  for(const {mote,x,y,z} of motes){
   if(snow)mote.position.set(pos.x+(x+g.clock*.74)%28-14,8.12-(y*2+g.clock*(.7+z*.016))%8,pos.z+z-11+.3*Math.sin(g.clock+x))
   else mote.position.set(pos.x+(x+g.clock*1.32)%28-14,.22+y+.18*Math.cos(x+g.clock),pos.z+z-11)
  }
  for(const [i,o] of crowns.entries())o.rotation.z=.021*Math.sin(g.clock*1.564+i)
  waves(g.clock)
  gates(g,dt)
  for(const update of barrels)update()
  for(const update of crates)update(g,dt)
  for(const update of enemies)update(dt)
  const emitter=player(dt,deathTime)
  dynamic.sync()
  return emitter?.getWorldPosition(new T.Vector3())
 }
}
export function droppedBag(scene,b){
 const src=group(),animate=loot(src,b),batch=new Batch(scene,src,true)
 return (g,dt)=>{animate(g,dt);batch.sync()}
}
