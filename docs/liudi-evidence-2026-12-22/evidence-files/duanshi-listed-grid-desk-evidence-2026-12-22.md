# 军师上市格台真功能证据（2026-12-22，S1，待指挥官验收，不自销账）

本地样机，未部署、未接真源。合成样例不冒充真数据。

## 真功能
- 上市格录入校验：公司/代码（大写格式）/年份/八维（盈利质量/现金流/资产负债/成长跑道/护城河/治理/估值纪律/下行韧性，每维0弱1中2强）/证据路数0–5/来源指针必填；金额、买卖建议、目标价、军师API外卖、个人原始、确认冒充整条拒；同公司同年重复拒。
- 评分标记（满分16，提案口径）：优质候选须覆盖8/8＋总分≥12＋无0维＋证据≥2路；观察≥8；偏弱<8；缺维逐名列、证据<2路恒「待补」不垫分；排行＋标记计数。
- 界面节真录入＋评分按钮＋localStorage，已入驾驶舱1处（id `duanshi-listed-grid-desk`，前缀 `dlgrid-`）。

## 合成实算
合成上市甲14/16优质候选（提案）、乙10/16观察、丙缺7维待补。

## 实物
- 核心 `duanshi-listed-grid-desk-core.mjs` 3,865B sha256 `cef0bb33`
- 界面节 `duanshi-listed-grid-desk-section.html` 2,416B sha `eb6d6f93`
- 验证 `verify-duanshi-listed-grid-desk.mjs` 3,031B：实跑两遍19 pass / 0 fail，记账后回读复跑见开关账；回归国家格台21/0、优质资产台20/0未破。
- 守卫：追加前 `chair-pre-append-guard.mjs duanshi-listed-grid-desk` pass exit 0；深查驾驶舱5,147,784B（并行增长，报告时重数）、本节1处、重复元素id 0、坏锚点0。改前快照 `/tmp/s1-listedgrid-bak/`。

## 边界照实
`listedConfirmed=false`（候选≠确认）、`buyRecommendation=null`、`amount=null`、`strategistApiForSale=false`、`finalRuling=null`、终裁归James、`executed=false`、`productionReady=false`；截图未做（装机须批准）。

## 待指挥官裁
标记阈值（候选12/观察8/无0维/证据≥2路）定版、与四层合判台并轨方式、真源（官方财报/三源锁）接线时点。
