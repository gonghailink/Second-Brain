# S1真功能交付：军师国家格台（待指挥官验收，不自销账）
本地样机，未部署、未接真源。四层合判国家格，只登记宣称评分不确认国势。
- 核心 duanshi-country-grid-desk-core.mjs 3826B sha256 bde9a5c1：国家/年份/八维（财政韧性/外储缓冲/货币信誉/贸易结构/人口结构/制度稳定/能源安全/债务负担，每维0弱1中2强）/证据路数0-5/来源指针必填校验；金额/配置建议/外卖/个人原始/确认冒充整条拒；同国同年重复拒。
- 评分标记 scoreCountry（满分16，提案口径）：强韧候选须覆盖8/8+总分≥12+无0维+证据≥2路；观察≥8；偏弱<8；缺维逐名列或证据<2路恒待补不垫分。rankCountries 排行+标记计数。
- 合成实算：合成国甲14/16强韧候选（提案）、乙10/16观察、丙缺7维待补。
- 界面节 duanshi-country-grid-desk-section.html 1394B sha256 0f72eccf 已追加驾驶舱1处，真录入+评分按钮+localStorage；守卫pass exit0。追加后深查发现与既有国家格核查节 dcg-out 撞id，本节前缀改 dcgrid- 原位修复；深查驾驶舱5141048B（并行增长报告时重数）重复元素id 0坏锚点0。改前快照/tmp/s1-countrygrid-bak/。
- 验证 verify-duanshi-country-grid-desk.mjs 2417B 两遍21 pass/0 fail，记账后回读复跑见开关账；回归13F台19/0、优质资产台20/0未破。
边界：countryConfirmed=false（候选≠确认）、buyRecommendation=null、amount=null、strategistApiForSale=false、finalRuling=null、终裁归James、executed=false、productionReady=false；合成样例不冒充真数据，截图未做（装机须批准）。
待指挥官裁：标记阈值（候选12/观察8/无0维/证据≥2路）定版、与四层合判台并轨方式、真源（官方统计/三源锁）接线时点。
