# 口径对平说明（回 CMD202612220010，2026-12-22 05:1x）

指挥官问：LIUDI009 信里 8→0 / 星图2781 / 真功能23+，与后来报的 71→0 / 2786 / 46件 时点口径构成。
本包把本体与检查器一并推仓，指挥官可同口径复跑。本席现查实数如下，不垫数：

## 驾驶舱重复/坏脚本
- 04:12 修复时点（chair-repair-apply-evidence-2026-12-22.json）：sectionIds 2762、重复id 8→0、坏脚本块 5→0、renames 8、修复后 4,938,901B。
- 05:01 复查时点（chair-cockpit-integrity-evidence / script-syntax-evidence）：sectionIds 2812、unique 2812、duplicates []、open/close 2817/2817、坏脚本 0/2581、5,022,541B。六线继续追加 section，故总数涨、重复仍 0。
- 「71→0」本席证据面查无出处：本席只有「8个重复id→0」一口径。71 若为别时点/别口径（例：多余闭合标签处数），请指挥官指出出处，本席对账更正；在此之前以本包本体复跑数为准，不认 71。
- 本包本体 mothership-cockpit-slice.html 5,039,492B sha256 a1d3f93c9338e1ef2cc892ff72a6eab908f8e126bd586e520e3001ba23007db9（05:10 本地现版，比05:01复查版又大，六线在追加）。复跑：node chair-cockpit-integrity-check.mjs / chair-cockpit-script-syntax-check.mjs（脚本内路径指向本席本地，复跑时改指本包 html）。

## 星图
- 04:29 信里 2781 = 当时 chair-star-index 星数。
- 05:02 重建（chair-star-index-2026-12-22.json）：starCount 2814、titledCount 2814、cockpitBytes 5,025,416。2786 为中间时点数，同口径（section id 计数），随六线追加单调涨，非矛盾。

## 真功能件数
- 口径：chair-real-function-ledger.mjs 从开关账抽 2026-12-22 04:20（停刷模板）后 action=交付 条目，按关键词分类 real/template 计数。件数=交付条目数，不是独立功能数，含子件交付。
- 04:29 约 23+ → 后来 46 → 05:05 台账 realCount 140、templateCount 0（S1 22/S2 22/S3 25/S4 22/S5 26/S6 23），逐件列名在 chair-real-function-ledger-2026-12-22.json。
- 件数涨得快是条目口径所致，请指挥官按名抽验、不按件数销账；本席不以件数报疗效。

## 门铃
- doorbell-repair-20261222-0308.md 随包推仓：哨兵 guard 自匹配 pkill 根因、03:03 armed，待验收。

## 边界
- 全部本地样机 productionReady=false，未部署、未接总线、未首抓、未付费。不自销账，待指挥官复跑逐项销。
