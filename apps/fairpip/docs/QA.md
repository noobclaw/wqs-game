# FairPip 本地交接记录

2026-12-30，分支 game/fairpip，工作区基线 4e5eba0f7378538314d59727f90ed3ef77156838。交付物位于基线之上的未提交文件。没有推送、上传构建或操作商店。系统为 macOS arm64，Antigravity 内嵌 Node 24.22.0，Playwright Core 1.56.1，Chrome 159.0.8154.113。以下命令从 apps/fairpip 运行，均退出 0。

```sh
python3 shared/icon.py
python3 shared/validate_fairpip.py --sync
python3 shared/validate_fairpip.py
swiftc -frontend -parse ios/FairPip/App.swift ios/FairPipTests/FairPipTests.swift
ruby -ryaml -e 'ARGV.each { |file| YAML.load_file(file) }' ios/project.yml ../../.github/workflows/fairpip*.yml
ELECTRON_RUN_AS_NODE=1 "/Applications/Antigravity.app/Contents/MacOS/Antigravity" tests/engine.test.mjs
ELECTRON_RUN_AS_NODE=1 "/Applications/Antigravity.app/Contents/MacOS/Antigravity" tests/playtest.mjs
python3 ios/verify_launch.py shared/test-results/home.png
python3 shared/contact.py
```

本地证据保存在 [shared/test-results](../shared/test-results/)，该目录沿用仓库忽略规则。CI 根据工作流重新运行并收集独立产物。基础素材登记见 [ASSETS-LICENSE.csv](ASSETS-LICENSE.csv)。

|检查|结果|范围与证据|
|---|---|---|
|镜像和文案|通过|validate.txt，三端 9 个文件逐字节一致。85 条 × 11 种语言。检查键、非空、脚本字符、标识、原生配置及残留|
|走法与风险|通过|engine.txt，独立递归枚举 864 棵有序走法树并校验击打并集。含强制大骰、优先双骰、杠、双点、超点出子、计分和 Crawford|
|随机与承诺|通过|10,000 组，36 格 χ² 50.768。与 Node crypto 对照并拒绝篡改。有限样本不能证明随机源绝对公平|
|对局|通过|1,000 局共 89,906 回合、192,258 步，未检测到非法状态。前 200 局两侧轮换，Grandmaster 对随机合法终局 Novice 胜 200 局。其余 800 局随机合法路径。前者决策 p99 4.74 ms，最大 14.00 ms，仅适用于本机本轮|
|战术题|通过|独立求解 60/60 和 365 个日期，每题有多个合法结果及唯一达标棋面。允许等价走子顺序。日期使用题型变体，可能重复|
|音频|数值通过|50 秒双声道，RMS 0.07848 / 0.06851，峰值 0.38976 / 0.37935。无削波，检验循环首尾差。未做人耳听审|
|浏览器|通过|report.json，161 个截图检查点，页面错误数组为空。覆盖 320×568、390×844、844×390、1024×600、1280×720。11 语首页、设置、棋局横竖屏，四种材质，五步教学，60 关真实点选，真实拖动，撤销，刷新恢复，教学保护存档，10 次重开|
|完整结算|通过|实体骰 20 回合，翻倍接受与拒绝、Crawford、2 次失误。承诺骰 70 回合、16 次击打、最长连门 6，终局复算通过。result.png 与 committed-result.png 为两张 1080×1350 分享卡|
|动效|抽样通过|motion-run-000 至 073，10.61 秒，sheet-5 至 sheet-8。可见摇盅、滚骰、逐步移动和停顿。采样频率不能代表设备帧率|
|原生与发布|部分|Swift 前端语法检查、plist、隐私清单、XML、Python 和 4 份 YAML 解析通过。本机仅有 Command Line Tools，没有完整 Xcode、XcodeGen、JDK、Gradle、Android SDK，未编译原生应用，未运行 Robolectric 或 GitHub Actions|

## G29 终审修复和复测范围

