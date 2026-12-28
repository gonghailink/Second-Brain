# licence13 A组8件逐件复核（2026-12-28，slot S3）

判定：A组8件许可面复核与正本一致，**7件可签、1件附条件可签（openalex）**；八件现状态全 `hold_evidence_missing`，证据未落卡。本件只复核、**不签批**，签批落字归指挥官。`sellable=0`、`charging=false`、`price=null`、`purchasable=false`、三锁 0/19、商用双过 0 全行不变。待主席验收，不自销账。

## 依据与边界

- 正本：`mesh/design/prototypes-20261227/licence13-sign-20261227.md` A组逐源证据闸；签批准备表 `mesh/design/licence13-signing-prep-table-20261228.md`（main `25f1bf5e`）。
- 本席复核动作：逐件对许可面/签前证据/义务分面三列与准备表逐行比对；仓内查证据字段落卡记录——八源 id 在仓内命中仅判定脚本、正本与分类草稿等设计件，未见证据字段（attribution_recorded 等）落真卡记录，与「证据未落卡、全 hold」口径一致。
- 官方许可原文未新核（承 12-26/27 逐源核正本），不升格、不替指挥官落字；签批≠可售≠点火，首抓/注册/收费另闸等掌舵人。

## 逐件复核

| # | 源 | 许可面复核 | 签前证据（缺一 hold） | 风险/分面义务 | 复核判定 |
|---|---|---|---|---|---|
| 1 | us-census-popest-bulk | public domain，一致 | attribution_recorded、access_face_separated | 低。署名 requested；API 钥匙属访问面不混许可面；识别/背书停门 | 可签，证据两件落卡后生效 |
| 2 | geonames-countryinfo-dump | CC BY 4.0，一致 | attribution_recorded、dump_route_declared | 低。署名必带；dump 为主，web service credits 限额、premium 未读停门 | 可签，证据两件落卡后生效 |
| 3 | openalex-api | CC0（仅元数据），一致 | card_note_updated、fetch_evidence、fulltext_split_declared | 中。全文逐件许可分流，NC/ND/SA/bronze 停；一应用一钥匙不 pooling；卡注过期 | 附条件可签：三证据先落卡，尤其卡注更新+抓取证据，未齐不生效 |
| 4 | ror-api-v2 | CC0（登记），一致 | attribution_recorded | 低。位置字段含 GeoNames CC BY 4.0 署名义务须随面带；只学术机构 | 可签，署名证据落卡须含 GeoNames 分面 |
| 5 | sec-edgar-api | public domain（US gov），一致 | fair_access_declared、ua_declared | 低。政府/EDGAR 免费复用含商用；印章/标志/素材停门；≤10 请求/秒+描述性 UA 属访问纪律 | 可签，证据两件落卡后生效 |
| 6 | usgs-earthquake-api | public domain，一致 | attribution_recorded、per_dataset_metadata_checked | 低。USGS 自产自由使用请署名；逐数据集看元数据；第三方图逐件 | 可签，证据两件落卡后生效 |
| 7 | wikidata-api | CC0（结构化），一致 | structured_scope_declared | 低。只结构化面；其他命名空间文本 CC BY-SA 不采、媒体逐件，范围声明即闸 | 可签，范围声明落卡后生效 |
| 8 | worldbank-api | CC BY 4.0（自产），一致 | attribution_recorded、per_indicator_note_checked | 低。按元数据署名、不得暗示背书；第三方/微观/定制逐件；ODbL 面另走 | 可签，证据两件落卡后生效；助教育类官方格备料≠锁齐 |

## 复核结论

- 八件许可面无一与正本冲突，无新发现的高风险面；风险排序 openalex（中）> 其余七件（低）。
- 共同卡点只有一个：证据字段未落卡。指挥官整组落字后，唯一操作人按上表逐件落证据、单提交回读，状态才到 `licence_face_signed`；openalex 三证据未齐前单独保持 hold，不随整组生效。
- 签后仍不翻真数：sellable=0、三锁 0/19、未首抓未注册；点火等掌舵人放行。

## 边界

只读复核，未签批、未外联、未改真卡、未首抓、未注册、未付费、未部署。待主席验收，不自销账。
