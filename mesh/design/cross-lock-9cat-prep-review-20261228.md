# cross 锁准备 9 类复核（S3夜线补位，2026-12-28）

判定：**待补——cross 锁仍齐 0/19，对照位备料仍 9/19，未成交叉验一类**。承点火预检 `three-locks-ignition-precheck-20261228.md`（7,481B，gh API 亲读）逐类表交叉格 ◐ 九类，今晚变化逐类对平后无一类可翻格：cross 验须数据本体对账，首抓属保留域未放行，备料再齐也只是备料。`sellable=0`、`charging=false`、`price=null`、`purchasable=false`、`supply_ready=false`、三锁 0/19、商用双过 0 不变。未首抓、未注册、未外联、未部署。待主席验收，不自销账。

## 9 类点名（预检交叉格 ◐，逐件对版）

`freedom`(6) / `gdp_per_capita`(7) / `health`(8) / `education`(9) / `population`(10) / `food`(12) / `cross_border_finance_debt`(16) / `governance`(17) / `corporate_registry`(18)。其余 10 类交叉格 ✗（无交叉源/极薄不成交叉/许可停），不在本复核范围、不垫数。

结构注记：6 与 17 互为同一对照对（Freedom House ↔ 世行 WGI），9 类实为 **8 组对照**，报数时不把一对算两份独立证据。

## 逐类复核（对照位构成 / 独立性 / 今晚变化 / 翻格缺什么）

| 类 | 对照位构成（预检具名） | 独立性核 | 今晚变化 | 翻 cross 格缺什么 | 档 |
|---|---|---|---|---|---|
| 8 health | WHO / 世行 / IHME GBD 三源位 | 三机构独立，非镜像 | 世行 A7 许可 signed（只清许可面） | 三源分工与冲突口径（同一指标谁为准、分歧容差）+ 对账规则落类 + 首抓数据对账 | 强 |
| 9 education | UNESCO UIS / EdStats / PISA + ISO3 对照表 | UIS 与世行 EdStats 独立；PISA 为 OECD 测评面 | ISO3 对照已交付（ae08ef429，三源交集 201 / 并集 243）；UNICEF 6/6 带 NC 内部 only 已排除出商用面；UIS CC BY-SA 4.0、世行 CC BY 4.0 | 指标对齐（UIS 与 EdStats 同指标口径差具名）+ SA 传染登记 + 首抓对账；OFF_RESERVED 不变 | 强 |
| 18 corporate_registry | Companies House / GLEIF / OpenCorporates / SEC 多源位 | 多登记面独立，但实体对齐最难 | sec-edgar A7 许可 signed；duplicate49 清单闭合、field_conflicts 施工（name 29 冲突具名） | Companies House bite 口径裁定（mismatch 1，指挥官）+ 实体匹配规则（法人标识对齐）+ 首抓对账 | 强·有卡点 |
| 6 freedom | Freedom House ↔ 第17类 WGI 对照位 | 两机构独立，但非同指标：自由度评分 vs 治理指标，只能方向对照不能数值对账 | 无新变化；`us_perspective` 标签随行要求不变 | 对照规则定性（方向一致性判据+分歧具名，不冒充数值交叉验）+ 标签随行核 + 首抓 | 中 |
| 17 governance | 世行 WGI ↔ 第6类对照位 | 同上，一对两面 | 世行 A7 许可 signed（许可面） | 同 6 类，一套规则两类共用，不重复施工 | 中 |
| 16 cross_border_finance_debt | BIS / 世行债务两源位 | 两机构独立 | 世行 A7 许可 signed（许可面） | 债务口径对齐（BIS 跨境债权 vs 世行外债统计范围差具名）+ 对账规则 + 首抓 | 中 |
| 7 gdp_per_capita | IMF WEO 具名；预检只写「部分覆盖在」 | **第二对照源未具名**，独立性无从核 | 无 | 先具名第二源（候选须指挥官/六弟核定，不在本件编造）+ 对账规则 + 首抓 | 弱 |
| 10 population | 联合国 WPP 具名；「部分覆盖在」 | **第二对照源未具名** | census A7 signed 是美国普查面，不等于全球人口第二源，不冒充 | 先具名第二源 + 对账规则 + 首抓 | 弱 |
| 12 food | FAO FAOSTAT 具名；「部分覆盖在」 | **第二对照源未具名** | 无 | 先具名第二源 + 对账规则 + 首抓 | 弱 |

分档合计：强 3（8/9/18）+ 中 3（6/17/16，实 2 组）+ 弱 3（7/10/12）= 9 类。弱档三类「部分覆盖」是覆盖态不是对照位证据，预检 ◐ 口径偏宽，具名订正建议：第二源具名前按 ✗/◐ 之间标「备料未具名」，不与强档同报。

## cross 翻格共用门（9 类同缺，承预检 G11）

1. **对账规则未逐类落**：实体/时间/地点对齐键、数值容差、分歧处置（谁为准/并列具名/停供）设计在、规则未落类。指挥官裁规则，六弟落类。
2. **独立性判据未落字**：第二源须非同源镜像、非同一上游转发（如 UNICEF 转发 UIS 面已判 NC 污染，教育类改 UIS 直采即此例）；判据先行，防镜像冒充交叉。
3. **无数据本体不可验**：cross 验 = 两源真数据对账，首抓保留域等掌舵人放行；放行前 9 类上限是「备料齐」，翻格数恒 0，不预支。
4. **异席抽验**：对账结果异席抽验才算翻格证据，施工席自报不算。

## 试点顺序建议（待指挥官定首类，不点名冒充已定）

health（8，三源具名最齐）→ cross_border_finance_debt（16，两源+世行许可已清）→ education（9，ISO3 已备但 SA/NC 面复杂）→ freedom+governance（6+17，一套方向对照规则）→ corporate_registry（18，等 bite 口径裁）→ 弱档三类先补第二源具名再排。一类 cross 齐先行试点、异席验收后再扩，不 9 类同开；且 cross 齐仍须 official+real-fetch 两锁同齐才谈点火（承点火顺序复核 3861b2c6）。

## 卡点具名（谁动一下）

1. 指挥官：对账规则裁定（G11）、Companies House bite 口径裁、弱档三类第二源定名、首试点类点名。
2. 掌舵人：首抓放行（保留域），未放行 cross 恒 0/19。
3. 六弟：裁后逐类规则落字、独立性判据落字、首抓后对账施工+异席抽验组织。

硬闸不变：sellable=0、charging=false、price=null、purchasable=false、supply_ready=false、三锁 0/19、商用双过 0。开关账 slot=S3。
