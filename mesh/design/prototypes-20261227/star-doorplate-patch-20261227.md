# S5 星图门牌补丁（2026-12-27）

- 代码 `liudi-star-doorplate-patch-s5-1227`，begin ack 2026-12-27 07:46:43、taken 07:46:43 北京时间，真延迟 87.04 秒，latency_unknown=false，开工行 07:46:44。
- 判定：**本地副本补丁做成并实测过——五门牌注入后无 id 5→0、提前闭合两组删除+尾补闭合、守卫探针在补丁副本 pass；本体未改、冻结窗未放行不进窗，补丁供窗内唯一操作人施工**。不自销账，待指挥官验收。

## 实物

- 补丁脚本 `wiki/scripts/star_doorplate_patch.py`，sha256 `220620cb…20f7`（只读本体、只写 `wiki/star-patch-work/`）。
- 补丁副本 `wiki/star-patch-work/mothership-cockpit-slice.html` 7,522,489B，sha256 `47c9decd1e8990631dde81af2d938096cd3f73632d35cd66951af1135c119d45`。
- diff 摘要 `wiki/star-patch-work/patch-summary.json` 1,717B，sha256 `92f5563d…4bb4`（本体 7.5MB 不整包 diff，只记行号/标签/计数）。
- 守卫副本 `wiki/star-patch-work/chair-pre-append-guard.mjs` 3,823B，sha256 `7f1a0dde…451` 与本体同目录原件一致。

## diff 摘要（五行标签 + 两组闭合）

| 行 | 旧 | 新 |
|---|---|---|
| 157 | `<section class="stage" aria-label="星图指线">` | `<section id="star-map-zhixian" class="stage" aria-label="星图指线">` |
| 170 | `<section class="side" aria-label="语义搜索">` | `<section id="semantic-search" class="side" aria-label="语义搜索">` |
| 1019 | `<section>`（锚：最新架构图纸整合（CMD067）） | `<section id="latest-architecture-blueprint-cmd067">` |
| 1019 | `<section>`（锚：用户全程旅程） | `<section id="user-full-journey">` |
| 1019 | `<section>`（锚：开关族扩容六件） | `<section id="switch-family-expansion-six">` |

- 提前闭合删除两组：行 5333 `</body>\n</html>`（其后同行接 `argentojarosite-restoration-center` 节，无尾换行，15B）；行 6997–6998 `</body>\n</html>\n`（16B）。尾补 `</body>\n</html>\n`（16B）。
- 字节账：五门牌注入 +141B，闭合净 −15B，合并净 **+126B**，7,522,363→7,522,489B。与 star-freeze 内存模拟净 +127B 差 1B，差在第一组提前闭合无尾换行（实测 15B 非 16B）；入窗时以本单实测账为准，尾字节写法仍须唯一操作人钉死再对账。

## 验证真数（亲跑）

- 改前：section 开/闭 4,221/4,221，带 id 4,216，unique 4,216，重复 0，无 id 5；html 开/闭 1/2，body 开/闭 1/2，尾未闭合；sha256 `c6d680ad…da17`。
- 改后：section 开/闭 4,221/4,221，带 id **4,221（+5）**，unique **4,221**，重复 **0**，无 id **0**；html 开/闭 **1/1**，body 开/闭 **1/1**，尾闭合成立。
- 五候选 id 全文计数：原件各 0、补丁副本各 1，零碰撞。
- 守卫探针：补丁副本 `node chair-pre-append-guard.mjs star-doorplate-probe-20261227` → `{"pass":true,"problems":[]}` exit 0；原件同探针 → pass=false（premature-close html/body x2、content-after-html-close、tail-not-closed）exit 2，fail-closed 如实。
- 旁证：sb434 fetch 后 HEAD=origin/main=`0d530b94` 脏 0；triad all PASS；REFERENCE 24,659B 子弹头 grep 1（08:00 窗再核）。

## 窗内施工序（待指挥官两裁）

放行冻结窗+唯一操作人、五门牌裁名/布局补豁免两裁到后：快照本体核 sha `c6d680ad…da17` → 跑本脚本生成副本 → 副本计数/守卫探针复验（4,221/4,221/0/0、pass）→ 副本覆盖本体 → 星图索引重建分母切 4,221 覆盖重标 → 截图验收。任一步红快照整文件回滚。裁名变更则 +141B 账重算、脚本 DOORS 表同步改。

## 边界

只改本地副本：未改本体、未进冻结窗、未重建/换索引、未部署、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0，embedding 仍 DEGRADED。
