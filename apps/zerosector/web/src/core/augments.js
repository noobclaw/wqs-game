export const augments={
 lightning:{icon:'⚡',zh:'连锁电弧',en:'Chain Lightning',effect:['命中电击并眩晕两人','Arc to stun two targets']},
 explosive:{icon:'🔥',zh:'爆裂弹头',en:'Explosive Rounds',effect:['命中溅射 +30%','+30% splash on impact']},
 bladewave:{icon:'🗡️',zh:'剑气斩波',en:'Blade Wave',effect:['X 发射穿透剑气','X fires a piercing wave']},
 missile:{icon:'🚀',zh:'追踪微导',en:'Homing Missiles',effect:['连续射击发射追踪弹','Gunfire launches missiles']},
 berserk:{icon:'🩸',zh:'狂战嗜血',en:'Berserk Leech',effect:['击杀回复并短暂无限弹药','Kills heal + free shots']},
 cluster:{icon:'💣',zh:'集束分裂雷',en:'Cluster Frag',effect:['G 分裂三枚子雷','G splits into three blasts']},
 ricochet:{icon:'🎯',zh:'弹射跳弹',en:'Smart Ricochet',effect:['命中自动弹向附近敌人','Bounce to nearby targets']},
 goldrush:{icon:'💰',zh:'贪婪金雨',en:'Golden Rush',effect:['击杀赏金 +65%','+65% kill bounty']}
}
export const augmentOrder=Object.keys(augments)
export function rollDraft(active={},rng=Math.random){
 const pool=augmentOrder.filter(id=>!(active[id]>=3)),cards=[]
 // At 22–23 levels there are fewer than three distinct legal options.
 while(cards.length<3&&pool.length){
  const i=Math.min(pool.length-1,Math.floor(rng()*pool.length))
  cards.push(pool.splice(i,1)[0])
 }
 if(cards.length)while(cards.length<3)cards.push(cards[0])
 return cards
}
