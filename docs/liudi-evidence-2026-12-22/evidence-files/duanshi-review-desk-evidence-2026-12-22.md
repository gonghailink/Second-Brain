# 军师复盘台真功能证据（2026-12-22，待指挥官验收，不自销账）

本地样机，未部署、未接真判断账。

## 真功能
- 判断登记校验：议题/四层（个人/普通公司/上市公司/国家）/判断宣称/概率0–1/作出日<到期日/证据路数0–5/来源指针必填；同 id 重复拒。
- 到期对账：today 显式传入，未到期恒 `pending-not-due` 记分 null 不垫分；到期无结果 `due-unknown-pending` 待补；命中1/部分0.5/未命中0。
- 原因纪律：未命中/部分须记原因（证据缺口/时点/模型/外部冲击/口径/未知），命中不许记原因。
- 汇总：命中率、逐层命中率（无样本 null）、原因计数；概率校准（平均宣称概率 vs 实际得分率），已复盘样本 <5 恒 `insufficient-samples-pending` 不下结论，≥5 出校准/过自信/欠自信提案判定（容差0.1提案口径）。
- 硬闸：确认冒充、买卖建议、金额非空、军师API外卖、个人原始整条拒。
- 界面节真录入+复盘判定按钮+localStorage，已入驾驶舱1处。

## 合成实算
4条合成：命中1/部分1（时点）/未命中1（证据缺口）/未到期1；命中率0.5；平均宣称概率0.7；校准样本3<5标待补。

## 实物
- 核心 `duanshi-review-desk-core.mjs` 6,859B sha256 `5ce84582`
- 界面节 `duanshi-review-desk-section.html` 2,828B sha `2b7a1636`
- 验证 `verify-duanshi-review-desk.mjs` 3,087B：实跑两遍均 27 pass / 0 fail，记账后回读复跑见开关账
- 守卫：追加前 `chair-pre-append-guard` pass exit 0；深查驾驶舱 5,191,327B（并行增长，报告时重数）、本节1处、重复元素id 0、坏锚点0。改前快照 `/tmp/s1-review-bak/`

## 边界照实
`judgmentConfirmed=false`（宣称≠确认）、`buyRecommendation=null`、`amount=null`、`strategistApiForSale=false`、`finalRuling=null`、终裁归James、`productionReady=false`；合成样例不冒充真复盘，截图未做（装机须批准）。

待指挥官裁：校准样本门槛5与容差0.1定版、原因分类口径、真判断账接线时点（到期对账台账落点）。
