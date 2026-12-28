# 许可13全量复跑核查（2026-12-28 S6夜线补位）

判定：**过（复跑对版）/待补（6源仍hold，未签批未点火）**。A7 `licence_face_signed`，其余6源状态与CMD036签批口径逐件一致，无误翻、无rejected。

## 复跑口径（亲跑，远端正本）

- 脚本取远端 main 正本：`licence13_sign.py` 11,725B blob `b1f8ce1f`、`licence13_read_cards.py` 10,191B blob `bfd4fc9e`（本地 sb434 滞后：判定器10,638B、真卡 `licence_evidence` 0命中，未用本地旧版冒充）。
- 候选15卡取远端 `executor/semantic/*catalogue-card.json` 原文（13源，毛里求斯3卡）：census 1,774B/geonames 1,445B/ror 2,627B/sec-edgar 1,039B/usgs 1,019B/wikidata 950B/worldbank 1,738B/openalex 755B/nasa 796B/orcid 1,363B/openfoodfacts 1,132B/unesco 814B/datagovmu三卡1,201+1,130+1,139B。
- 三跑：判定器 `--selftest` pass=27、读卡器 `--selftest` pass=13、读卡器对15卡全量复跑；判定器无参（无签批无证据）对照13源全hold。

## 全量结果（13源）

| 组 | 源 | 状态 | 缺证据 |
|---|---|---|---|
| A | us-census-popest-bulk | licence_face_signed | — |
| A | geonames-countryinfo-dump | licence_face_signed | — |
| A | ror-api-v2 | licence_face_signed | — |
| A | sec-edgar-api | licence_face_signed | — |
| A | usgs-earthquake-api | licence_face_signed | — |
| A | wikidata-api | licence_face_signed | — |
| A | worldbank-api | licence_face_signed | — |
| A | openalex-api | hold_evidence_missing | card_note_updated/fetch_evidence/fulltext_split_declared |
| B | nasa-images-api | hold_evidence_missing | per_item_restriction_checked/attribution_recorded |
| B | orcid-public-api | hold_evidence_missing | public_file_route_declared/public_fields_only_declared |
| C | openfoodfacts-api | hold_share_alike_open_derivative_unruled | three_layer_labels_recorded |
| C | unesco-uis-api | hold_share_alike_open_derivative_unruled | attribution_with_extract_date_recorded |
| D | data-gov-mu-mauritius-open-data | hold_whole_source_per_dataset_only | per_dataset_license_id_verified |

计数：signed 7、hold_evidence_missing 3、hold_share_alike 2、hold_whole_source 1，合计13。`rejected_evidence={}`、`unsigned_sources=[openalex-api]`、`multi_card_sources={data-gov-mu:3}`、unknown三项全空。

## 核查结论

- CMD036只签A7口径守住：openalex证据未齐且在unsigned排除内，未随A组误翻；fail-open修复（必验词+unsigned）复跑有效。
- B2/C2/D1未签批状态不变，与B2/C2D1证据准备件的顺序钉死一致；证据落卡前不翻。
- 硬闸全程：sellable=0、charging=false、ignited=0、registered=0、13源ignition_ready全false。签批生效≠可售≠点火，首抓/注册/收费另闸。
- 下一步具名：指挥官签B组/C组share-alike裁定/D整源停落字/openalex单独签批，任一落字后照准备件顺序落证据复跑；未签零落卡。

不变：sellable=0、charging=false、price=null、purchasable=false、三锁0/19、商用双过0。未改卡、未落证据、未签批、未首抓、未注册、未外联。不自销账，待主席验收。
