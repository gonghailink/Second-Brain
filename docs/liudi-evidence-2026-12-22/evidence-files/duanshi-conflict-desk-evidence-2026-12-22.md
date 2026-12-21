# 军师冲突台真功能证据（2026-12-22，S1，待指挥官验收，不自销账）

本地样机，未部署、未接真源。合成样例不冒充真数据。

## 做成的功能
- 同一指标多方数值宣称登记：指标/四层/五路/数值/单位/来源指针/观察日期逐项校验；金额非空、取舍字段（resolvedValue/chosenId/winner）、买卖建议、军师API外卖、个人原始、确认冒充、凭证类字段整条拒收。
- 分歧量化：两两相对分歧实算，分档提案 ≤0.1%对齐/≤1%轻微/≤5%中度/>5%重大；按值聚营（相邻≤0.1%同营）只标记，永不取舍、永不平均抹平，resolvedValue 恒 null。
- 标记：单方待补/多方对齐待呈判/轻微分歧待裁/中度冲突待裁/重大冲突升级待终裁；单位不一致判不可比不硬算；多题升级队列按严重度与分歧排序。
- 界面节真录入+对账按钮+localStorage，已入驾驶舱 1 处。

## 合成实算
- 合成指标甲（国家）：100 / 100.05 / 108 指数 → 最大相对分歧 7.41%（8/108），重大冲突升级待终裁，聚营 2 营（2+1）。
- 合成指标乙（上市公司）：50 / 50.2 % → 轻微分歧待裁。升级队列甲在前。

## 实物
- 核心 duanshi-conflict-desk-core.mjs 6,475B sha256 `19e9e9a2`
- 界面节 duanshi-conflict-desk-section.html 4,160B sha `f6599199`
- 验证 verify-duanshi-conflict-desk.mjs 2,502B sha `99ca9c4a`：实跑三遍均 22 pass / 0 fail；回归冲突仲裁台 17/0 未破。
- 守卫：追加前 chair-pre-append-guard pass exit 0；深查驾驶舱 5,213,779B（并行增长，报告时重数）、本节 1 处、重复元素 id 0、坏锚点 0。改前快照 /tmp/s1-conflictdesk-bak/。

## 边界照实
amount=null、resolvedValue=null、buyRecommendation=null、strategistApiForSale=false、finalRuling=null、终裁归 James、executed=false、productionReady=false；截图未做（装机须批准）。

待指挥官裁：分档阈值（0.1%/1%/5%）定版、聚营口径、与冲突仲裁台/分歧对账台并轨方式、真源接线时点。
