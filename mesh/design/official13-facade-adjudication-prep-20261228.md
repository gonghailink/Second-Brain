# official 13 源门面裁定准备表（S3夜线补位，2026-12-28）

判定：待补——13 源逐件分类与推荐处置备齐，等指挥官批量裁定；本件不裁定、不改卡、不删卡。official_gate 冲突行内现置 null（field_conflicts 施工后 fail-closed），裁定前三锁 official 面不推进。

## 口径对平（亲跑真卡，只读）

- 真卡 214 文件展开 214 卡 / 127 源 / 49 多卡源，与 duplicate49 逐源清单对版。
- official 分歧两口径对平：逐源清单标 **18/49**（含「部分卡有值、部分卡缺值」）；field_conflicts 多值口径 **13/49**（非空值 >1 种）。差 5 源为单值+缺卡（附表），无门面冲突，不入裁定表。
- 13 源按分歧性质分四类：A 同址注记差 7、B 同 host 路径层级差 4、C host 变体 1、D 实质存在冲突 1。真正需要逐源判断的只有 D 类 1 源；A/B/C 可批量规则裁。

## A 类：同址注记差 7 源（URL 相同，仅括号注记不同）

| source_id | 卡数 | 共同门面 | 注记差 |
|---|---:|---|---|
| data-gov-ao-angola-open-data | 3 | https://data.gov.ao/api/3/action/package_search?rows=5 | 首卡带「无公开记录称其为活门户」注记，余卡裸 URL |
| data-gov-eg-national-open-data-portal | 3 | https://data.gov.eg/api/3/action/package_search?rows=5 | 首卡带政策指定注记，余卡裸 URL |
| data-gov-gh-package-list | 2 | https://data.gov.gh/api/3/action/package_list | 首卡带 package_search 非 JSON、/data.json 注记 |
| data-gov-gw-guinea-bissau-open-data | 2 | https://data.gov.gw/ | 两卡均带「无公开记录」注记，措辞微差 |
| data-gov-ke-kenya-open-data | 6 | https://opendata.go.ke/ ArcGIS Hub items API | 注记措辞差；3 卡缺值 |
| data-gov-mu-mauritius-open-data | 3 | https://data.govmu.org/api/3/action/package_search?rows=5 | 注记差（data.gov.mu 探测次数 7/8） |
| data-gov-rw-rwanda-data-sharing-platform | 5 | https://api.data.gov.rw/api/v1/datasets/public?limit=5&page=1 | 首卡带 401/JS shell 注记，余卡裸 URL |

推荐批量裁：official_gate 统一只存裸门面 URL，注记迁 evidence/note 面（不丢证据）；归一后 A 类 7 源冲突清零。注意 AO/GW 注记含「门户存在未证实」，归一不等于 official 锁通过，三锁仍逐源核。

## B 类：同 host 路径层级差 4 源（根路径 vs API 路径）

| source_id | 卡数 | 门面两值 | 推荐 |
|---|---:|---|---|
| data-gov-sn-senegal-open-data | 2 | /api/3/action/package_search?rows=5 vs / | official_gate 取 API 路径，根路径记 portal 面 |
| data-gov-sz-eswatini-open-data | 2 | / vs /api/3/action/package_search?rows=5 | 同上 |
| data-gov-td-chad-open-data | 2 | / vs /api/3/action/package_search?rows=5 | 同上 |
| data-gov-tn-tunisia-open-data | 3 | /fr/api/3/action/package_search?rows=5 vs /api/3/action/package_search?rows=5 | 取无语言前缀 API 路径；1 卡缺值。裁前建议只读探活两路径确认同响应（未探，不预断） |

## C 类：host 变体 1 源

| source_id | 卡数 | 门面两值 | 推荐 |
|---|---:|---|---|
| data-gov-et-ethiopia-open-data | 5 | https://www.data.gov.et（1卡）vs https://data.gov.et（3卡，注记措辞再分两版）；1卡缺值 | 取多数裸域 data.gov.et + API 路径；裁前只读核 www 是否重定向裸域，未核不预断 |

## D 类：实质存在冲突 1 源（必须逐源裁）

| source_id | 卡数 | 冲突 | 推荐 |
|---|---:|---|---|
| data-gov-gm-gambia-open-data | 2 | 卡1「none established——政府开放数据战略 2024-2027 明言尚无政府开放数据门户，GBoS 统计面不冒充」vs 卡2 https://data.gov.gm/（SPA shell，CKAN 路径同返 HTML 非 JSON） | fail-closed 维持 official_gate=null、具名 hold；以战略原文为准，data.gov.gm 未证实为数据门面前不立门面，GBoS 不冒充。待门户实证或战略更新再裁 |

## 附表：单值+缺卡 5 源（无冲突，不入裁定）

data-gov-mr-mauritania-open-data（https://data.gov.mr/，1/2 卡有值）、data-gov-na-namibia-open-data（https://data.gov.na/，1/2）、data-gov-ng-open-data-portal（data.gov.ng API，1/2）、data-gov-ss-south-sudan-open-data（https://data.gov.ss/，1/4）、data-gov-tz-tanzania-open-data（opendata.go.tz API，4/5）。账核 firstClean 已取单值，无静默代表风险；补齐缺卡值属卡面卫生，另单。

## 裁定后验收数（指挥官裁后施工亲跑）

1. A7+B4+C1 归一后 field_conflicts official_gate 冲突 13→1（仅 GM hold 具名），行内 official_gate 非 null 12 源与裁定表逐件对版。
2. 注记迁移零丢失：A 类注记原文在 evidence/note 面可回读，diff 只增不删证据。
3. 无冲突源字段 diff=0；sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、商用双过 0 不变；归一不翻 official 锁。

卡点：批量规则（A/B/C）与 GM hold 请指挥官一并裁；TN/ET 探活在裁定单内授权只读执行。未改卡、未删卡、未首抓、未部署。待主席验收，不自销账。
