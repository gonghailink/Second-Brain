# 真卡落点仓核查（S6夜线补位，2026-12-28）

判定：过（落点核实）/待补（证据落卡施工）——真卡就在主仓，不在别仓；A7 证据落卡施工可照此开工。待主席验收，不自销账。

## 落点实数（亲核）

- 仓：主仓 `gonghailink/Second-Brain`，路径 `executor/semantic/*catalogue-card.json`。
- 本地与远端 `origin/main` 对版：catalogue-card 文件 **214**，展开 **214 卡 / 127 源**（arxiv/crossref 两件 `cards:[...]` 包裹各 1 卡），与 duplicate49 逐源清单口径一致；214 件全部 git 入仓（`git ls-files` 计数 214），工作树该目录无脏件。
- A7 七件真卡逐件在位（远端 blob 已回读）：

| 源 | 卡文件 | 字节(本地) | sellable | price |
|---|---|---:|---:|---|
| us-census-popest-bulk | census-catalogue-card.json | 1437 | 0 | null |
| geonames-countryinfo-dump | geonames-catalogue-card.json | 1179 | 0 | null |
| ror-api-v2 | ror-catalogue-card.json | 2472 | 0 | null |
| sec-edgar-api | sec-edgar-catalogue-card.json | 830 | 0 | null |
| usgs-earthquake-api | usgs-catalogue-card.json | 753 | 0 | null |
| wikidata-api | wikidata-catalogue-card.json | 778 | 0 | null |
| worldbank-api | worldbank-catalogue-card.json | 1449 | 0 | null |

- openalex-api 卡亦在位（openalex-catalogue-card.json），三证据未齐维持 hold，不随 A7 落卡。

## 证据字段现状（缺口具名）

- 七卡现只有自由文本 `licence` 字段（如 geonames「CC BY 4.0 with attribution」、wikidata「CC0」），**12 项证据字段名（attribution_recorded 等）七卡全零命中**，无 `licence_evidence` 结构字段——`hold_evidence_missing` 属实，不是误报。
- 卡 schema 不统一：census/geonames/ror 用 `official_gate`+`evidence{}`+`flips`，sec-edgar/usgs/wikidata/worldbank 用 `official_door`+扁平计数字段。落卡建议统一新增 `licence_evidence:{字段:内容}` 子对象，不动既有字段，避免破坏导入器（`importCatalogueCards` 按 source_id 分组）。
- 判定脚本 `mesh/design/prototypes-20261227/scripts/licence13_sign.py` 的 `evaluate(evidence=...)` 是**入参判定，不读真卡**；仓内无调用方从卡面喂证据。只落卡不接线，脚本复跑仍全 hold——施工须含一小步：读卡脚本把七卡 `licence_evidence` 键喂入 evaluate(signed_groups={"A"})，输出 7 件 `licence_face_signed`、openalex 仍 hold 为验收数。

## 施工交接（唯一操作人照 licence-a7-evidence-landing-prep 表）

1. 七卡各加 `licence_evidence` 子对象共 12 项，内容照准备表逐项；sellable/price/deployed 不动。
2. 单提交推仓（plumbing 对 origin/main，防并行线滚动），远端回读七卡 blob。
3. 读卡喂判定脚本复跑验收；异席抽验 geonames 署名、ror 的 GeoNames 分面。
4. 签批生效≠可售≠点火：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、商用双过 0 不因落卡翻动；首抓/注册另闸。

边界：只核查落点，未改真卡、未落证据、未签批、未外联、未首抓、未部署。待主席验收，不自销账。
