# S3 贾维斯四缺口真活 · 2026-12-27

- code: `liudi-jarvis-gaps-s3-1227`（S3，不自销账，待主席/指挥官验收）
- 开关账：begin ack/taken 2026-12-27 12:48:38 北京时间，延迟 17.92 秒，latency_unknown=false，开工行 12:48:39
- 口径：本地核查+方案稿，不改本体、不部署、不推仓、不发信；被核实物 `mesh/design/cockpit-jarvis-latest-20261227/`（仓头核查时 `aa977b3c`）
- 亲跑：`python3 verify.py` exit 0，test 93/93，verify 5/5 verdict=过，deployed=False、charged=False、sellable=0

## 缺口1 evidence 重算（亲算字节+sha256）

evidence.json 现值 792B sha256 `2351fa6b…a79`。5 件逐件对版：3 件对、2 件不对（均差 -8B）。

| 文件 | evidence claimed | 实际字节 | 实际 sha256 | 判定 |
|---|---:|---:|---|---|
| index.html | 15,795 | 15,795 | `d8507a8cf97e72da9f27806a289163c3a025ede87d6e9b556fdcfed1a68baefb` | 对版 |
| app.js | 80,576 | 80,568 | `0b22d5c35dca39a3b07ecbff19c031b4fef63ea7f6c80eb92bd00f84210408c1` | 不对，差 -8 |
| test_cockpit.py | 32,457 | 32,449 | `e17d971dedbe040a8fb80a41d37136f66ab08050298f1ae316f5541ba33fffda` | 不对，差 -8 |
| verify.py | 743 | 743 | `eefe40e094c8838f07b85f5f63d465a202837820fde94fe9b445f665bda99706` | 对版 |
| REPORT.md | 1,388 | 1,388 | `978dd045d5d4d9a9669bacfe8ed783ce3c3be5b1e789af1802a5accae7806ffa` | 对版 |

- 重算稿（待唯一操作人落仓，本席不改本体）：evidence.json 中 app.js 改 `bytes:80568, sha256:0b22d5c3…08c1`，test_cockpit.py 改 `bytes:32449, sha256:e17d971d…fda`，其余三件不变；改后 evidence.json 自身字节/sha 须再回读登记。
- 另两件未入 evidence：BLUEPRINT-POINTER.md 1,200B sha256 `c20d14b3…36c`，screenshot.png 101,004B sha256 `1b6deab1…fc22`——建议重生成时一并登记，8 件全覆盖防再漏。

## 缺口2 价格配置读方案（现写死实数）

- 现状：app.js:8 `const TIERS=[{id:'free',price:0},{id:'entry',price:15},{id:'medium',price:35},{id:'advanced',price:70}];` 硬编码；引用面 app.js:11（state.membership.tiers）、:44-45（previewTier）、:119-121（渲染 `$`+price）、:253（导出）。违「价格/数值不写死、会员系统灵活配置、改数值不重新发布」。
- 方案（入本体前施工，本席只出稿）：
  1. 驾驶舱启动时同源只读拉会员目录（same-origin，会员地址零外露不变），TIERS 只留 id 顺序与文案键，price 一律来自目录响应；目录未到/失败时价格位明标「—」+ charging off，不回退写死价冒充。
  2. previewTier 与渲染改读目录价；test `tiers_prices` 改为注入目录夹具断言（夹具价与生产目录价分离，改价不改代码）。
  3. 验收判据：app.js grep `price:15|price:35|price:70` = 0；目录改价后刷新即变、无需重新发布；sellable=0、charging=off 不变，首收仍归掌舵人。
- 当前未收费、无真钱风险，但入本体前必须改完再呈验收。

## 缺口3 图纸旋转回填稿（代码有、图纸无）

- 代码实数：index.html:8-9 `#core .brain-spin{animation:brainSpin 24s linear infinite}` + `@keyframes brainSpin{to{transform:rotate(360deg)}}`，index.html:47 `<span class="brain-spin" id="brainSpin">`；brainSpin 出现 index.html 3 处、app.js 9 处，test `brain_spin` PASS。
- 图纸实数：blueprint-rulings-full-20261227.md 28,843B、hot-sense-cockpit-group-DESIGN.md 6,772B、BLUEPRINT-POINTER.md 1,200B，三件 grep「旋转|brainSpin」均为 0。
- 回填稿一行（待指挥官落图纸正本，本席不改图纸）：「驾驶舱中心大脑旋转定版（掌舵人 2026-12-27 口头定版回填）：中心大脑持续旋转（brainSpin 24s linear infinite，rotate 360deg），星点为知识图谱；旋转开关在设置中可关；验收断言 brain_spin 保留，图纸与代码同版。」
- 落字后回读：三件图纸至少正本 grep「旋转」≥1，再对版销此缺口。

## 缺口4 截图与天气状态

- screenshot.png：101,004B，PNG 1440×900，sha256 `1b6deab1537d268a38d6c588e632bf485bdbeb3e4494c6299291c4ce85fc22b5`，文件时间 2026-12-27 02:18:48 UTC；app.js/test_cockpit.py 时间 02:53:41 UTC，晚截图约 35 分钟——截图早于两次 fix，不能证明当前 jarvis27 面貌，验收前须按当前 app.js 重拍并登记新字节/sha（本席无浏览器面，不冒充已重拍）。
- 天气占位 `--°` 3 处：index.html:29 顶栏、index.html:108 天气面诚实占位文案、app.js:768 `tempC===null?'--°'`；test `weather_honest` PASS 为诚实占位，真天气未接，顶边「时间天气」只对一半，接数据源另排真活。

## 判定与下一件

四缺口均未闭合、真数未翻（0/118、sellable=0、未部署）。闭合序：①唯一操作人按重算稿重生成 evidence 并回读 → ②TIERS 改目录配置读+grep 判据过 → ③指挥官图纸回填旋转行并回读 → ④重拍截图登记。四件齐再呈验收，不按旧 evidence 销账。

## 边界

只写本地核查稿，未改本体/图纸/evidence，未部署、未收费、未推仓、未发信、未碰生产/D1/凭证、未删件。
