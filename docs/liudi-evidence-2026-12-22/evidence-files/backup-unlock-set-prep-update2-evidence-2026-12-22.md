# 备份解锁集预备更新 v2 证据（2026-12-22，S5，待指挥官验收不自销账）

补的缺口：v1 更新件登记的晨包源已过期（21 组 18,873B → 现 23 组 21,115B）；零后悔更新件的逐件正式执行门（owner/注入字段/停报）未映射到六里程碑；解锁项中哪些无零后悔预备件覆盖未实算。本件只更新映射与登记，不执行、不部署，v1 原件不改不删。

## 实算结果
- 源新鲜度实查 5 件：晨包 `stale-refreshed`（旧登记 18,873B vs 现 21,115B，如实标过期并刷新）；零后悔更新件、v1 更新件为新源登记；解锁集方案件、零后悔方案件新鲜。
- 逐里程碑预备门映射：①指纹 Z1+Z8、②心跳 Z1+Z2+Z8、③解密 Z1+Z2+Z3+Z8、④介质 Z5（owner 恒 james）、演练 Z1+Z2+Z3+Z4+Z8、演练周期同演练；预备就绪 8/8（干跑绿+复跑绿+实物新鲜+未执行），注入字段逐里程碑汇总，`executionAllowed` 恒 false。
- **覆盖缺口实算：解锁集 10 项中 C09（心跳命名）、C14（演练周期）无任何零后悔预备件覆盖**，逐里程碑 uncovered 逐名登记；Z6/Z7 服务浮动项 C05-C08，不在任何解锁集（floatPrep）。补预备件或登记无预备，待指挥官裁，不垫绿。
- 合成裁定模拟（明标合成）：部分裁定→partial、全裁→unlocked-pending-execution-ruling、全裁后 executionAllowed 仍 false。六里程碑现状全 locked。

## 实物（comms-methods/）
- 核心 backup-unlock-set-prep-update2-core.mjs 6,480B sha256 `67263872`：新鲜度/预备门映射/覆盖实算/合成模拟+校验器（拒已执行/已证/购置开户绑卡/金额天数/解锁当放行/隐藏 uncovered/过期数造假/介质脱离 James 轨/模拟未明标/凭证字段）。
- 生成器 backup-unlock-set-prep-update2-plan.mjs 1,493B sha `31337cb0`：实读五源推导，字节+全值哈希登记，只读源件。
- 方案件 backup-unlock-set-prep-update2-2026-12-22.json 10,208B sha `86a1f206`（generatedAt 随重跑变，哈希以当次为准）。
- 验证 verify-backup-unlock-set-prep-update2.mjs 3,464B sha `59f1df49`：两遍 **21 pass / 0 fail**（含覆盖缺口独立复算、校验器拒 9 类）；回归 v1 更新 13/0、解锁集 25/0、零后悔更新 22/0 未破。

## 边界照实
`ruling=null`、`executed=false`、`executionAllowed=false`、四证 **0/4**、`recoverableProven=false`、`productionReady=false`、amount/durationDays=null、selfClosed=false；不拉真包、不碰凭证、不购介质、不开户绑卡、不删文件、未部署。预备就绪只证格式/流程，不证四证；解锁≠放行。

待指挥官裁：C09/C14 覆盖缺口补预备件与否、最小解锁集口径确认、裁定信字段定版、部分裁定登记落点、零后悔正式执行确认与顺序；J01/J03 与 Z5 介质三决策归 James（钱只列不买）。
