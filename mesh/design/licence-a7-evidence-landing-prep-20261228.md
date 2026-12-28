# 许可 A7 证据落卡准备表（2026-12-28，slot S6）

判定：待补——指挥官 CMD20261228036 已签批 A 组 7 件，**证据落卡后生效**；本表把 7 件共 12 项证据逐项钉死落卡内容与验收法，唯一操作人照表施工即可。现状态仍全 `hold_evidence_missing`，证据未落卡不生效。`sellable=0`、`charging=false`、`price=null`、`purchasable=false`、三锁 0/19、商用双过 0 不变。待主席验收，不自销账。

## 依据

- 签批：CMD20261228036 五裁定之二——许可 A 组 7 件签批落字、证据落卡后生效；openalex 三证据未齐 hold（不在本表）；C 组 2 件 share-alike 不签维持 hold。
- 证据闸正本：`mesh/design/prototypes-20261227/licence13-sign-20261227.md` A 组表；逐件复核 `licence13-a8-review-20261228.md`（7 可签低风险、openalex 中风险附条件）。
- 本表只备施工，不落卡、不签批、不外联、不首抓、不注册。

## 逐件落卡表（7 件 12 项证据）

| # | 源 | 许可面 | 证据字段 | 落卡内容（写什么） | 验收（怎么验） |
|---|---|---|---|---|---|
| 1 | us-census-popest-bulk | public domain | attribution_recorded | 署名串原文（requested 口径）+ 识别/背书停门注 | 卡面署名串非空且含停门注 |
| 1 | 〃 | 〃 | access_face_separated | 声明 API 钥匙属访问面、与许可面分列两字段 | 两字段独立存在、不混写 |
| 2 | geonames-countryinfo-dump | CC BY 4.0 | attribution_recorded | CC BY 4.0 署名串（必带） | 署名串含 GeoNames + CC BY 4.0 |
| 2 | 〃 | 〃 | dump_route_declared | 声明 dump 为主路线；web service credits 限额、premium 未读停门 | 路线字段=dump 且停门注在 |
| 3 | ror-api-v2 | CC0（登记） | attribution_recorded | 署名须含 GeoNames CC BY 4.0 分面（位置字段）+ 只学术机构注 | 署名串含 GeoNames 分面 |
| 4 | sec-edgar-api | public domain | fair_access_declared | 声明 ≤10 请求/秒访问纪律 | 限速值落卡且 ≤10 |
| 4 | 〃 | 〃 | ua_declared | 描述性 UA 串（不含凭证）+ 印章/标志/素材停门注 | UA 串非空、停门注在 |
| 5 | usgs-earthquake-api | public domain | attribution_recorded | USGS 署名串（请署名口径） | 署名串非空 |
| 5 | 〃 | 〃 | per_dataset_metadata_checked | 声明逐数据集查元数据、第三方图逐件停门 | 声明字段在且含第三方注 |
| 6 | wikidata-api | CC0（结构化） | structured_scope_declared | 声明只采结构化面；其他命名空间文本 CC BY-SA 不采、媒体逐件 | 范围声明含两停门 |
| 7 | worldbank-api | CC BY 4.0（自产） | attribution_recorded | 按元数据署名串 + 不得暗示背书注 | 署名串含不背书注 |
| 7 | 〃 | 〃 | per_indicator_note_checked | 声明第三方/微观/定制逐件、ODbL 面另走 | 声明字段在且含 ODbL 注 |

## 施工顺序与验收数

1. 唯一操作人按上表逐件落 12 项证据到真卡（卡仓位置以目录卡正本为准，本表不指定仓——主仓内未见真卡落点，施工前先对卡仓头）。
2. 单提交推仓，远端回读：7 卡证据字段齐 12/12、缺一仍 hold 并点名。
3. 判定脚本复跑：7 件状态 `hold_evidence_missing` → `licence_face_signed`；openalex 仍 hold 不随组生效；sellable 恒 0。
4. 异席抽验 2 件（建议 geonames 署名必带、ror 的 GeoNames 分面）防自验。

## 卡点具名

- 真卡落点仓/文件未在本表核实（主仓只有设计件与判定脚本），施工第一步先对卡仓，找不到报主席不猜。
- 签批生效≠可售≠点火：首抓/注册/收费另闸等掌舵人；三锁 0/19 不因落卡翻动。
- openalex 三证据（卡注更新/抓取证据/全文分流声明）另件，不在本表施工范围。

边界：只写准备表，未落卡、未改真卡、未外联、未首抓、未注册、未付费、未部署。待主席验收，不自销账。
