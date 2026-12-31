export const modes={
 extract:{zh:'标准撤离',en:'Extraction',icon:'',hint:['搜集物资，前往撤离点','Loot and reach an exit']},
 blitz:{zh:'无尽波次',en:'Blitz Waves',icon:'⚡ ',hint:['每三波迎战首领，返回空降区撤离锁利','Boss every third wave. Cash out at insertion.']},
 bossrush:{zh:'Boss车轮战',en:'Boss Rush',icon:'🎯 ',hint:['击破三位首领，保底深红遗物','Defeat three bosses for a crimson relic']},
 knife:{zh:'零号跑刀',en:'Zero-to-Hero',icon:'🗡️ ',hint:['装备保护 · X 近战 · 搜武器箱 · 赏金 +60%','Gear protected · X melee · Search weapon cases · +60% bounty']}
}
export const modeOrder=Object.keys(modes)
export const fieldOffers={
 heal:{price:3000,zh:'战地全补给',en:'Full resupply'},
 airstrike:{price:4500,zh:'战术空袭支援',en:'Triple mortar strike'},
 draft:{price:5000,zh:'空投肉鸽强化',en:'Augment draft'}
}
export const fieldGuns=['mp7','ak12','hk416','scar','aa12','val','pkp','vss','awm','barrett']
