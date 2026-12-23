# 军师情景台真功能证据（2026-12-22，S1，待指挥官验收不自销账）

本地样机，未部署、未接真源。唯一操作人：S1 施工席。

## 真功能
- 同一议题四层（个人/普通公司/上市公司/国家）×四情景（基准/乐观/悲观/压力）录入校验：期限1–120月、假设/触发指标去重、概率宣称0–1、证据路数0–5、来源指针必填。
- 完整性标记：假设/触发指标/证伪条件缺一或证据<2路恒「待补」逐名列缺口，齐全只到「可比对（提案）」，情景只登记假设不确认预测。
- 集合比对：同议题同层强制、同情景重复拒、概率和>1整组拒、概率残差实算、共同/分歧假设逐名、缺失情景种类逐名、有无基准标记。
- 硬闸：金额非空、买卖/投资建议/目标价、军师API外卖、个人原始、预测确认冒充整条拒。
- 界面节真录入+完整性标记按钮+localStorage，已入驾驶舱1处。

## 合成实算（不冒充真预测）
合成议题甲（国家）：基准0.5/乐观0.2/悲观0.3，概率和=1、残差0；可比对2、悲观待补（缺触发指标/证伪条件/证据≥2路）；缺压力情景；共同假设0、分歧假设4。

## 实物（驾驶舱 files/）
- 核心 `duanshi-scenario-desk-core.mjs` 5,473B sha256 `0428ddf2`
- 界面节 `duanshi-scenario-desk-section.html` 3,048B sha `4db9a684`，已追加进驾驶舱1处
- 验证 `verify-duanshi-scenario-desk.mjs` 3,128B sha `30009ddd`：实跑两遍均 19 pass / 0 fail；回归既有情景核心 27/0 未破
- 守卫：追加前 `chair-pre-append-guard` pass exit 0，内联脚本 `node --check` 过；深查驾驶舱 5,170,983B（并行增长，报告时重数）、本节1处、重复元素id 0、坏锚点0。改前快照 `/tmp/s1-scenariodesk-bak/`

## 边界照实
`predictionConfirmed=false`、`buyRecommendation=null`、`amount=null`、`strategistApiForSale=false`、`finalRuling=null`、终裁归James、`executed=false`、`productionReady=false`；截图未做（装机须批准）。

## 待指挥官裁
完整性口径（假设/触发/证伪/证据≥2路）定版、概率宣称登记与残差处置、与四层合判台/既有情景核心并轨方式、真源接线时点。
