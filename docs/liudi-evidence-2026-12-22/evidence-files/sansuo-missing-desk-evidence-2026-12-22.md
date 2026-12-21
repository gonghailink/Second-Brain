# S3 采集缺失台证据 2026-12-22（待指挥官验收，不自销账）

唯一操作人：S3 施工席。不首抓、不付费、不联网、不部署。

## 实物
- 核心 `sansuo-missing-desk-core.mjs` 9,724B sha256 `0cb9cb23`
- 验证 `verify-sansuo-missing-desk.mjs` 3,482B sha256 `d297b2b8`：两遍均 37 pass / 0 fail（记账后回读复跑见开关账）
- 台账 `sansuo-missing-desk-2026-12-22.json` 2,599B sha256 `d428fbc6` + `.md` 838B，核心实跑生成回读对版
- CLI `--check` 坏样例（imputed）实跑拒收 exit 1；回归异常台 33/0 未破
- 首跑 36/1：冲突测试样本分型 60 > 缺失 59 先被校验拒，改样本后全绿，如实登记

## 真功能
- 数据集期望格 vs 实有格登记校验 10 字段白名单；缺失率/分档纯推导，不信自报 completeness/missingRate/tier
- 缺失类型五分：not-published / not-collected / suppressed / not-applicable / unknown-cause；分型合计超推导缺失整条拒，未分型余数逐名
- 永不填补：filledValue 恒 null，imputed/filledValue/interpolated 嵌套也整条拒；完整只到 complete-awaiting-acceptor
- 期望格未知恒 null、缺失率恒 null 不垫数；登记闸同 id 同字段幂等、异字段冲突停闸不覆盖
- 分档提案：0 完整待验收 / ≤1% minor / ≤5% moderate / ≤20% major / >20% critical（critical 停闸建议）

## 现状真数
三试点（WDI GDP / OECD 失业 / Eurostat une_rt_a）首抓未行：实有格 0，期望格未核实 3/3 恒 null，缺失率 null，分档 unknown-expected 3。完整三锁 0/17，登记 0/83，captureAllowed=false，paid=false，productionReady=false，ruling=null，selfClosed=false。

## 待指挥官裁
分档阈值定版、期望格分母核实口径（实体×期间网格定义）、缺失类型五分确认、首抓后入台时点；付费/商用停报 James。
