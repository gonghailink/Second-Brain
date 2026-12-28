# 许可 A7 异席抽验·geonames / ror（S6夜线补位，2026-12-28）

判定：过（卡面抽验 2/2）——抽验席≠施工席，本席未参与 A7 落卡施工（施工提交 `2b87dd87`），本轮独立亲读远端 main `a3e6e869` 两卡原文 + 读卡器必验词表逐项对版。待主席验收，不自销账。`sellable=0`、`charging=false`、`price=null`、`purchasable=false`、三锁 0/19、商用双过 0 不变；签批生效≠可售≠点火。

## 抽验方法（防自验）

- 只读远端：GitHub 接口亲读 `executor/semantic/geonames-catalogue-card.json`（blob `ec11b764`）、`ror-catalogue-card.json`（blob `1345d624`）、`mesh/design/prototypes-20261227/scripts/licence13_read_cards.py`（blob `8d43abf5`），均在 main `a3e6e869`；本地脏树未碰、未改卡、未外联、未首抓、未注册。
- 对照正本：施工准备件 `licence-a7-evidence-landing-construction-prep-20261228.md` 落卡字符串表 + 读卡器 `REQUIRED_KEYWORDS` 必验词，逐字/逐词核，不采信施工席自报结论。

## 1. geonames（source_id=geonames-countryinfo-dump）——过

- `licence` 面：`GeoNames geographical database CC BY 4.0 with attribution`，与证据面一致，无 CC0 误标。
- `licence_evidence.attribution_recorded` 原文：`GeoNames geographical database, CC BY 4.0, attribution: GeoNames (https://www.geonames.org)`——署名主体 GeoNames + 许可名 CC BY 4.0 + 官方链接三件齐，必验词 `GeoNames`/`CC BY 4.0` 全命中；与准备件落卡字符串逐字一致。
- `licence_evidence.dump_route_declared` 原文：`route=dump (download.geonames.org); web service credits capped, premium face unread, stop`——必验词 `route=dump`/`premium` 全命中；与卡面 `official_gate`/`auth` 自洽（dump 免账号、web service 需 username 未注册 reserved），未把付费/premium 面写成可用。
- 硬闸：`sellable=0`、`price=null`、`flips=false`、`deployed=false` 全对版。

## 2. ror（source_id=ror-api-v2）——过

- `licence` 面：`ROR data released under CC0 1.0 Universal (public domain dedication) per ROR; attribution retained in card`——本体 CC0 声明未被证据面改写。
- `licence_evidence.attribution_recorded` 原文：`ROR registry CC0; location fields carry GeoNames CC BY 4.0 attribution; academic institutions only`——GeoNames 分面具名且范围限定 `location fields`（未把 CC BY 4.0 扩大到 ROR 本体、也未把 CC0 扩大到位置字段），必验词 `GeoNames`/`CC BY 4.0` 全命中；与准备件落卡字符串逐字一致。
- 范围闸 `academic institutions only` 在证据面留痕，与 A8 复核口径一致。
- 硬闸：`sellable=0`、`price=null`、`flips=false`、`deployed=false` 全对版。

## 读卡器接线抽核（两件相关面）

- `REQUIRED_KEYWORDS` 中 geonames 两字段、ror 一字段的必验词与准备件表逐项一致；校验为非空字符串 + 必验词全含（大小写不敏感），不合格进 `rejected_evidence` 不喂判定，空串/缺词刷绿路径已堵（selftest 三卡断言覆盖 geonames 空串、ror 缺词两例）。
- 两卡证据值均满足必验词，按读卡器口径应进证据表；施工席自报 A7 全 `licence_face_signed`、rejected 空，与本席卡面亲核不冲突（全量 13 源复跑不在本抽验范围，不冒充已复跑）。

## 边界与遗留（具名，不扩大结论）

- 本抽验只证卡面证据落字与必验词对版；下游供给面是否真带 GeoNames 署名传播（attribution 随数据出仓）未在本单核，属供给面接线验收，不因卡面 signed 自动成立。
- ror 位置字段的 GeoNames 署名同样待供给面传播核；卡面已具名分面，传播未核前不称商用面闭合。
- openalex/B2/C2/D1 状态未抽，不在本件结论内。

边界：只读抽验 + 本件落仓，未改真卡、未签批、未外联、未首抓、未注册、未付费、未部署。待主席验收，不自销账。