- 冷启动覆盖零宽高、单边为零和可用视口恢复。修前测试观察到 `0px`，修后保留 `100dvh`，文档和原生回调都会触发重新计算。iOS 启动色和原生底色均为 `#23140e`。自定义协议仅允许本地扁平资源，显式提供 MIME、字节数和 UTF-8。已用本机 Foundation 单独运行路径与授权判断。
- 修前商店收到新商品结果仍保留 `empty`，修后清除旧错误，保留未完成的交易。Android 自动连接失败时保持静默。Android 系统栏、页面内边距和分享异常处理已加入静态校验。
- 修前双点回复搜索会跳过内盘击打和造门。修后双方镜像样例都优先保留这两类分支。穷举合法走法、风险计算仍使用完整搜索。英文和阿拉伯语章节末尾多余的介词已去除，11 语种章节均有回归检查。
- 两方出子托盘均在右侧，黑上白下。测试检查了对应的点按区域、分享卡、教学第 4 步目标和风险徽章。3、5、7 分赛覆盖了常驻翻倍骰、双方持有和 Crawford。电脑接受与拒绝使用不同的现有音效和 1.8 秒操作栏提示。修前复测曾发现电脑接受后横幅重复乘二，已改为直接显示当前倍率。另有双人失误执棋方、实体骰 SVG 断言。
- 象牙棋高光以白色透明底合成，已复核圆形预览、AppIcon 和五档 Android 图标尺寸。主图高光区域 (344,343) 到 (404,372) 的红色通道最小值由 206 升至 247。
- `verify_launch.py` 识别拱窗边缘、天空、太阳、海面、骰子、标题和主按钮。5 张浏览器首页样本通过，白、黑、胡桃棕、纯青、棋局、教学、设置和风险画面均被拒绝。模拟器实截仍待 CI。Android XML 和 XCTest 结果检查已用正反样本验证，包括缺少测试、失败及跳过。
- CI 新增 Xcode 26+ 选择、6 个宿主 XCTest、iOS 26+ iPhone 启动检查、失败日志和截图归档，Android 增加 lint、Robolectric 数量断言和 APK。TestFlight 依赖完整 CI，两端发布任务结束时清理临时签名文件。只做本地检查，未执行远程工作流。

## 复核发现及处理

- 独立只读审查发现待走路径、失误详情与最后一次掷骰未充分校验。回归测试先复现畸形 plan，再验证清空重算、非法字段拒绝和可继续合法局面。无效存档会清除，不能保证恢复损坏数据。
- 封锁状态下两种骰序各返回一个空路径。独立规则测试发现后已合并。测试中的骰子流和随机选步流也已分开。
- 实体骰模式先完成电脑翻倍判断，再启用手录。出子托盘、计数和热区按执棋方对应。候选徽章显示走后风险，教学对比显示 11/36 → 0/36。
- Android Gradle Plugin 更新到 8.10.1。Android 资源白名单修正为允许 i18n.js 的数字，补充单测。iOS 增加偏好存储隐私清单。
- 试玩脚本曾混淆选项标签与值，并误判每日题和关卡跳转。已改为核对实际目标分数及每关的继续目标。
- 商店测试使用隔离桥接替身。生产代码不包含测试解锁入口。购买、恢复、撤销授权、离线授权连续性、系统评分和系统分享面板仍需原生沙盒验证。商店价格、地区与商品配置未修改。

## 体验与八项自评

|维度|判断|
|---|---|
|基本操作|实测点选、拖动、撤销、确认、双人及电脑轮次。实际玩家乐趣未评估|
|长线目标|每日题和本地解题记录。无用户追踪，未做留存预测|
|重玩|每日按本地日期生成，可重玩教学，普通局自动保存|
|目标玩家|希望离线对弈、手录骰子和检查被打概率的手机棋手|
|商业边界|免费可无限单局，30 天任意一天均无体力、代币或观看广告条件。唯一永久商品，无消耗型经济|
|画面与反馈|轻操作用描边、滑动与木碰声，击打用上杠与重击，出子用托盘与铜钟，胜局用乐句、统计与分享卡。未与外部竞品并排评审|
|投放|本次未投放，无市场反馈数据|
|后续验收|待 Gemini 独立审图。未做母语者校对、真人试玩、30 分钟设备浸泡、发热或安装包大小测量。无应用审核结果|

## 终审截图

[翻倍骰](../shared/test-results/cube-move.png) · [小屏 Crawford](../shared/test-results/crawford-small.png) · [横屏 Crawford](../shared/test-results/crawford-wide.png) · [电脑接受](../shared/test-results/cpu-take.png) · [电脑拒绝](../shared/test-results/cpu-drop.png)

## 建议审图顺序

[首页](../shared/test-results/home.png) · [德国长文案](../shared/test-results/de-wide-home.png) · [阿拉伯语](../shared/test-results/ar-wide.png) · [教学](../shared/test-results/lesson-4.png) · [验真](../shared/test-results/proof.png) · [风险](../shared/test-results/risk.png) · [结算](../shared/test-results/summary.png) · [成果卡](../shared/test-results/committed-result.png) · [圆形安全区](../shared/adaptive-check.png)
