// Save indices are permanent. Names and short dock labels are [zh-Hans, en].
const skill=(name,cd,short,summary)=>({name,cd,short,summary})
export const operators=[
 {id:'hawk',zh:'鹰眼',role:['侦察斥候','RECON'],
  passive:{name:['鹰目锁定','Hawk Eye'],summary:['开镜视野 +15% · 标记增伤 20%','+15% ADS · +20% vs marks']},
  q:skill(['战术声呐','Tactical Sonar'],18,['声呐','Sonar'],['标记敌人与物资 6s','Mark foes and loot for 6s']),
  v:skill(['轨道激光空袭','Orbital Strike'],40,['空袭','Orbital'],['锁定准星，1.1s 后穿透掩体轰击','Pierce cover after 1.1s'])},
 {id:'bastion',zh:'铁壁',role:['重装突击','ASSAULT'],
  passive:{name:['重装压制','Heavy Rig'],summary:['重武器开镜全速 · 破甲减伤','Heavy ADS at full speed · Brace']},
  q:skill(['动能护盾','Kinetic Shield'],20,['动能盾','Shield'],['正面减伤 60% · 加速 22%','−60% frontal hits · +22% speed']),
  v:skill(['堡垒冲锋','Fortress Surge'],38,['冲锋','Surge'],['震退敌人 · 补甲装弹','Repel foes · Repair and refill'])},
 {id:'viper',zh:'幽影',role:['电子战','TECH OPS'],
  passive:{name:['幽灵静步','Ghost Step'],summary:['噪声 −30% · 鉴定 +25%','−30% noise · +25% appraisal']},
  q:skill(['EMP 电磁脉冲','EMP Shockwave'],22,['EMP脉冲','EMP'],['眩晕 3.5s · 削甲 50%','Stun 3.5s · Strip 50% AP']),
  v:skill(['光学隐身','Optical Cloak'],38,['隐身','Cloak'],['隐身 6s · 首发暴击','Hide for 6s · Ambush crit'])},
 {id:'pyro',zh:'炙焰',role:['爆破先锋','DEMOLITIONS'],
  passive:{name:['爆破专家','Pyromaniac'],summary:['爆破 +30% · 免疫自身溅射','+30% blasts · No self-hits']},
  q:skill(['铝热燃烧弹','Thermite Molotov'],16,['铝热弹','Thermite'],['燃烧破甲 6s','Burn and shred AP for 6s']),
  v:skill(['集束迫击炮','Cluster Barrage'],42,['迫击炮','Barrage'],['连续 5 次炮击','Five mortar strikes'])},
 {id:'medic',zh:'白鸽',role:['战地支援','SUPPORT'],
  passive:{name:['战地急救','Field Triage'],summary:['免流血 · 快速治疗与撤离','No bleed · Faster aid and exit']},
  q:skill(['纳米治疗力场','Nano Med-Beacon'],18,['力场','Beacon'],['修复生命与护甲 · 抵御风暴','Heal HP and AP · Stop EMP']),
  v:skill(['超频强化协议','Overdrive Protocol'],42,['超频','Boost'],['满血 +40 护盾 · 超频 10s','Full HP +40 shield · Boost 10s'])},
 {id:'reaper',zh:'猎手',role:['暗影神射','MARKSMAN'],
  passive:{name:['处决连杀','Execution Flow'],summary:['击杀补弹、回体、加速','Kills fuel ammo and speed']},
  q:skill(['高能致盲闪光','Flashbang'],15,['闪光弹','Flash'],['致盲 4s · 暴击率 +50%','Blind 4s · +50% crit chance']),
  v:skill(['子弹时间','Deadeye Bullet-Time'],40,['子弹时间','Deadeye'],['敌人减速 · 必定暴击 6s','Slow foes · Auto-crit for 6s'])}
].map((op,index)=>({...op,index,code:String(index+1).padStart(2,'0'),en:op.id.toUpperCase()}))
export const opById=new Map(operators.map(op=>[op.id,op]))
