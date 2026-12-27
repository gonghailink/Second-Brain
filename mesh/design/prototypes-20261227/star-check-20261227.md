# S3 星图核查（2026-12-27）

- 代码 `liudi-star-check-s3-1227`，begin ack 2026-12-27 13:24:00 北京时间、taken 13:24:01，延迟 19.94 秒，latency_unknown=false，开工行 13:24:03 落开关账（两行齐）。不自销账，待主席验收。不改本体。

## 判定

**星图 4,221 补丁副本亲核全对版；本体零漂移仍旧貌，正式索引未换、productionReady=false，真数未翻。冻结只差指挥官两裁。**

## 亲核真数（本单复算）

| 件 | 字节 | sha256 | 真数 |
|---|---|---|---|
| 本体 `goals/mothership-cockpit-development/files/mothership-cockpit-slice.html` | 7,522,363 | `c6d680adbc2f7e277353e72592f647cc3ac5138dc92ec29b25ff3a207b03da17` | section 4,221、闭合 4,221、带 id 4,216、unique 4,216、重复 0、无 id 5；html 开/闭 1/2、body 1/2；五门牌各 0 |
| 补丁副本 `wiki/star-patch-work/mothership-cockpit-slice.html` | 7,522,489 | `47c9decd1e8990631dde81af2d938096cd3f73632d35cd66951af1135c119d45` | section 4,221、闭合 4,221、带 id **4,221**、unique **4,221**、重复 0、无 id **0**；html/body 1/1；五门牌各 1 零碰撞；净 +126B |
| 样机索引 `wiki/star-index-proto-20261227.json` | 576,433 | `95625e99e6f546248e0ecb590f65adc5b862aebc42e2910de2e098720cbe5b25` | stars **4,221**、titled 4,221、缺口 0、覆盖率 100.0%；sourceSha256 与补丁副本对版；productionReady=false、replacesCurrent=false、awaitingCommanderRelease=true |
| 正式索引 chair-star-index-2026-12-22 | 466,849 | — | stars 2,834，对 4,221 缺 1,387、覆盖 67.14%，productionReady=false |
| 候选索引 candidate-2026-12-22 | 588,230 | — | stars 3,543，缺 678、覆盖 83.94%，productionReady=false |

- 五门牌：star-map-zhixian / semantic-search / latest-architecture-blueprint-cmd067 / user-full-journey / switch-family-expansion-six，本体各 0、补丁各 1。
- 亲跑：`star_index_rebuild.py --selftest` 16/16 exit 0；`star_code.py --selftest` 6/6 exit 0 sellable=0。
- 本体 sha 与今早登记逐字节对版零漂移，冻结窗外未被动过。

## 缺口谁动

1. 指挥官两裁：①放行冻结窗+点名唯一操作人；②五门牌裁名/布局豁免。改名须重算字节账、脚本 DOORS 表同步。
2. 窗内施工序已备：快照核 sha `c6d680ad…da17` → 跑补丁 → 副本计数复验（4,221/4,221/0/0）→ 覆盖本体 → 重建正式索引分母切 4,221 → 截图验收；任一步红整文件回滚。
3. productionReady 翻真只认窗内重建+截图回读，不认样机。

## 边界

只读亲核+落件：未改本体、未进冻结窗、未换正式索引、未部署、未推仓、未发信、未碰 D1/凭证、未删件；sellable=0、charging=false、true_number_flipped=false。交付行未投防重复登记，请主席整批推仓。
