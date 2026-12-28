# licence13 B2/C2/D1 条件复核（2026-12-28 夜线，slot S3）

判定：B2/C2/D1 五件条件与正本逐行一致，**无一件可整源放行**；现状态全 hold、证据未落卡。本件只复核、**不签批**，签批落字归指挥官（CMD036 已裁：A 组 7 件签批、openalex hold、C 组不签维持 hold；B/D 本轮未落字）。`sellable=0`、`charging=false`、`price=null`、`purchasable=false`、三锁 0/19、商用双过 0 全行不变。待主席验收，不自销账。

## 依据与边界

- 正本：`mesh/design/prototypes-20261227/licence13-sign-20261227.md` B/C/D 逐源证据闸；签批准备表 `mesh/design/licence13-signing-prep-table-20261228.md`（main `25f1bf5e`）；A 组复核 `mesh/design/licence13-a8-review-20261228.md`（`dbcbfcd8`）。
- 本席亲跑（2026-12-28 夜）：判定脚本无参输出十三源全 hold——B2 `hold_evidence_missing`、C2 `hold_share_alike_open_derivative_unruled`、D1 `hold_whole_source_per_dataset_only`，sellable=0/ignited=0/registered=0，与正本口径一致。
- 仓内查证据字段（per_item_restriction_checked / public_file_route_declared / three_layer_labels_recorded / attribution_with_extract_date_recorded）：prototypes 外零命中，证据未落真卡属实。
- 官方许可原文未新核（承 12-26/27 逐源核正本），不升格、不替指挥官落字；签批≠可售≠点火，首抓/注册/收费另闸等掌舵人。

## B 组 · 有条件 2（签后 licence_face_signed_conditional_gate，整源不放行）

| 源 | 条件复核 | 签前证据（缺一 hold） | 风险 | 复核判定 |
|---|---|---|---|---|
| nasa-images-api | 主导任务数据 CC0、媒体一般无版权，一致；第三方件不随之授权 | per_item_restriction_checked、attribution_recorded | 中：逐 item 查 restriction 无标记才入；标识/人物/CSDA 停门 | 可签 conditional_gate，逐件闸须写进采集面，证据落卡后生效；整源永不 blanket |
| orcid-public-api | Public Data File CC0 商用过，一致；Public/Anonymous API 非商用 | public_file_route_declared、public_fields_only_declared | 中：入口面选错即违规；链接资源/商标不在 CC0 内；只入公开字段 | 可签 conditional_gate，钉死只走 Public Data File 路线，证据落卡后生效 |

## C 组 · share-alike 2（CMD036 已裁不签，维持 hold）

| 源 | 条件复核 | 证据 | 风险 | 复核判定 |
|---|---|---|---|---|
| openfoodfacts-api | 数据库 ODbL／单条 DbCL／产品图 CC BY-SA 三层，一致 | three_layer_labels_recorded | 高：share-alike 与闭源独占售卖冲突 | 不签。指挥官二选一未落字前按闭源售卖面排除停门外；另开开放衍生面 open_derivative_ready=0 未建 |
| unesco-uis-api | CC BY-SA 4.0 署名含提取日期，一致；教育类（第9类）官方源之一 | attribution_with_extract_date_recorded | 高：同上冲突；停门影响教育深看，靠世行 EdStats 面+UIS 头条/内部面 | 不签，同上二选一。注：214 卡 share_alike 共 3 含 OSM，同口径 |

## D 组 · 整源停 1（签了也停）

| 源 | 条件复核 | 风险 | 复核判定 |
|---|---|---|---|
| data-gov-mu-mauritius-open-data | 逐数据集 license_id 不一，一致；hold_whole_source_per_dataset_only 永不 blanket 放行 | 高：整源放行必误收未授权面 | 建议签「整源停」确认：逐数据集验 license_id 逐件入选，CC BY 面过、CC BY-SA 面只进开放衍生面、其余停 |

## 复核结论

- 五件条件无一与正本冲突，无新高风险面；共同卡点：B 证据未落卡、C 二选一未落字（CMD036 维持 hold）、D 整源停确认未落字。
- 下一步（指挥官落字后）：B 两件证据落卡+逐件/路线闸写进采集面；C 选①登记停门外、选②另开开放衍生面施工单；D 逐数据集入选另单。
- 签后仍不翻真数：sellable=0、三锁 0/19、未首抓未注册；点火等掌舵人放行。

## 边界

只读复核，未签批、未外联、未改真卡、未首抓、未注册、未付费、未部署。待主席验收，不自销账。
