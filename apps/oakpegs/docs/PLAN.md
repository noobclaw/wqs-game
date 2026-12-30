# G28 · Oak Pegs: Classic Cribbage

为想在睡前安静打一局、或花一分钟练习算牌的玩家设计。双人轮流坐庄，先到 121 即停。首页一键开局，局内可随时离桌、查规则、进教学。金钉代表自己，银钉代表对手。每次得分都能推动一枚实物钉。原声遵循设备静音和前后台状态。

## 视觉规范

1. 视觉定位为私人木工坊里的一张老牌桌。
2. 氛围由左上侧光、绒面暗角和微弱金色反光建立，夜间改用炭木及低亮羊皮纸。
3. 造型以削角铜牌、椭圆刻线、橡叶和对称花色为主。
4. 日间橡木 #8c5a2b 至 #c68e53，苔绿 #1b4332 至 #133124，象牙 #faf6ee，朱红 #b8292f，墨黑 #1c2127，黄铜 #d9a441。夜间 #1a1714、#101a16、#e9e2d4、#c8923e。
5. 玩家和对手用金银区分，不占用额外角色区域。
6. 上方五孔分组木板，中间共享牌和仅在打牌时出现的计数环，下方扇面与拇指操作区。
7. 主操作同一时间一个，教学每步仅放行指定动作和跳过。文字随系统字体及屏宽调整。
8. Canvas、CSS、SVG、Pillow 和本地 Web Audio，禁止远端运行资源。图标母版用不透明 RGB，Android 自适应版单独输出透明前景和木纹背景。
9. 观察实体连续三轨板的五孔间隙、金属件和 90 刻线，按手机可读性重算曲线。参照 [实木板结构](https://www.threetreesworkshop.com/shop/p/hinged-cribbage-board-3-tracks) 与 [ACC 规则](https://www.cribbage.org/NewSite/rules/rulebook_2025.pdf)，画面独立绘制。

## 实施与验收

- web 为唯一源目录。引擎以 0…51 表示牌，纯函数推进至下一个动作。每手公开种子，只有本人牌和公开信息流入策略。弃牌教练按手牌与底牌的净期望排序，AI 另按庄家方向估计底牌价值。
- 五章各含四组三题。按给定切牌留最佳四张、当场打出制胜牌、精确数分。按本地日期生成每日题。错题可即时重试。
- 经典局无限、前 12 题与每日免费。唯一非消耗品 com.wqs.oakpegs.full_unlock 以商店回传的本地价格为准，解锁后四章、宗师、复盘及四种木板。无广告、无订阅。游戏离线可用，仅商店、系统评分和主动打开隐私页涉及外部服务。
- com.wqs.oakpegs 双端镜像。发布前执行 shared/validate_oakpegs.py、tests/engine.test.mjs、tests/playtest.mjs 和双端原生测试。账号 AppleID-2 / 32LC7XDUPD 与 GP-公司。只提交本地文件，独立验收后再发布。

## 本地复核

从 apps/oakpegs 执行。修改 web 后使用 python3 shared/validate_oakpegs.py --sync 更新原生资源，常规验证不带参数，避免覆盖差异。测试截图和录屏放在 shared/test-results，遵循仓库忽略规则。Node 24 自带的 Acorn 用于静态扫描。

```sh
python3 shared/icon.py
python3 shared/validate_oakpegs.py --sync
python3 shared/validate_oakpegs.py
ELECTRON_RUN_AS_NODE=1 "/Applications/Antigravity.app/Contents/MacOS/Antigravity" tests/engine.test.mjs
ELECTRON_RUN_AS_NODE=1 "/Applications/Antigravity.app/Contents/MacOS/Antigravity" tests/playtest.mjs
```

浏览器脚本用 package.json 固定的 playwright-core 以及 macOS 的 Chrome 或 CI 的 Chromium。CI 添加 --video，使用 Playwright 的 ffmpeg。Web 无付款模拟器，未接入原生商店时只展示结账价格提示和重试。系统字体按本地系统回退。应用内显示的英文品牌为固定专名。

## 对局数据

每手的公开编号为当前 32 位发牌种子。发牌按非庄家开始交替，12 张之后第一张作均匀切牌，下一手编号递增并轮庄。第一次庄家独立随机选定。后钉和当前分数成对保存。牌局采用带版本和校验和的本地 JSON，离开牌桌时保留，教学使用独立场景。设置对未知枚举和非法范围恢复默认值。计分练习允许按组查看并自动纠正，采用教学式 Muggins，不转移漏算分数。

弃牌教练比较 15 种取舍的净期望，展示玩家实选与最优解。手牌均分覆盖全部 46 种切牌。底牌按未知牌中等概率的两张对手弃牌和一张切牌计算，合计 45,540 种情况，自己坐庄加底牌均分，对手坐庄减底牌均分。Captain 和 Grandmaster 另按庄家方向对已知两张底牌的组合价值加减权，未知对手底牌不进入精确手牌均值。宗师根据公开牌模拟对方反击与下一张反制。玩法不读取系统时钟，日期只用于挑选离线每日题。开屏请求启动 Web Audio，浏览器限制下捕获第一次触摸重试。背景静音，音乐和效果独立调节。
