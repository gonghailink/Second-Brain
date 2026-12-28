# 去AI味 A-team 样本清单冻结准备（2026-12-28，S4夜线补位）

承样本重构落哈希准备件（H40/A-raw30/A-team30 三组分开报）。本件只做 A-team 一组清单冻结准备：不跑 detect、不切生产、不外发、不转正。H 与 A-raw 未齐前不开跑，无新 FP/FN。sellable=0、charging=false 不变。

## 冻结源与抽样口径（开抽前写死，照此执行）

- 冻结 commit：远端主仓 `gonghailink/Second-Brain` main `474806f0c45d37938ca2cfcde7371892f3f023b7`（2026-12-28 23:00 CST 前后 ls-remote 亲核）；只从该 commit 的 `mesh/design/` 抽，不从本地脏树抽。
- 候选池：该目录条目 107（文件102/目录5），md 99；初筛 2400–9000B 且排除 `de-ai-*` 元文件后 74 件。
- 抽样：种子 `20261228`，按 `sha256(种子:路径)` 升序取前 40 为候选（30 正选位+10 备选位），不挑「像/不像 AI」。
- 入选闸（承上件）：正文 800–3000 字（去表格/代码围栏/标题行、去空白计字）、表格+代码行占比 ≤50%、近重复 8字 shingle Jaccard >0.8 只留一。
- 实跑结果：40 候选中 **30 件过闸、10 件排除**（排除明细见下），正选恰满 30，无需动备选位外补抽；字数中位 **1620.5**、区间 1054–2406；两两最大 Jaccard **0.1366**（three-abilities-blind-rater-nomination-prep-20261228.md × three-abilities-trial-preflight-checklist-prep-20261228.md），无近重复。

## 正选清单（30，CSV 口径）

列：`doc_id,组别,体裁,出处,字数,raw_sha256,norm_sha256,抽样种子,备注`；体裁统一技术说明/设计稿，出处为冻结 commit 下路径，备注记候选序与 blob。

