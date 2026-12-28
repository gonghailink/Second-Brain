# 许可13签批准备表（2026-12-28，slot S3）

判定：十三源**全未签、全 hold**，签批准备就绪只等指挥官逐组落字。本件只读整理逐件许可状态/风险/签批建议，**不签批、不外联、不首抓、不注册**。`sellable=0`、`charging=false`、`price=null`、`purchasable=false`、三锁 0/19、商用双过 0 全行不变。待主席验收，不自销账。

## 依据（承正本，不新核官方原文）

- 正本：`mesh/design/prototypes-20261227/licence13-sign-20261227.md`（十三源逐源证据闸 A8/B2/C2/D1）+ 判定脚本 `mesh/design/prototypes-20261227/scripts/licence13_sign.py`。
- 亲跑对版（2026-12-28 本席）：脚本自测 `pass=22 fail=0 candidates=13 groups=A8/B2/C2/D1 sellable=0 ignited=0 registered=0`；无参现状十三源全 hold（A/B 组 `hold_evidence_missing` 10、C 组 `hold_share_alike_open_derivative_unruled` 2、D 组 `hold_whole_source_per_dataset_only` 1）。
- 仓内查无签批落字：`mesh/events/2026/12/28/` 与 `mesh/design/`（prototypes 外）无 `licence_face_signed` 记录；三锁点火前置清单 G3 仍标「缺，待指挥官落字」。
- 口径：签批只过许可面一格（`licence_face_signed*`），签批≠可售≠点火；点火另须字段缺口补齐+三锁齐+掌舵人首装首抓放行。许可面证据未落卡前，签了也停在证据闸。

## 逐件表（状态 / 风险 / 签批建议）

风险分级：低=署名/分面义务可控；中=入口面选错即违规或逐件分流；高=与闭源售卖冲突或整源不可 blanket 放行。

### A 组 · 许可面过 8 —— 建议：可签（签后只到 licence_face_signed，证据落卡后生效）

| # | 源 | 许可面 | 现状态 | 风险 | 签批建议 |
|---|---|---|---|---|---|
| 1 | us-census-popest-bulk | public domain | hold_evidence_missing | 低：署名 requested；API 钥匙是访问面不混许可面；识别/背书停门 | 签。证据 attribution_recorded+access_face_separated 落卡 |
| 2 | geonames-countryinfo-dump | CC BY 4.0 | hold_evidence_missing | 低：署名必带；dump 为主，web service credits 限额、premium 未读停门 | 签。证据 attribution_recorded+dump_route_declared 落卡 |
| 3 | openalex-api | CC0（元数据） | hold_evidence_missing | 中：全文逐件许可分流（NC/ND/SA/bronze 停）；一应用一钥匙不 pooling；卡注过期 | 签，附条件：卡注更新+抓取证据+fulltext_split_declared 三证据先落卡 |
| 4 | ror-api-v2 | CC0（登记） | hold_evidence_missing | 低：位置字段带 GeoNames CC BY 4.0 署名；只学术机构 | 签。证据 attribution_recorded 落卡 |
| 5 | sec-edgar-api | public domain（US gov） | hold_evidence_missing | 低：政府/EDGAR 免费复用含商用；印章/标志/素材停门；≤10 请求/秒+描述性 UA | 签。证据 fair_access_declared+ua_declared 落卡 |
| 6 | usgs-earthquake-api | public domain | hold_evidence_missing | 低：USGS 自产自由使用请署名；逐数据集看元数据；第三方图逐件 | 签。证据 attribution_recorded+per_dataset_metadata_checked 落卡 |
| 7 | wikidata-api | CC0（结构化） | hold_evidence_missing | 低：只结构化面；其他命名空间文本 CC BY-SA 不采、媒体逐件 | 签。证据 structured_scope_declared 落卡 |
| 8 | worldbank-api | CC BY 4.0（自产） | hold_evidence_missing | 低：按元数据署名、不得暗示背书；第三方/微观/定制逐件；ODbL 面另走 | 签。证据 attribution_recorded+per_indicator_note_checked 落卡。注：教育类 EdStats 面同源，签批助第9类官方格备料，不等于锁齐 |

### B 组 · 有条件 2 —— 建议：签闸后入（整源不放行，逐件/入口面闸常开）

| # | 源 | 许可面 | 现状态 | 风险 | 签批建议 |
|---|---|---|---|---|---|
| 9 | nasa-images-api | 主导任务数据 CC0，媒体一般无版权 | hold_evidence_missing | 中：第三方件不随之授权；标识/人物/CSDA 停门；逐 item 查 restriction 无标记才入 | 签 conditional_gate。证据 per_item_restriction_checked+attribution_recorded 落卡，逐件闸写进采集面 |
| 10 | orcid-public-api | Public Data File CC0 商用过 | hold_evidence_missing | 中：Public/Anonymous API 非商用停门外，入口面选错即违规；链接资源/商标不在 CC0 内；只入公开字段 | 签 conditional_gate，钉死只走 Public Data File 路线。证据 public_file_route_declared+public_fields_only_declared 落卡 |

### C 组 · share-alike 2 —— 建议：暂缓签，先二选一落字（未落字按闭源售卖面排除停门外）

| # | 源 | 许可面 | 现状态 | 风险 | 签批建议 |
|---|---|---|---|---|---|
| 11 | openfoodfacts-api | 数据库 ODbL／单条 DbCL／产品图 CC BY-SA 三层 | hold_share_alike_open_derivative_unruled | 高：share-alike 与闭源独占售卖冲突；三层分标义务 | 不签整源。指挥官二选一：①闭源售卖面排除（默认停门外）；②另开同许可开放衍生面专收（open_derivative_ready=0 未建） |
| 12 | unesco-uis-api | CC BY-SA 4.0（署名含提取日期） | hold_share_alike_open_derivative_unruled | 高：同上冲突；且是教育类（第9类）官方源之一，停门影响教育深看 | 同上二选一。选①则教育类深看靠世行 EdStats 面+UIS 头条/内部面，售卖面不收 UIS 衍生 |

注：214 卡 share_alike 共 3（含 OSM），同口径适用，二选一落字一并覆盖。

### D 组 · 整源停 1 —— 建议：签整源停（确认永不 blanket 放行）

| # | 源 | 许可面 | 现状态 | 风险 | 签批建议 |
|---|---|---|---|---|---|
| 13 | data-gov-mu-mauritius-open-data | 逐数据集 license_id 不一 | hold_whole_source_per_dataset_only | 高：整源放行必误收未授权面 | 签「整源停」确认：逐数据集验 license_id 后逐件入选，CC BY 面过、CC BY-SA 面只进开放衍生面、其余停 |

## 签批顺序建议（指挥官落字后照此，不跳步）

1. A 组 8 件整组签许可面过 → 唯一操作人把证据字段落卡面（OpenAlex 卡注更新+抓取证据优先）单提交回读。
2. B 组 2 件签 conditional_gate → NASA 逐件闸、ORCID 路线钉死写进采集面后再谈入选。
3. C 组先二选一落字 → 选①维持停门外登记；选②另开开放衍生面施工单（不在本件范围）。
4. D 组签整源停确认 → 逐数据集入选流程另单。
5. 四组落字后仍：sellable=0、三锁 0/19、未首抓未注册；点火等掌舵人放行，首收/价格另闸。

## 边界

只读整理，未签批、未外联、未改真卡、未首抓、未注册、未付费、未部署；十三源状态以脚本亲跑输出为准，官方原文未新核（承 12-26/27 逐源核正本）。待主席验收，不自销账。
