# Skill 进化第二轮：日常对账缺口修一处（S4，2026-12-25）

> James 令：先把 Skill 施工完、应用起来，进化才是一切效率。本轮只修日常对账已点名的一处缺口并实测，不自销账，待指挥官验收。

## 缺口（出处）

- `skill-daily2-20261225.md` 未藏弱点 4：语义路未通（embedding DEGRADED），同义改写词（如「拉客户」查获客）未测，关键词路大概率未命中。
- 修前实查（本席 grep）：「拉客户/找客户」在 derived22 keywords/aliases、concepts 同义桥、catalog trigger 中 **0 命中**；只有「获客」在 derived22/10b aliases 与 marketing-growth 目录卡命中。日常说法换个词即断路，属别名桥缺口，不是正本缺内容。

## 修法（只改编译/桥层，不改正本）

1. `wiki/derived22/10b-融合-营销增长.md` aliases 行：`获客, 营销` → `获客, 营销, 拉客户, 找客户, 拉新`（日常同义路由词，不冒充正本原词；改后 1082B，sha256 `f9939f0e…29da2`）。
2. `wiki/concepts/index.md` 新增 `[[获客]]` 桥行：别名 拉客户/找客户/拉新/营销 → grids/10b + marketing-growth 目录卡，明标 price=null 不自定价（改后 2573B，sha256 `5d0adca3…5b03`）。

## 实测（修后，同口径）

| 查询词 | 步1 derived keywords/aliases | concepts 桥 | 步2 正本 | 步数 | 判定 |
|---|---|---|---|---|---|
| 拉客户 | 10b 唯一命中 | 1 行 | grids/10b 914B sha256 `1aa5403e…a347` 对版，原词 0 处 | 2 | 别名桥命中 |
| 找客户 | 10b 唯一命中 | 1 行 | 同上对版 | 2 | 别名桥命中 |
| 拉新 | 10b 唯一命中 | 1 行 | 同上对版 | 2 | 别名桥命中 |
| 获客（对照） | 10b 唯一命中 | 1 行 | 同上对版 | 2 | 别名桥命中（原判定不变） |

- 修前：拉客户/找客户 0 命中（未命中）；修后：3/3 同义改写词 2 步直达专格，未命中 0，无指错格（均单格唯一）。
- `compile_preserve.py check derived22`：pages=23 both_lines=23 missing=0，exit 0——新别名在 aliases 行内，重编保留规矩覆盖。
- 正本未动：grids/10b 修前修后同为 914B、sha256 `1aa5403e8d25718561977769c34aef0069df2f64e3cd2379b03f0cf47b62a347`，与编译页 source_sha256 对版，stale 0。

## 诚实标注

- 别名桥是路由不是内容：「拉客户」原词不在正本，命中靠 aliases，如实标别名桥，不冒充强命中/语义命中；语义搜索仍未通（embedding DEGRADED）。
- 同义改写无穷尽，本轮只补获客一族 3 词；其它日常改写仍可能断路，靠日常对账逐件发现逐件补，不称根治。
- 只改编译/桥层，未改正本/catalog，未推仓，未碰 D1；交付走 hot_auto deliver 记账刷 hot，不自销账，待指挥官验收。真数未翻（delivered/chainClosed 不翻）。
