# Skill 会员专格缺口桥（2026-12-25 S6）

> James 令：先把 Skill 施工完、应用起来，进化才是一切效率。本席 liudi-skill-member-s6-1225：会员无专格正本，concepts/derived 会员桥指 10a+07+套餐正本，复测「会员开关」2 步。不自销账，待指挥官验收。

## 缺口
- 22 格内无会员格：此前 concepts 会员行只指 grids/10a、07 两格，套餐四档正本无指针，查套餐/四档要绕行。
- 本席只补桥层（derived，可删可重建），不建会员专格、不复制套餐数值正文、不另开第四真相源；建专格与否待指挥官裁。

## 施工实物
- `wiki/derived/会员.md` 新建桥页：2038B sha256 `eecf54eac051b9284e2529256cc8e19b7ca2c6d97775d3c2acc5b4a0ee577f62`
  keywords/aliases 带会员开关/套餐四档/会员管资格，三路正本指针+会员开关总口径摘要（正本优先）。
- `wiki/concepts/index.md` 会员行加厚：2370B sha256 `58ae278c46ac7919a13affc0cfc719033861245b27c13dd1e98bf18eae22b910`
  别名加四档，明标无专格正本、桥指三处、price=null，指针含 derived/会员.md 与 PACKAGE_FOUR_TIERS.md。
- 未改正本 grids、未改 derived22 编译页、未推仓、未碰 D1。

## 三路正本指针（实查存在）
1. `flash-ignition/grids/10a-融合-设计文档.md` 1052B sha256 `1df4ed2ff53e22b80757e8d4c5a3cf630e89898e1c4ad4a185229c493fe48cca`（开关会员决定先于美化）
2. `flash-ignition/grids/07-保留.md` 947B sha256 `f7fded8aaff0b5c99dc16b26673f01e826c42226f70f69baa4af23ab1267d03e`（钱/保留域人工门）
3. `nexus-prime/comms-methods/PACKAGE_FOUR_TIERS.md` 2937B sha256 `4d61a7df3e1b0ed9a422d9f7d2642765b63aeb9eddfa852460efe06defccb547`（套餐四档正本，数值价格不写死、price=null）

## 复测「会员开关」2 步（机械 grep，本席实跑）
- 步1 定位：`grep 会员开关 concepts/index.md derived/会员.md derived22/10a-融合-设计文档.md`
  concepts 正文会员行命中 1 行（页头历史行不计）、derived/会员.md keywords/aliases 命中、derived22/10a aliases 命中。
- 步2 直达正本：桥页/概念行同行给出 10a、07、PACKAGE_FOUR_TIERS 三指针，指针目标实查 3/3 存在（bytes/sha 如上），缺失 0。
- 对比：S3 实测会员开关绕行 3 步 → S5 concepts 桥 2 步指两格 → 本席补套餐正本指针，套餐/四档问题同为 2 步，不再绕行。
- `grep PACKAGE_FOUR_TIERS concepts/index.md derived/会员.md` 两层各命中 1 处（施工前 0）。

## 诚实标注
- 关键词+索引路复测，语义搜索未通（embedding DEGRADED），不冒充语义命中；步数为定位层口径，非盲测。
- 桥建成 ≠ 会员专格建成 ≠ 会员系统建成/定价/部署（price=null 不变）；delivered 真数未翻。
- 交付走 hot_auto deliver（append log+重生 hot+verify 链），未推仓，团队同版待主席裁一包推；不自销账，待指挥官验收。
