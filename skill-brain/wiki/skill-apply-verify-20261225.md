# Skill 应用验证报告（S5 真用实跑，2026-12-25 19:37 CST）

James 令：先把 Skill 施工完、应用起来，进化才是一切效率。本报告不是设计稿，是当场真用 obsidian-wiki-brain 本地 Skill 大脑跑五件事的实测：hot 醒来恢复、log 记今晚进度、搜索五路各查一题、22 格 derived 可用性、15 技能目录卡。诚实标注未通项，不自销账，不碰 D1。

## 一句话结论

能用起来，但没全通：hot/log/搜索五路/22格/15目录卡主体可用（找正本 2 步达标）；三处未通——①hot 与 log 今晚一度停在 18:41（已当场补记重生）；②manifest 17 源有 1 源漂移（flash-ignition SKILL.md）；③flash-ignition SKILL.md 当前无 skill-brain 入口指针行（唯一入口未挂上，S2 合并施工在跑，待其回读）。语义搜索未通（embedding DEGRADED），团队同版未确认。

## 1. hot 醒来恢复

- 验证前：hot.md 2,369B，生成于 18:41:11，log 行数 10，开工队列还是 18:32–18:40 的旧槽位——醒来照它恢复会拿到约 56 分钟前的队列，判：过期未通。
- 指针本身全活：~/IDENTITY.md、~/AGENTS.md、~/MEMORY.md、custom-skills/obsidian-wiki-brain/SKILL.md 四指针实查存在。
- 当场修复：补 log 今晚三行（见下）后跑 progress_sync.py hot 重生，hot.md 2,718B，sha256 7d6322e1a748…，生成 19:37:42，log 行数 13，队列更新为 S1 同步件/S2 合并施工/S6 SimpleMem 等当前槽位。
- 残留缺口：hot 队列认开关账 slot/code 字段；本席开工行只写 item 没写 slot/code，故 S5 槽在 hot 里显示上一件（s5w250 交付）。账行格式不齐 hot 就认不全，须统一 slot+code 两字段（本席交付行已按此补）。

## 2. log 记今晚进度

- 验证前：log.jsonl 10 行，尾行 seq10 停在 18:41:11（CMD328 裁定）；今晚 CMD329 合并令、SimpleMem 试点、James 19:36 Skill 先行令均未入 log。判：今晚进度未记，未通。
- 哈希链本身完好：progress_sync.py verify → chain_ok=true, problems=[]（补记前后各跑一次均过）。seq4/seq5 实物 hash 与登记不符系被 seq7/seq6 同实物新行取代，verify 认 supersedes 不误报，实查属实。
- 当场补记三行（append-only，不改旧行）：seq11 cmd329-merge-construction 727B；seq12 simplemem-pilot/report.md 788B；seq13 chair-1936-skill-first 293B。补后 verify 仍 chain_ok=true。本报告交付后以 seq14 入 log。
- report 双账底账：补记前 log 10 行/实物 8 件/54,118B，token_change=null 待补不垫。

## 3. 搜索五路各查一题（找正本步数，门槛 ≤2 步）

步数口径：打开一路入口算第 1 步，顺指针打开正本算第 2 步；经编译页再跳正本算第 3 步。

| 路 | 题 | 实跑结果 | 步数 | 判 |
|---|---|---|---|---|
| NAV-MAP | 双账规矩在哪格 | NAV-MAP.md 命中「双账」8 处，导航行直指 grids/04b-效率-双账.md（2,142B） | 2 | 过 |
| manifest | 总章法正本在哪、hash 对不对 | manifest.jsonl 查 zongzhangfa → custom-skills/zongzhangfa/SKILL.md 8,059B sha256 797bcec169f2…，实查对版 | 2 | 过 |
| index | 双账编译页与正本 | derived22/index.md 一行直给 [[04b-效率-双账]] 与正本指针+sha+字节，可直达正本 | 2（经编译页 3） | 过 |
| grep | 全文搜「双账」 | derived22 命中 4 文件（含 04b 本页），grids 正本命中 7 文件；能找但噪声多、须人工挑 | 2+挑拣 | 过（最弱一路） |
| catalog | 代码知识图谱技能在哪 | catalog-15skills.jsonl 查 code-knowledge-graph → custom-skills/code-knowledge-graph/SKILL.md，实查对版 | 2 | 过 |

