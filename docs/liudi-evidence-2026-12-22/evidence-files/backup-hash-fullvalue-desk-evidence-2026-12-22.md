# 备份哈希全值台证据（2026-12-22，S5，待指挥官验收不自销账）

## 做成的工具（改向真功能，非预备循环）
此前只有升全值方案件；本件做成可用台：复算文件全值、登记件三对照、台账审计、登记闸。
- 核心 `backup-hash-fullvalue-desk-core.mjs` 3,764B sha256 `059c4696`：录入校验（64位小写hex/前缀须为全值前8位/路径穿越拒/凭证与内容字段拒/前缀作证明拒/可恢复冒称拒）、`checkBytes` 实物复算与登记全值/前缀/字节三对照（篡改→halted停报，前缀对版只判 prefix-match-only-not-proof）、`auditLedger` 全值覆盖率+仅前缀逐名列、登记闸（同名同全值幂等、异全值冲突停闸、仅前缀拒登记为证明）。
- CLI `backup-hash-fullvalue-desk.mjs` 1,672B sha `aeb2361b`：无参审计方案件37件出台账，`--file <path>` 复算全值（实跑核心件 3,764B 全值 `059c4696…`），`--check <entry.json> <file>` 三对照。
- 台账 `backup-hash-fullvalue-desk-2026-12-22.json` 569B + MD 236B，CLI 实跑生成回读对版。

## 实算结果
方案件37件审计：全值登记 37/37、仅前缀 0、覆盖率 1.0、重复0、无效0，判定 all-full-registered。

## 验证
`verify-backup-hash-fullvalue-desk.mjs` 实跑两遍均 **17 pass / 0 fail**；回归旧方案 verify 25/0 未破。记账后回读复跑见开关账。

## 边界照实
全值登记齐≠可恢复证明；`ruling=null`、`executed=false`、`recoverableProven=false`、四证 **0/4**、`productionReady=false`；不拉真包、不碰凭证、不购介质、不部署、不删文件。真包指纹仍未登记缺14字段。

## 待指挥官裁
升全值三档 A/B/C 与生成器改版时点、前缀退役版数、真包指纹登记同升全值口径；介质三决策归 James。
