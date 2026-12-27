# S5 星图索引重建样机（2026-12-27）

- 代码 `liudi-star-index-rebuild-s5-1227`，begin ack 2026-12-27 07:53:32、taken 07:53:32 北京时间，真延迟 61.75 秒，latency_unknown=false，开工行 07:53:34。
- 判定：**在补丁副本上重建样机索引建成并亲跑过——星数 4,221、缺口 0、覆盖率 100%，五门牌全入索引；productionReady=false，不顶替正式索引，本体未改**。不自销账，待指挥官验收。

## 实物

- 脚本 `wiki/scripts/star_index_rebuild.py` 6,872B，sha256 `f39fba87c63ac6ba65c77b182e3fcffecf20bfb27aab780cdf2ed21f9e344c12`（只读补丁副本、只写样机 json）。
- 样机索引 `wiki/star-index-proto-20261227.json` 576,433B，sha256 `95625e99e6f546248e0ecb590f65adc5b862aebc42e2910de2e098720cbe5b25`，builtAt 2026-12-27T07:56:32+08:00。
- 源补丁副本 `wiki/star-patch-work/mothership-cockpit-slice.html` 7,522,489B，sha256 `47c9decd1e8990631dde81af2d938096cd3f73632d35cd66951af1135c119d45`（与门牌补丁单登记一致）。

## 重建真数（亲跑）

- 提取口径：section id + 标题（节内首个 h2/h3，缺失回退 aria-label）；缺口=带 id section 未入索引数，覆盖率=星数/带 id section 数。
- section 标签 4,221、带 id 4,221、unique 4,221、无 id 0、重复 id 0。
- **三数：星数 4,221 / 缺口 0 / 覆盖率 100.0%**；titledCount 4,221，无标题 0。
- 五门牌全入索引且标题对版：`star-map-zhixian`「星图 · 指线」、`semantic-search`「语义搜索」、`latest-architecture-blueprint-cmd067`「最新架构图纸整合（CMD067）」、`user-full-journey`「用户全程旅程」、`switch-family-expansion-six`「开关族扩容六件」。
- 自测 `python3 scripts/star_index_rebuild.py --selftest` exit 0，**16/16**（h2/h3 标题、实体反转义、aria 回退、无 id 节、重复 id 检出、空输入不除零、无标题保留）；py_compile 过；重建命令 exit 0 输出三数与上一致；样机 json 独立回读复算 stars 4,221/unique 4,221/untitled 0。

## 与正式/候选对照（分母切补丁后 4,221）

| 索引 | 星数 | 对补丁副本缺星 | 幽灵 | 覆盖率 | productionReady |
|---|---|---|---|---|---|
| 样机（本单） | 4,221 | 0 | 0 | 100.0% | false |
| 正式 chair-star-index-2026-12-22 | 2,834 | 1,387 | 0 | 67.14% | false |
| 候选 chair-star-index-candidate-2026-12-22 | 3,543 | 678 | 0 | 83.94% | false |

- 旧口径正式缺 1,382/覆盖 67.22%、候选缺 673/覆盖 84.04% 的分母是补丁前带 id 4,216；五门牌注入后分母切 4,221，两版缺星各 +5、覆盖率重标如上，不混引。
- 正式/候选原件未动：466,849B sha 前16 `99808ce8193fa8b3`、588,230B sha 前16 `d8113d69d94b4c49`，与星图索引核登记一致；样机 `replacesCurrent=false`、`awaitingCommanderRelease=true`。
- 旁证：sb434 fetch 后 HEAD=origin/main=`0d530b94` 脏 0；triad all PASS；REFERENCE 24,659B 子弹头 grep 1、行126（08:00 窗再核）。

## 边界

只在补丁副本重建样机：未改本体、未进冻结窗、未换正式索引、未部署、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0，embedding 仍 DEGRADED。真落仍等指挥官两裁（放行冻结窗+唯一操作人、五门牌裁名/布局），窗内以本脚本同口径重建并截图验收。