- manifest 全量对账：17 源中 16 对版、1 漂移——flash-ignition 登记 27,767B sha 0f0ed836…，实查 27,394B sha 218a5c60…（现为指挥官版，入口指针行不在）。漂移未清前 manifest 路对该源判待补，须重编登记（S2 合并施工范围，本席不抢改）。
- 语义搜索：未通。embedding DEGRADED 未恢复，无向量路；现靠 NAV-MAP+manifest+index+grep+catalog 五路关键词/导航，办公够用，语义召回待 embedding。

## 4. 22 格 derived 可用性

- derived22 共 24 文件 = 22 格编译页 + 10h 薄格页 + index.md；manifest22 登记 23 行（22 格+10h）。
- 逐行对账：23/23 源存在、sha 对版、derived 页存在（10h 源为 wiki/commander-323a9611/grids/ 295B sha 27dae8ae…，对版）。漂移 0，缺失 0。
- 织链实查：断链 0，孤儿 0（index 除外全被链到）。
- 编译页可用：抽查 04b 页带 derived:true、source_pointer、source_sha256、generated_at，正文可读、指针回正本；10h 页 788B 同式。判：可用。
- 诚实边界：derived 是编译层不是正本；格子正本在 flash-ignition/grids/（本地 22 格+00 地图头，无 10h 正本格，10h 靠指挥官镜像页）。正本改版后 derived 须重编，本次对账时点无漂移不等于永久不漂移。

## 5. 15 技能目录卡

- catalog-15skills.jsonl 15 行，逐卡实查：15/15 指针存在、bytes+sha256 全对版，漂移 0，缺失 0。判：可用。
- 缺口：8/15 卡 trigger 为空（all_language_retrieval、approval_channel_discipline、external_skill_fusion、immediate_implementation_dispatch、local-turnstile-route、metered_database_read_guardrail、second_brain_write_verification、zongzhangfa），靠目录卡触发词找技能时这 8 件查不到，只能靠技能名查。须补 trigger 才算目录卡完整。
- 目录卡只登记不搬正文（status 明标），找正本仍 2 步。

## 未通项清单（不藏）

1. flash-ignition SKILL.md 唯一入口指针未挂（CMD327 裁定挂触发表指 skill-brain/wiki/index，实查当前 27,394B 版无 skill-brain 字样）；S2 一处合并施工在跑，待其交付回读后复测。
2. manifest flash-ignition 源漂移 1/17，待合并后重编登记清零。
3. catalog 8/15 trigger 空，待补。
4. hot 队列依赖开关账 slot/code 字段齐全，账行格式须统一；hot 不自动刷新，靠人/脚本跑 hot 重生，今晚已实证会停在旧时点——应用规矩须定：每轮交付后 append log + 重生 hot，或挂定时。
5. 语义搜索未通（embedding DEGRADED）；大脑目录卡未登记（同因）。
6. 团队同版未确认：本报告只验本地；仓内 bundle 与指挥官席拉取对版由 S1 同步件验，不在本席结论内。
7. SimpleMem 未扩（CMD332 待封存盲题），不在本报告通过范围。

## 应用规矩（真用后定版建议）

- 醒来先读 hot，但先看生成时点：超 15 分钟先跑 progress_sync.py hot 重生再恢复队列。
- 每件交付当轮 append log（带实物指针）+ 重生 hot；没实物不记交付。
- 找规矩顺序：NAV-MAP 定格 → manifest 验 hash → index/derived 读编译页 → catalog 找技能 → grep 兜底；找正本以 2 步为门槛。
- 开关账行必带 slot+code+北京时间 ts，hot 队列才认得全。

## 诚实标注

本地应用验证实跑 ≠ 一处合并完成 ≠ 团队同版 ≠ 语义搜索通 ≠ 指挥官验收。真数未翻：delivered=0、chainClosed=0 不变。待指挥官验收，不自销账。
