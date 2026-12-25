# Skill 搜索日常 10 题真查（2026-12-25 19:38 S3）

> James 令：先把 Skill 施工完、应用起来，进化才是一切效率。本席真查不演：每题从 Skill 大脑入口出发，记步数与命中正本，未命中如实点名。不自销账，待指挥官验收。

## 查法（步数定义）

- 步1 定位：`wiki/index.md` → `derived22/index` / 编译页 grep / `catalog-15skills.jsonl` / `concepts/index`（wiki 内定位层）。
- 步2 正本：按编译页 `source_pointer` 或目录卡 `pointer` 打开正本，核关键词 + bytes/sha256 与 manifest 对版。
- 定位层未命中、须绕 NAV-MAP 或同义词再到正本的，记 3 步；中文词全层零命中、只能靠技能名认领的，记未命中（不凑步数）。
- 排除 chair-* 状态页与 commander 镜像，避免状态页噪声冒充命中；语义搜索未通（embedding DEGRADED），本查为关键词+索引路。

## 逐题结果

| # | 题 | 定位层命中 | 步数 | 命中正本（核对） | 判定 |
|---|---|---|---|---|---|
| 1 | 双账 | derived22/index + 04b 编译页（3 处） | 2 | `flash-ignition/grids/04b-效率-双账.md` 2142B sha256:7cbc53293387，manifest22 对版 | 强命中 |
| 2 | 主席控线 | derived22 零命中；concepts/index 有同义 [[控线]]→04c1/04a2 | 3 | `flash-ignition/grids/04c1-效率-自己带队.md` 2823B sha256:ef1c26082047 对版；但原词「主席控线」只在 NAV-MAP/SKILL.md，格内零出现 | 弱命中（靠同义概念） |
| 3 | 三源 | derived22/06-团队讨论（1 处） | 2 | `flash-ignition/grids/06-团队讨论.md` 3267B sha256:f8a47e075234 对版（三源三角锁）；更专的正本在 01b 写采集源闸，编译层未指 | 命中（专格未指） |
| 4 | 会员开关 | derived22 零命中，catalog 零命中 | 3 | 绕 NAV-MAP 活例（支付系统衍生会员开关）→ 无专格正本；格内仅 10a「开关会员决定」一句 | 弱命中（无专格） |
| 5 | 采集 | derived22/04c2 偶然 1 处（双账一等实物列举） | 3 | 真正本 `flash-ignition/grids/01b-触发-专项.md` 2289B sha256:d2e38817ac99 对版（写采集源/三源闸）；10f 运维数据语义编译页零「采集」 | 弱命中（定位层指错格） |
| 6 | 军师 | derived22 零命中；catalog-15skills 命中 marketing-growth trigger「卖数据不卖军师」 | 2 | `marketing-growth/SKILL.md` 3540B sha256:8cecb09e967e，manifest 对版；军师研判正本在 01b 三代表格，目录卡未指 | 命中（偏营销面） |
| 7 | 头像 | derived22/04c1 编译页 5 处 | 2 | `flash-ignition/grids/04c1-效率-自己带队.md` 2823B sha256:ef1c26082047 对版（头像三态） | 强命中 |
| 8 | 批准卡 | derived22/catalog/正本中文词全零命中 | 未命中 | 正本 `approval_channel_discipline/SKILL.md` 8295B sha256:d3f7da454b7b 对版，但全英文（approval/card），目录卡 trigger 为空，中文日常词查不到，只能靠技能名认领 | 未命中（中文别名缺） |
| 9 | 双模式 | derived22 零命中（04b 编译摘要截断未带） | 3 | 绕正本 grep → `flash-ignition/grids/04b-效率-双账.md` 第11/15行双模式要点，2142B 对版 | 弱命中（编译摘要丢词） |
| 10 | 进化 | derived22 零命中 | 3 | 绕 08-对齐指针 → `flash-ignition/REFERENCE.md` 24293B sha256:0a4b6700ffe7（自进化规程节）；REFERENCE 未入 manifest 登记 | 弱命中（正本未登记） |

## 汇总实数

- 2 步直达：4/10（双账、三源、军师、头像）；其中强命中 2（双账、头像）。
- 3 步绕行：5/10（主席控线、会员开关、采集、双模式、进化）。
- 未命中：1/10（批准卡，中文词全层零命中）。
- 平均步数（未命中不计）：(2×4+3×5)/9 ≈ 2.56 步。CMD325 门槛「找正本 ≤2 步」日常词口径未全过：4/10 直达。
- manifest22 逐行 sha 对版：23/23 无漂移（本查实算）。manifest.jsonl 有 1 处漂移：flash-ignition/SKILL.md 现 27596B sha256:890fa197ee6b，登记 27767B/0f0ed836——正本刚改、未重编，待重编清零（与 S5 报告漂移1一致）。

## 进化缺口（查出来就修的方向，不在本席权限内自改正本）

1. 编译摘要丢关键词：双模式、主席控线、进化等日常词在正本有、编译页无。修法：derived 页 frontmatter 加 keywords/aliases 字段，编译时从正本标题+触发词抽，不靠摘要碰运气。
2. 目录卡 trigger 空 8/15（approval_channel_discipline 等），中文别名全缺：批准卡查不到就是活例。修法：目录卡补中文 trigger+别名（批准卡/授权卡→approval_channel_discipline）。
3. concepts 只有 6 条，同义桥太薄：控线桥救了第2题，证明有用。修法：日常词（会员开关/采集/军师/进化）逐个入 concepts 指专格。
4. REFERENCE.md 未入 manifest：进化正本无登记、无 hash 对账。修法：登记入 manifest 或明确标按需层不登记。
5. 采集定位指错格（04c2 偶然命中盖过 01b 专格）：修法同 1，专格 keywords 权重高于偶然命中。

## 诚实标注

- 本查为关键词+索引路真查，语义搜索未通（embedding DEGRADED），不冒充语义命中。
- 步数按上定义实测，未命中不凑数；2.56 步为 9 题均值。
- 未改任何正本/编译页，未推仓，未碰 D1；产出仅本报告。delivered 语义不翻（真数未翻），不自销账，待指挥官验收。
