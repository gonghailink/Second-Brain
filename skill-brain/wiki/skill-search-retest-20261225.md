# Skill 搜索 10 题复测（S5 总验，2026-12-25 19:41）

> James 令：先把 Skill 施工完、应用起来，进化才是一切效率。本席独立机械复测，不抄 S3 keywords 报告结论：脚本逐题 grep 定位层 + 打开正本核 bytes/sha256/原词。不自销账，待指挥官验收。

## 口径（与修前 S3 搜索报告同口径）

- 步1 定位：wiki 内定位层命中——`derived22/*.md` 的 `keywords:`/`aliases:` 行（专格唯一归属，优先于摘要偶然命中）、`concepts/index.md` 同义桥、`catalog-15skills.jsonl` trigger/日常别名。
- 步2 正本：按编译页 `source_pointer`、别名直指或目录卡 `pointer` 打开正本，核 bytes/sha256 与 manifest 对版，并查原词是否真在正本。
- 排除 chair-* 状态页与 commander 镜像；语义搜索未通（embedding DEGRADED），本复测为关键词+索引路，不冒充语义命中。
- 修前基线（S3 `skill-search-apply-20261225.md`）：2 步直达 4/10、3 步绕行 5/10、未命中 1/10（批准卡），9 题均值 ≈2.56 步。

## 逐题复测实数（脚本实算）

| # | 题 | 步1 keywords/aliases 唯一命中 | 旁路命中（concepts/catalog/摘要） | 步2 正本核对 | 步数 | 判定 |
|---|---|---|---|---|---|---|
| 1 | 双账 | 04b keywords | concepts 1；摘要另 3 页偶然命中 | grids/04b 2142B sha256:7cbc53293387 对版，原词 4 处 | 2 | 强命中 |
| 2 | 主席控线 | 04c1 aliases | concepts 控线桥 1；catalog immediate_implementation_dispatch 别名 | grids/04c1 2823B sha256:ef1c26082047 对版，原词 0 处 | 2 | 命中（别名桥） |
| 3 | 三源 | 01b keywords | concepts 1；摘要 06 另 1 页 | grids/01b 2289B sha256:d2e38817ac99 对版，原词 1 处 | 2 | 强命中（专格纠正，修前指 06） |
| 4 | 会员开关 | 10a aliases | concepts 会员桥 1 | grids/10a 1052B sha256:1df4ed2ff53e 对版，原词 0 处 | 2 | 弱命中（无会员专格，如实标） |
| 5 | 采集 | 01b keywords | concepts 三源行含「采集源」子串；catalog 2 卡；摘要 04c2 另 1 页 | grids/01b 2289B 对版，原词 1 处 | 2 | 强命中（不再指错 04c2） |
| 6 | 军师 | 01b keywords | concepts 1；catalog marketing-growth 1 | grids/01b 2289B 对版，原词 2 处 | 2 | 强命中（不再偏营销面） |
| 7 | 头像 | 04c1 keywords | concepts 1；catalog 1；摘要 04c2 另 1 页 | grids/04c1 2823B 对版，原词 17 处 | 2 | 强命中 |
| 8 | 批准卡 | 07 aliases 直指 approval_channel_discipline/SKILL.md | concepts 批准桥 1；catalog approval 卡别名命中 | approval_channel_discipline/SKILL.md 8295B sha256:d3f7da454b7b 对版，中文原词 0 处（英文正本） | 2 | 命中（别名直指，修前未命中） |
| 9 | 双模式 | 04b keywords | 无旁路 | grids/04b 2142B 对版，原词 2 处 | 2 | 强命中（摘要丢词已补） |
| 10 | 进化 | 08 keywords | concepts 进化桥 1（双指 REFERENCE+08） | grids/08 1538B sha256:3f806e26fd0f 对版，原词 1 处；深层规程 REFERENCE.md 24293B sha256:0a4b6700ffe7 原词 7 处，已入 manifest 18 行登记 | 2 | 强命中（正本已登记） |

## 汇总对比

- 修前：2 步 4/10、3 步 5/10、未命中 1/10，均值（9 题）≈2.56 步。
- 修后复测：**2 步 10/10**，均值 2.00 步；未命中 0。CMD325 门槛「找正本 ≤2 步」日常词口径本轮 10/10 过。
- 强命中 7/10（双账/三源/采集/军师/头像/双模式/进化，原词真在正本）；别名桥命中 2/10（主席控线/批准卡，原词不在正本，靠编译层路由）；弱命中 1/10（会员开关，无专格，10a 只有「开关会员决定」一句）。
- 指针对版实证：6 个专格编译页（04b/04c1/01b/10a/07/08）source_pointer 逐件打开，bytes+sha256 与编译页登记全对版；manifest22/manifest/manifest-merged 对应行 sha 一致。

## 未藏的弱点

1. **步数成立靠「keywords/aliases 行优先」规矩**：若只做全文 grep，双账命中 4 页、三源/采集/头像各 2 页，仍要人工判专格。搜索规矩不写死「先认 keywords/aliases 行」，10/10 会退回靠人认。
2. **keywords/aliases 是人工归属、非编译器自动抽取**：重编 derived22 若编译器不保留此二行，日常词会再丢。须入编译规矩（保留/重生 + 专格唯一归属），待指挥官定版。
3. **会员开关无专格**：别名桥把人送到 10a，但会员正本内容（资格/开关/套餐）不在格内；真要应用，仍须会员专格或明确指针到会员正本文件。
4. **主席控线/批准卡原词不在正本**：别名桥是路由不是内容；正本改名/拆格时别名须同步维护，否则桥断。
5. 本复测同题自拟、非盲测；语义路未通。进化判定以指挥官盲题/日常真查为准，本报告不自判过关。

## 诚实标注

- 本席只复测产出本报告，未改正本/编译层/catalog/concepts，未推仓，未碰 D1。
- 交付走 hot_auto deliver 记账（append log + 重生 hot + verify 哈希链）；不自销账，待指挥官验收。真数未翻（delivered/chainClosed 不翻）。
