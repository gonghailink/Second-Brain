# S1 真功能交付证据：军师康波周期台（2026-12-22）

停刷模板/停预备循环，待指挥官验收，不自销账。本地样机，未部署、未接真源。

## 做成的真功能
- 周期阶段录入：区域 + 相位（春/夏/秋/冬）+ 起止年（结束年可空=开放窗）+ 证据路数 0–5 + 来源指针必填；界面节真表单 + localStorage，用户可直接录入。
- 阶段标记：查某域某年落在哪个已登记相位宣称里——单相位出标记（带证据路数）、无覆盖标「待补」不默认相位、多相位重叠标「冲突待裁」。
- 同域重叠窗异相位录入不覆盖旧条，标 `conflict-awaiting-ruling` 并逐名记 conflictWith。
- 硬闸：相位只登记宣称不确认（phaseConfirmed 冒充拒）、择时/买卖信号整条拒、金额非空拒、军师 API 外卖拒、个人原始数据拒、坏相位/坏年份/缺来源/重复 id 拒。

## 合成实算
- 三条合成：全球冬 2008–2020（3 路）、全球春 2020–开放（2 路）、全球秋 2018–2024 异议（1 路）→ 异议条标冲突，conflictWith=[kang-1,kang-2]。
- 标记：2010=冬相位宣称（未确认，证据 3 路）；2021=冲突待裁；2030=春（开放窗）；1990/未登记区域=待补。

## 实物（驾驶舱 files/）
- 核心 `duanshi-kangbo-desk-core.mjs` 4,467B sha256 `57330907`
- 界面节 `duanshi-kangbo-desk-section.html` 2,941B sha256 `3672cb60`，已追加进驾驶舱 1 处
- 验证 `verify-duanshi-kangbo-desk.mjs` 3,321B sha256 `0763faf9`：实跑两遍均 19 pass / 0 fail；回归既有康波登记核心 verify 24/0 未破
- 守卫：追加前 `chair-pre-append-guard.mjs duanshi-kangbo-desk` pass exit 0；深查驾驶舱 5,121,434B（并行增长，报告时重数）、本节 1 处、重复元素 id 0、坏锚点 0。改前快照 `/tmp/s1-kangbo-bak/`

## 边界照实
`amount=null`、`phaseConfirmed=false`、`finalRuling=null`、`requiresJamesRuling=true`、`strategistApiForSale=false`、`productionReady=false`、`executed=false`；合成样例不冒充真定年，截图未做（装机须批准）。

## 待指挥官裁
相位宣称与冲突标记口径定版、与既有康波登记核心（基线指标面）合并路线、真基线数据接线时点；终裁归 James。
