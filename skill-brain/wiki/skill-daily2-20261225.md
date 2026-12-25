# Skill 日常应用第二轮 10 题新词真查（S3，2026-12-25 19:44）

> James 令：先把 Skill 施工完、应用起来，进化才是一切效率。第一轮 10 题（双账/主席控线/三源/会员开关/采集/军师/头像/批准卡/双模式/进化）修后 2 步 10/10。本轮换 10 个新日常词真查，验 keywords/aliases 归属不是只对第一轮词调过。不自销账，待指挥官验收。

## 口径（与第一轮同口径）

- 步1 定位：`derived22/*.md` 的 `keywords:`/`aliases:` 行唯一命中专格（优先于摘要偶然命中）；旁路记 concepts 同义桥、catalog trigger/别名命中。
- 步2 正本：按编译页 `source_pointer` 打开正本，核 bytes/sha256 与编译页登记对版，查原词是否真在正本。
- 排除 chair-* 状态页；语义搜索未通（embedding DEGRADED），本查为关键词+索引路，不冒充语义命中。新词自拟非盲测，如实标。

## 逐题实数（脚本实算）

| # | 新词 | 步1 keywords/aliases 命中 | 旁路 | 步2 正本核对 | 步数 | 判定 |
|---|---|---|---|---|---|---|
| 1 | 开关词 | 01a keywords 唯一 | 无 | grids/01a 2772B sha256:3a543b13d284 对版，原词 1 处 | 2 | 强命中 |
| 2 | 醒来补捞 | 01a keywords 唯一 | 无 | grids/01a 2772B 对版，原词 1 处 | 2 | 强命中 |
| 3 | 驾驶舱 | 10a keywords 唯一 | catalog 3 卡含词（code-knowledge-graph/diagram-design/frontend-design-taste） | grids/10a 1052B sha256:1df4ed2ff53e 对版，原词 1 处 | 2 | 强命中（catalog 多卡靠专格优先判） |
| 4 | 去AI味 | 10c aliases 唯一 | 无 | grids/10c 853B sha256:4ccec41106ae 对版，原词 1 处 | 2 | 强命中 |
| 5 | 外部技能 | 10e keywords 唯一 | 无 | grids/10e 984B sha256:af1b303e6788 对版，原词 2 处 | 2 | 强命中 |
| 6 | 记忆编译 | 10h keywords+aliases 双行同格 | concepts 桥 1 | commander-323a9611/grids/10h 295B sha256:27dae8aea1c6 对版，原词 1 处 | 2 | 强命中（指针指指挥官镜像 295B 薄格，非本地 grids 正本，如实标） |
| 7 | 保留域 | 07 keywords 唯一 | concepts 会员桥行含子串 | grids/07 947B sha256:f7fded8aaff0 对版，原词 1 处 | 2 | 强命中 |
| 8 | 空槽 | 04a2 keywords+aliases 双行同格 | catalog immediate_implementation_dispatch 别名 | grids/04a2 3475B sha256:3f9b1e8a2460 对版，原词 6 处 | 2 | 强命中 |
| 9 | 拼凑融合 | 04a1b aliases 唯一 | 无 | grids/04a1b 1696B sha256:066ba3ddb834 对版，原词 1 处 | 2 | 强命中 |
| 10 | 获客 | 10b aliases 唯一 | catalog marketing-growth | grids/10b 914B sha256:1aa5403e8d25 对版，原词 0 处 | 2 | 别名桥命中（原词不在正本，靠 aliases 路由） |

## 汇总

- **2 步 10/10**，均值 2.00 步，未命中 0，3 步绕行 0。CMD325「找正本 ≤2 步」日常词口径第二轮新词同样 10/10。
- 强命中 9/10（原词真在正本）；别名桥 1/10（获客）。第一轮别名桥 2/10+弱 1/10，第二轮弱项更少。
- 步1 唯一性：10/10 均单格命中（记忆编译/空槽为同格双行），无指错格；驾驶舱 catalog 3 卡含词，靠「keywords 行优先」规矩判专格 10a，规矩不写死仍会靠人认（第一轮弱点照旧）。
- 10 个正本 bytes+sha256 逐件与编译页登记对版，stale 0。

## 未藏的弱点

1. 新词仍自拟非盲测，且多取自 keywords/aliases 已归属词表邻域，命中率偏乐观；真验证靠指挥官盲题/日常真查事后对账。
2. 获客原词不在正本，别名桥是路由不是内容；10b 正文若改名/拆格别名须同步维护。
3. 记忆编译指针指 commander-323a9611 镜像 295B 薄格，本地 grids 无 10h 正本；两席同版拉取对账前，指针口径与其它格不一致，如实标待合版收尾统一。
4. 语义路未通（embedding DEGRADED）；同义改写词（如「拉客户」查获客）本查未测，关键词路大概率未命中。

## 诚实标注

- 本席只真查产出本报告，未改正本/编译层/catalog/concepts，未推仓，未碰 D1。
- 交付走 hot_auto deliver 记账（append log + 重生 hot + verify 哈希链）；不自销账，待指挥官验收。真数未翻（delivered/chainClosed 不翻）。
