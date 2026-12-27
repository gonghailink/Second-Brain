# 许可十三签批准备（S6 · liudi-licence13-sign-s6-1227）

判定：十三源签批判定脚本建成并亲跑自测 22/22；逐源证据闸齐（A 过 8／B 条件 2／C 同享 2／D 停 1），签批≠可售≠点火，首装首抓须 James 放行。本席不自签、不点火、不注册，sellable=0、charging=false、ignited=0、registered=0，待指挥官逐组落字验收，不自销账。

- begin ack 2026-12-27 08:36:11、taken 08:36:13 北京时间，真延迟 27.3 秒，latency_unknown=false，开工行 08:36:14。
- 仓头亲核：sb434 fetch 后 HEAD=origin/main=`914ffaf2`，工作树干净，与派单仓头一致。旁证 triad all PASS，REFERENCE 24,699B 子弹头 grep 1。
- 承既有口径（`license-candidate-20261226.md` 逐源核、`license13-20261226.md` 裁单、`license-sum2-20261227.md` 分面细化 13/13），本件不新核官方原文、不升格、不替指挥官落字；旧闸 `license13.py --selftest`、`license_candidate.py --selftest` 亲跑 exit 0 对版。

## 实物

- 判定脚本 `wiki/scripts/licence13_sign.py` 10,638B，sha256 `f0155c62…be51b`；py_compile 过，`--selftest` exit 0：`selftest ok pass=22 fail=0 candidates=13 groups=A8/B2/C2/D1 sellable=0 ignited=0 registered=0`。无参运行输出十三源现状状态（全 hold，未签无一源过门）。

## 逐源证据闸（签前证据缺一即 hold 并点名）

### A 组 · 许可面过 8（签后只到 licence_face_signed）

| 源 | 许可面 | 签前证据 | 义务/分面 |
|---|---|---|---|
| us-census-popest-bulk | public domain | attribution_recorded、access_face_separated | 署名 requested；API 钥匙是访问面不混许可面；识别/背书停门 |
| geonames-countryinfo-dump | CC BY 4.0 | attribution_recorded、dump_route_declared | 署名必带；dump 为主、web service credits 限额、premium 未读停门 |
| openalex-api | CC0（元数据） | card_note_updated、fetch_evidence、fulltext_split_declared | 全文逐件许可分流（NC/ND/SA/bronze 停）；一应用一钥匙不 pooling；卡注过期须更新、抓取证据另补 |
| ror-api-v2 | CC0（登记） | attribution_recorded | 位置字段带 GeoNames CC BY 4.0 署名；只学术机构 |
| sec-edgar-api | public domain（US gov） | fair_access_declared、ua_declared | 政府/EDGAR 免费复用含商用；印章/标志/素材停门；≤10 请求/秒、描述性 UA |
| usgs-earthquake-api | public domain | attribution_recorded、per_dataset_metadata_checked | USGS 自产自由使用请署名；逐数据集看元数据；第三方图逐件 |
| wikidata-api | CC0（结构化） | structured_scope_declared | 只结构化面；其他命名空间文本 CC BY-SA 不采、媒体逐件 |
| worldbank-api | CC BY 4.0（自产） | attribution_recorded、per_indicator_note_checked | 按元数据署名、不得暗示背书；第三方/微观/定制逐件；ODbL 面另走 |

### B 组 · 有条件 2（签后 licence_face_signed_conditional_gate，整源不放行）

- nasa-images-api：证据 per_item_restriction_checked + attribution_recorded；主导任务数据 CC0，媒体一般无版权但第三方件不随之授权，标识/人物/CSDA 停门，逐 item 查 restriction 无标记才入。
- orcid-public-api：证据 public_file_route_declared + public_fields_only_declared；Public Data File CC0 商用过，Public/Anonymous API 非商用停门外（入口面选错即违规，自测覆盖缺 route 证据不放行），链接资源/商标不在 CC0 内、只入公开字段。

### C 组 · share-alike 2（开放衍生面未落字一律 hold_share_alike_open_derivative_unruled）

- openfoodfacts-api：证据 three_layer_labels_recorded；数据库 ODbL／单条 DbCL／产品图 CC BY-SA 三层分标，闭源独占售卖冲突。
- unesco-uis-api：证据 attribution_with_extract_date_recorded；CC BY-SA 4.0 署名含提取日期，闭源独占售卖冲突。
- 指挥官二选一落字后才可能到 licence_face_signed_open_derivative_only：①闭源售卖面排除（未落字前按此停门外）；②另开同许可开放衍生面专收（骨架已备、open_derivative_ready=0）。214 卡 share_alike 共 3 含 OSM，同口径适用。

### D 组 · 整源停 1（签了也停）

- data-gov-mu-mauritius-open-data：hold_whole_source_per_dataset_only 永不 blanket 放行；逐数据集验 license_id 后逐件入选，CC BY 面过、CC BY-SA 面只进开放衍生面、其余面停。自测覆盖：四组全签+证据全齐+下游全开，D 仍 hold、ignition_ready=false。

## 签批≠可售≠点火（脚本硬闸）

1. 签批只过许可面一格：A/B/C 签后状态只到 licence_face_signed*，sellable 恒 0（法律门＋首收价格 James 裁不在本闸内）、charging=false。
2. ignition_ready 须四件齐：许可面签批＋字段缺口补齐＋三源三角锁齐（现 0/17）＋James 首装首抓放行；缺任一即 false，自测逐件覆盖。即使 ignition_ready=true，本脚本 ignited/registered 恒 0——只准备不点火，点火另令。
3. 未知源/未知组点名 fail-closed（unknown_sources/unknown_groups），不静默放行；证据缺件逐源点名 missing_evidence。
4. 现状真数：十三源未签、证据未落卡，sellable=0、registered=0、商用双过 0、三锁齐 0/17；目录 214 卡/127 源、adapted_valid_bite_ok=1（IRENA 许可 conditional_unverified 非可售）、bite_ok=162/mismatch=1（承汇总二口径，本件未复算真卡）。

## 下一步（待指挥官）

逐组落字（A 签许可面过／B 签闸后入／C 二选一／D 签整源停）后，唯一操作人把证据字段落卡面（OpenAlex 卡注更新＋抓取证据、NASA/ORCID 两旗、OFF 三层标）单提交回读，再谈字段缺口与三锁；首装首抓、注册、sellable 开关、收费均另闸等 James。

边界：只建本地判定脚本＋写件，未自签、未改仓内真卡、未改适配层、未推仓、未发信、未下载数据、未调用 API、未点火、未首抓、未注册、未付费、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED（本件不依赖向量）。