```csv
doc_id,组别,体裁,出处,字数,raw_sha256,norm_sha256,抽样种子,备注
AT01,A-team,技术说明/设计稿,mesh/design/triad-adaptive-work-method-20261228.md,2406,eb80c3f7859be55b2429f6d3dd4f523fe239028588171e93be2bd61427ac2c7d,eb80c3f7859be55b2429f6d3dd4f523fe239028588171e93be2bd61427ac2c7d,20261228,候选序1 blob 8d0018e6e99b 表格代码占比0.0
AT02,A-team,技术说明/设计稿,mesh/design/evac-step5-20261226.md,1691,9fad4c0d5ded295ea8a9a7158ffe96c687033ac28611ecd23f7d17cb0dbe9c17,9fad4c0d5ded295ea8a9a7158ffe96c687033ac28611ecd23f7d17cb0dbe9c17,20261228,候选序2 blob 9377aca924ec 表格代码占比0.0
AT03,A-team,技术说明/设计稿,mesh/design/three-abilities-blind-rater-nomination-prep-20261228.md,1756,a4e9e1632b251083d3b831a967f65ef43035fdd62d29587e315632fc09ab433e,a4e9e1632b251083d3b831a967f65ef43035fdd62d29587e315632fc09ab433e,20261228,候选序3 blob f15c5115567c 表格代码占比0.3
AT04,A-team,技术说明/设计稿,mesh/design/membership-blueprint-20261227.md,1158,c2a836dc480d23c8ddb4c17e345d65583a7e0167e70063611fd07effef231623,c2a836dc480d23c8ddb4c17e345d65583a7e0167e70063611fd07effef231623,20261228,候选序4 blob c538e0282ba4 表格代码占比0.0
AT05,A-team,技术说明/设计稿,mesh/design/repo-registry-skill-fusion-20261228.md,1349,e46f31f6aab1e828df7f742d495ea0f66fca5dd30acd6f0e11d0ae8104ac7e47,e46f31f6aab1e828df7f742d495ea0f66fca5dd30acd6f0e11d0ae8104ac7e47,20261228,候选序6 blob 023e7ccf0ca4 表格代码占比0.0
AT06,A-team,技术说明/设计稿,mesh/design/datasource-classification-20261228.md,2149,8a2950a5a241ede3ef9246b52f465ba4788f2141a19c430c56eb9ba174d98081,8a2950a5a241ede3ef9246b52f465ba4788f2141a19c430c56eb9ba174d98081,20261228,候选序7 blob 809afa8faccb 表格代码占比0.0
AT07,A-team,技术说明/设计稿,mesh/design/timer-merge-repo-check-20261228.md,1279,cd269ed19d9b21e1691152111080fd043b8b03c337f45941c993bd471bf71932,cd269ed19d9b21e1691152111080fd043b8b03c337f45941c993bd471bf71932,20261228,候选序11 blob d04cc5488c73 表格代码占比0.161
AT08,A-team,技术说明/设计稿,mesh/design/duplicate49-caliber-audit-20261228.md,1447,927ac6377ca9e8c5259ff55700ee88a64d7cd14c381bc1a43b828c7abf71554b,927ac6377ca9e8c5259ff55700ee88a64d7cd14c381bc1a43b828c7abf71554b,20261228,候选序12 blob 38366fa7192f 表格代码占比0.0
AT09,A-team,技术说明/设计稿,mesh/design/shuban268-batch1-audit-20261228.md,1463,6242ee14bb4442865692bfc1ae6ffcbe3825d66a8e3b28808d62943fa9176752,6242ee14bb4442865692bfc1ae6ffcbe3825d66a8e3b28808d62943fa9176752,20261228,候选序13 blob 4be88beea922 表格代码占比0.0
AT10,A-team,技术说明/设计稿,mesh/design/brain-blueprint-20261227.md,1633,d988d6b7a0d4b96b99953c1265fcc7686b93e79b45d0b12f2e5af05187417af4,d988d6b7a0d4b96b99953c1265fcc7686b93e79b45d0b12f2e5af05187417af4,20261228,候选序14 blob e9060be874ce 表格代码占比0.0
AT11,A-team,技术说明/设计稿,mesh/design/duplicate49-field-conflict-naming-prep-20261228.md,1772,b6b5af3081163e58f7b84f97d804869f37f8641ee11d1883cc386db46d037f7e,b6b5af3081163e58f7b84f97d804869f37f8641ee11d1883cc386db46d037f7e,20261228,候选序16 blob 9c809121043a 表格代码占比0.0
AT12,A-team,技术说明/设计稿,mesh/design/licence13-b2c2d1-review-20261228.md,1054,4f2f19b02fd53e28afa33091bb3c8795042eeb37e27f497719b522c078f7caa6,4f2f19b02fd53e28afa33091bb3c8795042eeb37e27f497719b522c078f7caa6,20261228,候选序18 blob e85c5bc6428f 表格代码占比0.268
AT13,A-team,技术说明/设计稿,mesh/design/evac-step1-20261226.md,2174,91db3bbf02c2c7f97d53b522fb5e2d0a354670483eb462e35d264e96692b09c0,91db3bbf02c2c7f97d53b522fb5e2d0a354670483eb462e35d264e96692b09c0,20261228,候选序19 blob cb7e379df72f 表格代码占比0.0
AT14,A-team,技术说明/设计稿,mesh/design/evac-step3-20261226.md,1864,6198c87a810367fa743c79ae85dd102e2fc6d7cd3c1538d628644dc16c23116c,6198c87a810367fa743c79ae85dd102e2fc6d7cd3c1538d628644dc16c23116c,20261228,候选序20 blob 5f3abf1d6fde 表格代码占比0.0
AT15,A-team,技术说明/设计稿,mesh/design/semantic-other-seat-question-prep-20261228.md,1157,20d3102ba1f962bb429b1940e36ef76a3153e989f66bff9b16876b333241ea0c,20d3102ba1f962bb429b1940e36ef76a3153e989f66bff9b16876b333241ea0c,20261228,候选序21 blob b68772153c2b 表格代码占比0.0
AT16,A-team,技术说明/设计稿,mesh/design/cockpit-dual-protocol-unify-prep-20261228.md,1284,80121d659c176f494ed947a5ca5d4721ebe2d62fb429bcf010c6a76391d0c11c,80121d659c176f494ed947a5ca5d4721ebe2d62fb429bcf010c6a76391d0c11c,20261228,候选序22 blob 68478b8c840c 表格代码占比0.218
AT17,A-team,技术说明/设计稿,mesh/design/three-abilities-trial-budget-confirm-prep-20261228.md,1108,ddf7db7b690ebc90fa10f5f9858884acf14e8c012a8be723e927320ff6700b4d,ddf7db7b690ebc90fa10f5f9858884acf14e8c012a8be723e927320ff6700b4d,20261228,候选序24 blob cf5627369104 表格代码占比0.14
AT18,A-team,技术说明/设计稿,mesh/design/semantic-blind40-20261226.md,1375,415bfc91ee669def148515e93ba078e89dc03ac95172f6be31cf49bf1b3ae303,415bfc91ee669def148515e93ba078e89dc03ac95172f6be31cf49bf1b3ae303,20261228,候选序25 blob 9009a6646f74 表格代码占比0.0
AT19,A-team,技术说明/设计稿,mesh/design/cf-free-quota-quantify-20261228.md,1734,733db39ddc6a6198f7e7fa853567b66b35d7e718d12a69e313c114bc9c3c7106,733db39ddc6a6198f7e7fa853567b66b35d7e718d12a69e313c114bc9c3c7106,20261228,候选序26 blob 536e31553756 表格代码占比0.231
AT20,A-team,技术说明/设计稿,mesh/design/education-coverage-selector-20261228.md,1433,9980e3cde253beef43cbd08c15b1bebdfa3103bc37cf15395ce0b97fa9921b7e,9980e3cde253beef43cbd08c15b1bebdfa3103bc37cf15395ce0b97fa9921b7e,20261228,候选序27 blob 5379beff251c 表格代码占比0.0
AT21,A-team,技术说明/设计稿,mesh/design/engine-registry-staleness-audit-20261228.md,1798,f511f8e0ee109ff9247d30e54cfa5e217272aefc88a64d225a0a2bdac88c17f1,f511f8e0ee109ff9247d30e54cfa5e217272aefc88a64d225a0a2bdac88c17f1,20261228,候选序28 blob 14b7c94d2f7f 表格代码占比0.217
AT22,A-team,技术说明/设计稿,mesh/design/education-iso3-crosswalk-20261228.md,2006,3704faa9c4f55c234b32b4dff9961fa1125d34b29b118a2d9eefea90c5b67ce5,3704faa9c4f55c234b32b4dff9961fa1125d34b29b118a2d9eefea90c5b67ce5,20261228,候选序29 blob eeb8222591d6 表格代码占比0.0
AT23,A-team,技术说明/设计稿,mesh/design/dev-record-workbench-template-20261227.md,1820,3bc5217ca724162b6bcf550241946316501dde89e4163f963720c343c50848cd,3bc5217ca724162b6bcf550241946316501dde89e4163f963720c343c50848cd,20261228,候选序31 blob 107d72f28b5f 表格代码占比0.0
AT24,A-team,技术说明/设计稿,mesh/design/three-engines-METHOD_COMPARISON.md,1181,9e72772792079e955eddc0d83e6117d5d4e29bb8fabb1c5600a53b67b4f010f5,9e72772792079e955eddc0d83e6117d5d4e29bb8fabb1c5600a53b67b4f010f5,20261228,候选序32 blob 9ea066ae14df 表格代码占比0.286
AT25,A-team,技术说明/设计稿,mesh/design/three-abilities-trial-preflight-checklist-prep-20261228.md,1111,6def0ae633c456ecfae34ad7808d5e9f5eacd9da3bd2b2ef1cd22b6c38ea31fc,6def0ae633c456ecfae34ad7808d5e9f5eacd9da3bd2b2ef1cd22b6c38ea31fc,20261228,候选序33 blob 2425b3ec09e1 表格代码占比0.314
AT26,A-team,技术说明/设计稿,mesh/design/collection-sync-mechanism-20261228.md,2113,9367857af313ad16f0004d21536df2015f6ae8deeef4967a6cc873faefe12339,9367857af313ad16f0004d21536df2015f6ae8deeef4967a6cc873faefe12339,20261228,候选序34 blob 6879576905ab 表格代码占比0.12
AT27,A-team,技术说明/设计稿,mesh/design/data-source-fusion-20261228.md,1879,03f5de16e6a855994ad6afceb310f3ab4f515da2346c443872fbb4a2612d9aa1,03f5de16e6a855994ad6afceb310f3ab4f515da2346c443872fbb4a2612d9aa1,20261228,候选序36 blob aa17fc666aad 表格代码占比0.217
AT28,A-team,技术说明/设计稿,mesh/design/three-abilities-commander-confirm-text-prep-20261228.md,1608,72178cd230e4b3aa80854426d01728eb0ce363537490236b17bb4cee28a88edd,72178cd230e4b3aa80854426d01728eb0ce363537490236b17bb4cee28a88edd,20261228,候选序37 blob d4e493d95e50 表格代码占比0.256
AT29,A-team,技术说明/设计稿,mesh/design/data-card-tier-bridge-remaining9-proposal-20261228.md,1514,c928ea61c1050c03c5c2f2698bb061ae66226ddec98aeb8e39a55f69680e6867,c928ea61c1050c03c5c2f2698bb061ae66226ddec98aeb8e39a55f69680e6867,20261228,候选序38 blob d821324d0d05 表格代码占比0.267
AT30,A-team,技术说明/设计稿,mesh/design/bus-blueprint-20261227.md,2084,a7f5bf97b008a941d22b1ef6402b457de487034d8f5b8ab00f2c7e4fd8fbc9a7,a7f5bf97b008a941d22b1ef6402b457de487034d8f5b8ab00f2c7e4fd8fbc9a7,20261228,候选序40 blob a9b5067c15c4 表格代码占比0.0
```

