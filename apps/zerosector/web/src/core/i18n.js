export const translate=lang=>(zh,en)=>lang==='en'?en:zh
export const cash=n=>'₡'+Math.floor(n).toLocaleString('en-US')
export const time=n=>[Math.floor(n/60),Math.floor(n%60)].map(v=>String(v).padStart(2,'0')).join(':')
export const names={
 airdrop:['★ 空投箱','★ Airdrop'],corpse:['☠ 阵亡遗体','☠ Remains'],
 starter:['军需补给箱','Supply crate'],supply:['军需补给箱','Supply crate'],safe:['加密保险柜','Encrypted safe'],
 office:['机密文件桌','HQ archive'],medical:['医疗箱','Medical chest'],weapon:['武器箱','Weapon case'],
 boss:['铁砧督察官','Anvil'],guard:['巡逻兵','Patrol'],elite:['精英卫兵','Elite'],rival:['拾荒特工','Scavenger'],
 lever:['电力拉闸','Power lever'],A:['直升机坪','Helipad'],B:['雷达闸门','Radar gate'],C:['检修暗渠','Service drain'],
 drop:['西南空降区','Drop zone'],armory:['军械仓库','Armory depot'],hq:['行政指挥楼','Command HQ'],pad:['装甲停机坪','Armor pad']
}
