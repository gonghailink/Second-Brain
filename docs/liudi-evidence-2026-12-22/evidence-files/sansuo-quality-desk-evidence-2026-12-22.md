# S3 采集质量台证据 2026-12-22（待指挥官验收，不自销账）

唯一操作人：S3 施工席。本地样机，未部署、不首抓、不付费、不联网。

## 实物（comms-methods/）
- 核心 `sansuo-quality-desk-core.mjs` 8,701B sha256 `2b5b81f4`
- 台账 `sansuo-quality-desk-2026-12-22.json` 7,546B sha256 `877a280e` + `.md` 1,610B，核心实跑生成、回读对版
- 验证 `verify-sansuo-quality-desk.mjs` 4,685B，实跑两遍均 33 pass / 0 fail

## 真功能
- 五维质量检查登记：validity 有效性 / consistency 一致性 / uniqueness 唯一性 / timeliness 及时性 / plausibility 合理性；每条登记 checkedRows/failedRows，失败率与分档纯推导。
- 分档（提案口径待定版）：0 = pass-awaiting-acceptor、≤1% minor、≤5% moderate、≤20% major、>20% critical（停闸建议）；checkedRows=0 恒 unknown-no-rows、失败率 null，不垫数不垫绿。
- 硬闸：自报 qualityScore/grade/verdict/passed/failRate/tier、captureAllowed/paid/registered/ruling、凭证类字段（嵌套也拒）整条拒收；failedRows>checkedRows、坏维度、未知字段、未来时间、负行数拒。
- 登记闸：同 dataset+dimension 同字段幂等、异字段 conflict-halt 不覆盖；汇总逐维失败率、worst top5、总失败率（零行 null）。CLI 无参生成台账、`--check` 只校验（自报分样例实测 exit1）。

## 现状真数
三试点（WDI GDP / OECD 失业 / Eurostat une_rt_a）首抓未行：登记 15 条（3 数据集 × 五维），检查行 0、未知 15/15、总失败率 null、停闸建议 false。完整三锁 0/17、登记 0/83、`captureAllowed=false`、`firstCaptureDone=false`、`paid=false`、`productionReady=false`、`ruling=null`、`selfClosed=false`。合成样例只在验证里，不入真账。

## 待指挥官裁
五维口径与分档阈值定版、critical 停闸与首抓放行关系、首抓后检查登记执行序与唯一操作人；付费/商用停报 James。
