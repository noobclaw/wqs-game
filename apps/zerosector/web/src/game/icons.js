import {opById} from "../core/operators.js"
import {assetURL} from './assets.js'
import {effectiveGun,grades} from '../core/combat.js'
const image=(key,cls)=>`<img draggable="false" alt="" class="${cls}" src="${assetURL(key)}">`
export function icon(id){
 if(id==='mark')return image('item_crest','emblem')
 if(id.startsWith('chip_')||id.startsWith('melee_'))return image(id,'art')
 if(opById.has(id))return image('portrait_'+id,'portrait')
 return image((['armor','helmet','rig','pack','safe','med','smoke'].includes(id)?'gear_':'item_')+id,'art')
}
export function symbol(id){
 return `<span class="symbol" aria-hidden="true">${({aim:'⌖',bag:'▤',home:'⌂',ops:'✦',gear:'⚙︎',lock:'◆',sound:'◖))',mute:'◖×'})[id]}</span>`
}
export const weapon=id=>image('gun_'+id,'firearm')
export function specs(id,tr,mods){
 const g=effectiveGun(id,mods),level=Math.max(0,...Object.values(mods??{}))
 const badge=level?`<b class="grade">${grades[mods.ammo??0]} · Mk.${['I','II','III','IV'][level]}</b>`:''
 const stats=[[tr('伤害','DMG'),Math.round(g.damage),325,g.pellets?'×8':''],[tr('穿甲','PEN'),Math.round((g.penetration||0)*100),100,'%'],['RPM',Math.round(60/g.rate),1150],[tr('弹匣','MAG'),g.mag,180],[tr('射程','RNG'),+(g.range/32).toFixed(1),1296/32,'m']]
 return `<div class="specs"><strong>${g.name}</strong><small>${g.caliber} ${badge}</small>${stats.map(([k,v,n,unit=''])=>`<div>${k}<em style="--amount:${v/n*100}%"></em>${v}${unit}</div>`).join('')}</div>`
}
