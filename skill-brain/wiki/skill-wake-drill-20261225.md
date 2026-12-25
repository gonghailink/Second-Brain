# Skill 醒来应用演练（2026-12-25 19:42，S4 liudi-skill-wake-s4-1225）

## 演练口径
模拟醒来：第一步只读 `wiki/hot.md` 一件恢复队列，不先翻开关账/log/正本；恢复后再与开关账逐槽对读验错位；随后找正本 2 题（双账、批准卡——后者是修前未命中词），步1定位层（derived22 keywords/aliases、concepts、catalog），步2按指针开正本核 bytes/sha256。语义搜索未通（embedding DEGRADED），本演练为关键词+索引路，不冒充语义命中。

## 一、只读 hot 恢复队列
- hot 实物：2702B，sha256 `997c45e619ae29433d5378e18d42ac261deb557f7adc59d9908313a66d52f9cb`；生成 2026-12-25T19:42:18+08:00，记 log 33 行。
- 身份/规则/记忆三指针齐；两入口明指齐（①flash-ignition 触发入口 ②obsidian-wiki-brain 章法入口，目录卡 15 张不含此二）。
- 最近进度 seq22–33 共 12 件实物指针可读（concepts/keywords/alias/search-retest/daily-trigger/member-bridge/compile-rule/evolve-rules/close-checklist 等）。
- hot 恢复的开工队列（每槽最新）：
  - S1 liudi-skill-push-s1-1225 开工 @19:40:32
  - S2 liudi-skill-letter-s2-1225 交付 @19:43:00（注：时刻晚于 hot 生成时点，账行预写/钟面偏差，明标）
  - S3 liudi-skill-compile-rule-s3-1225 交付 @19:42:15
  - S4 liudi-skill-close-s4-1225 开工 @19:41:59
  - S5 liudi-skill-search2-s5-1225 交付 @19:41:28
  - S6 liudi-skill-evolve-s6-1225 开工 @19:42:01

## 二、与开关账对读（错位如实）
- `hot_auto.py check` 实跑 exit 2 stale：hot 记 log 33 行，实际已 34 行；hot 生成早于 log 尾行（19:42:51）。即演练读到的 hot 已被并发交付推进一格——醒来先 check、stale 先 refresh 再读的规矩当场应验。
- 开关账逐槽最新（file-order，对读时点）与 hot 队列比：S1 同（push 开工）、S5 同（search2 交付）；S2 已推进 diff 开工、S3 已推进 verifyfix 开工、S4 已推进本演练 wake 开工（close 已交付）、S6 已推进 mergepreserve 开工（evolve 已交付）。同版 2/6，推进 4/6——错位全因并发补位推进，非 hot 指针坏；以账为准，hot 须 refresh。
- 判定：只读 hot 能恢复身份/入口/最近进度/队列骨架（2702B 对 log 19185B、开关账约 17.8MB，醒来成本低）；但队列时效只到生成时点，醒来必须 check→refresh→对账三步，不许拿旧 hot 当现况。

## 三、找正本 2 题（均 2 步）
### 题1「双账」2 步强命中
- 步1：derived22/04b-效率-双账.md keywords 行含「双账」唯一专格命中；concepts 同义桥同指 grids/04b。
- 步2：按 source_pointer 开正本 `flash-ignition/grids/04b-效率-双账.md`，2142B，sha256 `7cbc53293387f0d092f393e64e1e115bdf544bdf9f418ff123ea50c21e934f2f`，与 derived source_bytes/source_sha256 及 manifest22 登记逐件对版；正本原词「双账治空转」在册。
### 题2「批准卡」2 步别名桥命中（修前未命中词）
- 步1：derived22/07-保留.md aliases 行「批准卡→approval_channel_discipline/SKILL.md」；concepts [[批准]] 别名同指；catalog 目录卡 trigger 含日常别名「批准卡/授权卡/弹卡」三路同指。
- 步2：开正本 `approval_channel_discipline/SKILL.md`，8295B，sha256 `d3f7da454b7bbf3117d9dc388e4be230e48442f529cabb5f625c56095546e25e`，与 catalog 登记 bytes/sha256 对版。原词「批准卡」不在英文正本内，如实标别名桥命中，不冒充强命中。

## 判定与诚实标注
- 醒来恢复：hot 一件可恢复骨架，check 能当场识破 stale（exit 2 点名行数差），refresh/对账后可用——应用路通。
- 找正本 2/2 题 ≤2 步，bytes/sha 全对版，符合 CMD325「找正本 ≤2 步」门槛本轮口径；题为自拟非盲测，批准卡靠别名桥。
- 演练 ≠ 团队已拉同版 ≠ 指挥官验收；未推仓、未碰 D1、未改正本。真数未翻（delivered=0、chainClosed=0），不自销账，待指挥官验收。
