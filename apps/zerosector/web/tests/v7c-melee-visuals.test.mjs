import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../vendor/three.module.min.js'
import {fresh} from '../src/core/save.js'
import {translate} from '../src/core/i18n.js'
import {melees,meleeOrder} from '../src/core/progression.js'
import {Raid} from '../src/game/engine.js'
import * as models from '../src/game/models3d.js'
import {CombatFX} from '../src/game/vfx3d.js'
import {Renderer} from '../src/game/renderer.js'
import {images} from '../src/game/assets.js'
import {Base} from '../src/game/ui.js'

const sound=new Proxy({},{get:()=>()=>{}})
const range=()=>new Raid(fresh(),sound,{range:true})
const tr=translate('zh-Hans')
function surface(){
 const gradient=()=>({addColorStop(){}})
 const pixels=(w,h)=>({data:new Uint8ClampedArray(w*h*4)})
 const canvas={getContext:()=>ctx}
 const ctx=new Proxy({canvas,createImageData:pixels,getImageData:(x,y,w,h)=>pixels(w,h),
  createLinearGradient:gradient,createRadialGradient:gradient,createConicGradient:gradient,
  measureText:v=>({width:String(v).length*8})},{get:(o,k)=>o[k]??(()=>{})})
 return canvas
}
test.before(()=>{globalThis.document={createElement:surface}})
test.after(()=>{delete globalThis.document})

test('four distinct finite blade silhouettes and detailed hilts',()=>{
 const shapes=new Set()
 for(const id of meleeOrder){
  const root=new T.Group()
  models.meleeBlade(root,id)
  root.updateMatrixWorld(true)
  const meshes=[]
  root.traverseVisible(o=>{
   if(!o.isMesh)return
   assert.ok(o.matrixWorld.elements.every(Number.isFinite))
   for(const attr of Object.values(o.geometry.attributes))assert.ok(attr.array.every(Number.isFinite))
   assert.ok(o.tint.toArray().every(Number.isFinite))
   meshes.push(o)
  })
  assert.ok(meshes.length>=5,id)
  const bounds=new T.Box3().setFromObject(root,true)
  assert.ok(bounds.max.x-bounds.min.x>=.84,id)
  shapes.add(JSON.stringify(meshes.map(o=>[o.matrixWorld.elements,o.geometry.attributes.position.count])))
 }
 assert.equal(shapes.size,4)
})

