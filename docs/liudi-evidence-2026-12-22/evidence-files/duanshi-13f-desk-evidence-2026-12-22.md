# S1真功能交付：军师13F台（待指挥官验收，不自销账）
本地样机，未部署，未接真申报。13F慢信号交叉，只记股数变化。
- 核心 duanshi-13f-desk-core.mjs 3657B sha256 3d40924c：持仓录入校验（管理人/季度YYYYQn/代码大写/股数非负整数），金额/市值/价格/买卖建议/外卖/个人原始整条拒；同管理人同季同代码重复拒。
- 变化统计 changeStats：相邻两季新建/增持/减持/退出/不变逐名，股数差与百分比（新建为null不垫数），当季持仓数/总股数/第一大持仓占比。
- 合成实算：合成机构甲2026Q2→Q3五类各1（AAA增持+50%、BBB减持-20%、CCC不变、DDD退出、EEE新建），当季4仓共3000股，第一大AAA占50%。
- 界面节 duanshi-13f-desk-section.html 1331B 已追加驾驶舱1处，真按钮+localStorage；守卫pass exit0；深查驾驶舱5132141B（并行增长报告时重数）重复元素id 0坏锚点0。改前快照/tmp/s1-13f-bak/。
- 验证 verify-duanshi-13f-desk.mjs 2181B 两遍19 pass/0 fail；回归旧13F登记面25/0未破。
边界：slowSignalOnly=true、buyRecommendation=null、amount=null、executed=false、finalRuling=null、requiresJamesRuling=true、productionReady=false；截图未做。
待指挥官裁：13F真申报接线时点（免费官方源先行）、变化统计口径与慢信号权重、与优质资产台并轨方式。
