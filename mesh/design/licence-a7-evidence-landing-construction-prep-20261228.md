# 许可 A7 证据落卡施工准备·含读卡喂判定（S6夜线补位，2026-12-28）

判定：待补——施工图已钉到逐卡 JSON 与读卡器规格，唯一操作人照此一单可落卡+接线+验收；本件只备施工，未改真卡。待主席验收，不自销账。`sellable=0`、`charging=false`、`price=null`、`purchasable=false`、三锁 0/19、商用双过 0 不变。

## 亲核现状（本轮实测）

- 真卡：主仓 `executor/semantic/*catalogue-card.json`，A7 七卡在位（census 1437B/geonames 1179B/ror 2472B/sec-edgar 830B/usgs 753B/wikidata 778B/worldbank 1449B），`sellable=0`、`price=null` 全对版；12 项证据字段七卡零命中、无 `licence_evidence` 子对象，`hold_evidence_missing` 属实。
- 判定脚本：`mesh/design/prototypes-20261227/scripts/licence13_sign.py`（10638B）`evaluate(signed_groups, evidence)` 入参判定、不读真卡，仓内无读卡调用方；`--selftest` 本轮亲跑 `pass=22 fail=0`；无参输出 13 源全 hold。只落卡不接线，复跑仍全 hold——本单把两步绑成一单。
- 签批依据：CMD20261228036 A 组 7 件签批、证据落卡后生效；openalex 三证据未齐 hold 不随组；C 组不签。证据内容口径承 `licence-a7-evidence-landing-prep-20261228.md` 12 项表，本件给可直接粘贴的落卡值。

## 一、落卡值（七卡各加 licence_evidence 子对象，共 12 项）

格式统一：每项值 = 字符串声明（非空、含下表关键词，读卡器逐项验关键词，空串/缺词不计证据，防只落键名刷绿）。既有字段一字不动，`sellable/price/deployed/flips*` 不动。

| 卡文件 | 字段 | 落卡字符串（原文粘贴） | 读卡器必验词 |
|---|---|---|---|
| census-catalogue-card.json | attribution_recorded | `Source: U.S. Census Bureau, Population Estimates Program (public domain, attribution requested); no identification/endorsement use` | Census Bureau + endorsement |
| 〃 | access_face_separated | `API key (api.census.gov) is access face only, recorded in auth field, separate from licence face; bulk CSV needs no key` | access face + separate |
| geonames-catalogue-card.json | attribution_recorded | `GeoNames geographical database, CC BY 4.0, attribution: GeoNames (https://www.geonames.org)` | GeoNames + CC BY 4.0 |
| 〃 | dump_route_declared | `route=dump (download.geonames.org); web service credits capped, premium face unread, stop` | route=dump + premium |
| ror-catalogue-card.json | attribution_recorded | `ROR registry CC0; location fields carry GeoNames CC BY 4.0 attribution; academic institutions only` | GeoNames + CC BY 4.0 |
| sec-edgar-catalogue-card.json | fair_access_declared | `fair access: max 10 requests/second` | 10 requests/second |
| 〃 | ua_declared | `descriptive User-Agent declared (no credential in UA); SEC seal/logo/artwork stop, not collected` | User-Agent + seal |
| usgs-catalogue-card.json | attribution_recorded | `Source: U.S. Geological Survey (USGS), public domain, attribution requested` | USGS |
| 〃 | per_dataset_metadata_checked | `per-dataset metadata checked before use; third-party imagery per item, stop if not USGS-authored` | per-dataset + third-party |
| wikidata-catalogue-card.json | structured_scope_declared | `structured data CC0 only; other-namespace text CC BY-SA not collected; media per file licence, stop by default` | structured + CC BY-SA + media |
| worldbank-catalogue-card.json | attribution_recorded | `Source: World Bank Open Data, CC BY 4.0, attribution per indicator metadata; no endorsement implied` | World Bank + CC BY 4.0 + endorsement |
| 〃 | per_indicator_note_checked | `third-party/microdata/custom indicators per item note check; ODbL face separate, not in this card` | per item + ODbL |

落卡手法（防整文件重排刷 diff）：文本插入——在卡 JSON 末尾闭合 `}` 前插入 `,\n "licence_evidence": {字段: 字符串, ...}`（openalex 卡是单行 JSON 不在本单，不碰）；插入后 `python3 -m json.tool` 逐卡验可解析；`git diff` 应只有新增行、零删除、零既有行改动，任一卡出现既有行变动即回退该卡重插。

## 二、读卡喂判定（新增一小脚本，不改判定正本）

新文件：`mesh/design/prototypes-20261227/scripts/licence13_read_cards.py`（与判定脚本同目录，import 同目录 `licence13_sign.evaluate`，判定正本零改动）。

规格钉死：

1. 扫 `executor/semantic/*catalogue-card.json`，兼容 `cards:[...]` 包裹式（arxiv/crossref）；按 `source_id` 建索引，重复 source_id 具名报错退出（不静默取首卡）。
2. 只取 13 候选源的卡；证据 = 卡内 `licence_evidence` 中值通过校验的字段名集合。校验：值须为非空字符串且含上表必验词（大小写不敏感）；不合格字段具名列入输出 `rejected_evidence`，不喂判定（fail-closed）。
3. 调用 `evaluate(signed_groups={"A"}, evidence=证据表)`——A 组签批依据 CMD036 写死在脚本注释；B/C/D 不传 signed（未签），openalex 证据三项卡面没有、自然 hold。
4. 输出 JSON：13 源 state/missing_evidence + rejected_evidence + sellable/charging/ignited/registered；退出码恒 0（判定结果看输出，不拿退出码冒充绿）。
5. 脚本内嵌自检 `--selftest`：临时目录造三卡（证据齐/空串/缺词）断言齐者进证据表、空串与缺词进 rejected、重复 source_id 报错；不联网、不写仓。

## 三、施工顺序与验收数（一单，唯一操作人）

1. 对仓头：plumbing 对 `origin/main`（本地 sb434 脏树不碰），七卡 blob 与本件字节数对版再动手，滚动先重对齐。
2. 落卡：七卡插入 licence_evidence 共 12 项 + 新增读卡脚本，单提交推仓，零删除。
3. 远端回读：七卡 blob 含 licence_evidence、12/12 字段齐；diff 只有新增。
4. 验收复跑（验收数钉死）：读卡脚本输出 A7 七件全 `licence_face_signed`；openalex `hold_evidence_missing` 缺三项具名；B2 `hold_evidence_missing`、C2 `hold_share_alike_open_derivative_unruled`、D1 `hold_whole_source_per_dataset_only` 不变；rejected_evidence 空；sellable=0/charging=false/ignited=0/registered=0。判定脚本 `--selftest` 仍 22/22。
5. 异席抽验 2 件：geonames 署名必带、ror 的 GeoNames 分面（防自验，抽验席≠施工席）。
6. 回滚：任一验收数不对，整提交 revert（单提交可整退），不带病留半套证据。

## 卡点具名

- 签批生效≠可售≠点火：落卡后 A7 只是许可面 signed，sellable/三锁/首抓/注册/收费各闸不变，等掌舵人/指挥官另令。
- openalex 三证据（card_note_updated/fetch_evidence/fulltext_split_declared）另件，不在本单；其卡面 licence 注仍是「per-work licence still to verify」，不随 A7 改。
- UA 串本体（含联系方式）不在卡面落值，只声明纪律——真 UA 在采集面配置时另定，不把联系方式写进目录卡。

边界：只写施工准备，未改真卡、未落证据、未签批、未外联、未首抓、未注册、未付费、未部署。待主席验收，不自销账。