function rig(g){
 const root=new T.Group(),animate=models.soldier(root,g.p,g)
 animate(0)
 const get=name=>root.getObjectByName(name)
 return {animate,hand:get('bladeHand'),sheath:get('bladeSheath'),pivot:get('bladeMount'),gun:get('weaponMount')}
}
function checkPose(r,drawn,id){
 assert.equal(r.sheath.visible,!drawn)
 assert.equal(r.hand.visible,drawn)
 assert.equal(r.gun.visible,!drawn)
 for(const mount of [r.hand,r.sheath]){
  assert.deepEqual(mount.children.map(o=>o.name),meleeOrder)
  assert.deepEqual(mount.children.filter(o=>o.visible).map(o=>o.name),[id])
 }
}
test('KeyX advances the physical sweep, ignores cooldown input and returns to the pack',()=>{
 const g=range(),r=rig(g)
 checkPose(r,false,'knife')
 g.key('KeyX');r.animate(0)
 assert.equal(g.meleeSwing,.28)
 assert.equal(g.meleeSwingMax,.28)
 assert.equal(g.fx.find(f=>f.type==='slash').max,.30)
 checkPose(r,true,'knife')
 const start=r.pivot.rotation.y
 assert.ok(start>1)
 g.tick(.14);g.key('KeyX');r.animate(.14)
 assert.ok(Math.abs(r.pivot.rotation.y+.75*start)<1e-6)
 g.tick(.13);r.animate(.13)
 assert.ok(r.pivot.rotation.y<-.99*start)
 g.tick(.01);r.animate(.01)
 assert.equal(g.meleeSwing,0)
 checkPose(r,false,'knife')
})
test('KeyC keeps the gun lowered through a slash and range switches reuse both sets of meshes',()=>{
 const g=range(),r=rig(g)
 const children=[...r.hand.children,...r.sheath.children]
 g.switchRangeMelee('plasma');r.animate(.01)
 checkPose(r,false,'plasma')
 g.key('KeyC');r.animate(.01)
 assert.ok(r.gun.rotation.z<-.6)
 checkPose(r,true,'plasma')
 for(const id of meleeOrder){
  g.switchRangeMelee(id);r.animate(.01)
  checkPose(r,true,id)
 }
 g.key('KeyX');g.tick(.2);g.tick(.1);r.animate(.01)
 checkPose(r,true,'plasma')
 assert.ok(r.gun.rotation.z<-.6)
 g.key('KeyC');r.animate(.01)
 checkPose(r,false,'plasma')
 ;[...r.hand.children,...r.sheath.children].forEach((o,i)=>assert.equal(o,children[i]))
})
test('VIPER cloak fades both mounts and restores them on attack',()=>{
 const g=range()
 g.switchRangeOp(2)
 const r=rig(g)
 g.key('KeyV');r.animate(.01)
 for(const mount of [r.hand,r.sheath])mount.traverse(o=>{
  if(o.isMesh)assert.ok(o.material.transparent&&o.material.opacity<.5)
 })
 g.key('KeyX');r.animate(.01)
 for(const mount of [r.hand,r.sheath])mount.traverse(o=>{
  if(o.isMesh)assert.equal(o.material.opacity,1)
 })
})
test('slash sparks emit once and only energy blades flash the light pool',()=>{
 for(const id of meleeOrder){
  const g=range(),fx=new CombatFX(new T.Scene()),camera=new T.PerspectiveCamera()
  g.switchRangeMelee(id);g.key('KeyX')
  fx.draw(g,camera,.01)
  const sparks=fx.particles.filter(p=>p.type==='spark').length
  assert.ok(sparks>0)
  assert.equal(fx.lights.some(l=>l.intensity>0),['katana','plasma'].includes(id))
  g.tick(.02);fx.draw(g,camera,.02)
  assert.equal(fx.particles.filter(p=>p.type==='spark').length,sparks)
 }
})
test('raid and range cards draw the equipped 32px sprite and leave six dock keys intact',t=>{
 for(const id of meleeOrder){
  const key='melee_'+id
  images[key]={id}
  t.after(()=>delete images[key])
  for(const [w,h,isRange] of [[1024,600,false],[1280,720,true]]){
   const g=new Raid({...fresh(),melee:id,ownedMelees:[...meleeOrder]},sound,{range:isRange})
   const view=Object.assign(Object.create(Renderer.prototype),{w,h,c:surface().getContext()})
   const labels=[],draws=[],stack=[]
   let pos=[0,0]
   Object.assign(view.c,{
    save(){stack.push(pos)},restore(){pos=stack.pop()},translate(x,y){pos=[pos[0]+x,pos[1]+y]},
    drawImage(img,...args){if(img===images[key])draws.push([...pos,...args])},
    fillText(text,x,y){if(y===h-59)labels.push(text)}
   })
   view.hud(g,{x:w/2,y:h/2},tr)
   assert.deepEqual(draws,[[w-226,h-140,-16,-16,32,32]])
   assert.deepEqual(labels,['Q','V','E','3','SHIFT','SPACE'])
  }
 }
})
test('deploy links the starter knife to rigs, then cycles only owned blades for free',()=>{
 const s=fresh(),base=new Base(s)
 base.render=()=>{}
 base.act('cycleMelee')
 assert.deepEqual([base.tab,base.marketTab],['store','rigs'])
 s.credits=melees.katana.price
 base.act('melee:katana');base.act('deploy')
 for(const id of ['katana','knife','katana']){
  const html=base.deploy(tr),blade=melees[id]
  assert.equal(s.melee,id)
  assert.equal(s.credits,0)
  assert.equal(html.match(/class="art"/g).length,8)
  assert.equal(html.match(/class="firearm"/g).length,2)
  const card=html.slice(html.indexOf('class="weapons"'),html.indexOf('class="gear"'))
  assert.match(card,/data-act="cycleMelee"/)
  assert.match(card,/class="blade-icon"/)
  assert.ok(card.includes('pbr/melee_'+id+'.png')&&card.includes(blade.name[0]))
  assert.ok(card.includes('DMG '+blade.damage+' · PEN '+Math.round(blade.pen*100)+'%'))
  base.act('cycleMelee')
 }
})
test('rigs stock opens with every blade before any rig or chip',()=>{
 const base=new Base(fresh())
 base.render=()=>{}
 base.act('mtab:rigs')
 const stock=base.store(tr).split('class="stock">')[1]
 const first=Math.min(stock.indexOf('gear_rig'),stock.indexOf('chip_'))
 for(const id of meleeOrder){
  const pos=stock.indexOf('pbr/melee_'+id+'.png')
  assert.ok(pos>=0&&pos<first,id)
 }
})
