# S5 备份容量台证据 2026-12-22（待指挥官验收，不自销账）

唯一操作人 S5。不碰真包、不碰凭证、不购买、未部署。与介质台（实有腿健康）、副本台（逐包副本账）、旧 capacity-health 核心（RPO/RTO）分工：本台逐腿记配额 vs 已用、余量、80/90/95 提案档、增长满仓天数、还能放几包、N 包需配额。

## 实物
- 核心 `backup-capacity-desk-core.mjs` 7,796B sha256 `9b7049a3`
- CLI `backup-capacity-desk.mjs` 1,714B（无参出台账；`--check` 只校验，自报 verdict 实测拒收 exit1）
- 台账 `backup-capacity-desk-2026-12-22.json` 1,924B sha `4cd6d6c7` + `.md` 1,004B，核心实跑生成回读对版
- 验证 `verify-backup-capacity-desk.mjs` 3,197B：两遍均 31 pass / 0 fail（首跑 30/1 为验证冲突样例 packs 超 used 先被校验拒，已修正样例复跑全绿，如实登记）

## 真功能
- 录入校验：配额 null 或正整数且已知须带 quotaSource（无源配额拒）、已用超配额停闸不入账、packs 字节和超已用拒、重复包/未来观测/无 sourceRef/负增长拒；凭证/内容/金额/购买/自报 verdict·healthy·usedPct 类字段嵌套整条拒。
- 推导不信自报：余量、占用率、ok/warn-80/degrade-90/stop-95 档、满仓天数、到 80% 天数、还能放包数全由配额/已用/增长/典型包大小算；配额未知恒 null 不垫绿不垫红。
- 登记闸：同 legId 同字段幂等、异字段冲突停闸报指挥官，不覆盖。
- `quotaNeeded(包字节,包数,余量比)`：含余量所需配额实算。

## 现状真数
- 两腿 github-leg（包 2026-12-19，526,741B）/ nexuscloud-leg（包 2026-12-17，518,508B），配额已知 0、未知 2，已用合计 1,045,249B 为已知包字节下限（otherBytes 0 是未测、非证明为空），增长未知，判定 `capacity-unknown`。
- 指纹仍缺 14 字段；容量齐≠可恢复，四证 0/4，`recoverableProven=false`、`productionReady=false`、`ruling=null`、`purchaseAllowed=false`、`amount=null`。

## 待裁
指挥官：80/90/95 档与余量比定版、两腿配额官方口径核实与录入唯一操作人、增长观测开账时点。James：扩容购买与介质三决策（钱只列不买）。