- 聚合哈希（清单按 doc_id 排序，逐行 `doc_id 组别 norm_sha256` LF 连接取 sha256）：`64176817a0095b8c4b9daaaf48c906903349f863245bc2feab835ff2281f28f1`
- raw_sha256 为远端原文节字节哈希；norm_sha256 为 NFC 归一、CRLF→LF、去行尾空白、文末单换行后哈希，detect 读 norm 版、对账认 norm 哈希。
- 冻结纪律：开跑单引用聚合哈希；改任何一篇=新版本清单+新聚合哈希，旧版保留不覆盖，旧判定不迁新哈希。

## 排除明细（10，具名不垫数）

- 候选序5 `true-number-ledger-118-batch2-audit-20261228.md`：468字，表格代码占比0.467，字数不足800。
- 候选序8 `true-number-ledger-118-batch1-audit-20261228.md`：661字，表格代码占比0.389，字数不足800。
- 候选序9 `triad-omissions-cmd029-20261228.md`：3083字，表格代码占比0.262，字数超上限。
- 候选序10 `tool-maintenance-weekly-check-20261228.md`：685字，表格代码占比0.289，字数不足800。
- 候选序15 `evac-accept-20261226.md`：699字，表格代码占比0.348，字数不足800。
- 候选序17 `licence13-a8-review-20261228.md`：774字，表格代码占比0.303，字数不足800。
- 候选序23 `true-number-ledger-118-batch3-audit-20261228.md`：343字，表格代码占比0.483，字数不足800。
- 候选序30 `engine-count-25plus1-correction-prep-20261228.md`：667字，表格代码占比0.19，字数不足800。
- 候选序35 `three-abilities-nine-gates-preflight-audit-20261228.md`：449字，表格代码占比0.44，字数不足800。
- 候选序39 `datasource-classify-review-20261228.md`：630字，表格代码占比0.59，表格代码占比>50%且字数不足。

## 判定与下一步

- 判定：待补。A-team 清单已备齐可冻结，H 组（≥40，校准20+判定20）与 A-raw（≥30）未齐，三组未齐不开跑。
- 下一步具名：①样本席核 H 人写长稿存量补源并分校准/判定 ②A-raw 按题面生成记提示词哈希 ③三组清单聚合哈希齐后判定席照 v2 特征开跑，样本席≠判定席，阈值开跑前写死。
- 长度对齐待三组齐后对：A-team 中位 1620.5 字为基准，H/A-raw 中位差须 ≤20%，超差先补抽再冻结。CC BY-NC 商用授权 James 保留域，未触发。

开关账 slot=S4。不自销账。
