# 数据源分类异席复核（S6 · 2026-12-28）
判定：机器初分 low 14 + 争议 5 共 19 卡逐卡对真卡复核完。**未改真卡**；复核结论供指挥官落字 17 类闭集后单提交写卡。sellable=0、charging=false 不变，未点火未首抓，三锁 0/17 不变。
承：`datasource-classify-machine-draft-20261228.md`（213 行初分，high 199 / low 14，抽样主类错分 0/31）。
复核规矩：按实际抓的数据集分类，不按机构名分类；空 name 不等于不可核验，source_id+domain/country 三者对得上即核实。

## low 14 复核：14/14 分类成立，置信全升 high
| file | 初分 | 复核证据（真卡） | 结论 |
|---|---|---|---|
| crossref | 教育科研/GLOBAL/dataset | 卡为 `cards[0]` 包裹形，内层 source_id=`crossref-api`、name=Crossref REST API、学术元数据 | 成立升 high；写卡/导入器须先拆 cards 包裹，这也是登记 127 与单卡唯一 125 差 2 的来源之一 |
| datagovbi201 | 政府公共/BI/portal | source_id=data-gov-bi-burundi-open-data、domain=data.gov.bi、country=Burundi | 成立升 high |
| datagover | 政府公共/ER/portal | source_id=data-gov-er-eritrea-open-data | 成立升 high |
| datagover204 | 政府公共/ER/portal | 同上+domain=data.gov.er、country=Eritrea | 成立升 high |
| datagovet213 | 政府公共/ET/portal | source_id=data-gov-et-ethiopia-open-data、domain=data.gov.et | 成立升 high |
| datagovke197 | 政府公共/KE/portal | source_id=data-gov-ke-kenya-open-data、domain=data.gov.ke、country=Kenya | 成立升 high |
| datagovke207 | 政府公共/KE/portal | 同上 | 成立升 high |
| datagovls | 政府公共/LS/portal | source_id=data-gov-ls-lesotho-open-data、country=Lesotho | 成立升 high |
| datagovls187 | 政府公共/LS/portal | 同上 | 成立升 high |
| datagovmw | 政府公共/MW/portal | source_id=data-gov-mw-malawi-open-data、country=Malawi | 成立升 high |
| datagovmw184 | 政府公共/MW/portal | 同上 | 成立升 high |
| datagovss212 | 政府公共/SS/portal | source_id=data-gov-ss-south-sudan-open-data、domain=data.gov.ss、country=South Sudan | 成立升 high |
| datagovzm | 政府公共/ZM/portal | source_id=data-gov-zm-zambia-open-data、country=Zambia | 成立升 high |
| datagovzm182 | 政府公共/ZM/portal | 同上 | 成立升 high |
- 13 张门户卡 low 原因只是 name 空，source_id 国家码与 domain/country 互证，地理 ISO 码全对（BI/ER/ET/KE/LS/MW/SS/ZM）。
- 复核后置信：high 213 / low 0（初分表口径，写卡前仍须指挥官落字闭集）。

## 争议 5 复核：3 成立、2 改主类
| file | 初分主/次 | 实际数据集证据 | 复核结论 |
|---|---|---|---|
| eurostat | 经济财政/人口社会 | name 明示数据集 `demo_pjan`（1 月 1 日人口） | **改**：主=人口社会、次=经济财政；EU/indicator 不变 |
| owid | 人口社会/经济财政 | name 明示数据集 `share-electricity-renewables`（可再生能源电力占比） | **改**：主=能源、次=环境气候；GLOBAL/indicator 不变 |
| undata | 人口社会/经济财政 | SDG 序列 `SI_POV_DAY1`（贫困率） | 成立：主人口社会、次经济财政 |
| nasa | 文化图书/教育科研 | NASA Image and Video Library API（影像库） | 成立：主文化图书、次教育科研；US/dataset 不变 |
| hdx | 人道灾害/政府公共 | HDX Humanitarian Data Exchange CKAN package_search | 成立：主人道灾害、次政府公共；GLOBAL/portal 不变 |
- 改类影响主类分布：经济财政 8→7、人口社会 4→4（eurostat 进、owid 出）、能源 2→3，其余不变；总数仍 213。
- 教训入账：主题源按机构名初分会错，写卡校验须带数据集证据字段，异席复核抓出 2/5 争议即证。

## 下一步
指挥官落字 17 类闭集（含本复核 2 改类）→ 单提交写卡 category_primary/secondary+geo_code+level（crossref 先拆 cards）+adapter 闭集校验+复算回读（未分类 213→0 才关）。分类补齐不升 sellable，首抓/许可/付费保留域不变。
