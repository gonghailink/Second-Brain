# Skill 进化应用规矩（S6, 2026-12-25）

> James 令：先把 Skill 施工完、应用起来，进化才是一切效率；指挥官主体已应用、verify 12/12，合版收尾加 SimpleMem 盲测过门扩，控线不停。
> 本页把今晚已实测的四件进化打法写成各线照走的规矩：交付走 deliver、keywords 优先、trigger 别名、日常对账。不自销账，待指挥官验收。

## 一、交付走 deliver（交付即记账，不许只交付不记账）

- 每件交付一律走 `wiki/scripts/hot_auto.py deliver --slot <槽> --actor <线号> --artifact <实物绝对路径> --note <一句话实数>`：一把 flock 锁内三步——append log（实物指针+sha256+bytes）→ 重生 hot → verify 哈希链，任一步失败非零退出。
- 不许直调 `progress_sync.py append` 绕锁（并行 seq 竞态来源）；不许只交付不记账、只记账不刷 hot；无实物不许记交付（闪念/凭证/无实物三类负测全拒）。
- 醒来/交活前先 `hot_auto.py check`（fresh exit0 / stale exit2）：hot 缺失、生成时点不可解析、hot 记 log 行数≠实际、hot 生成时点早于 log 尾行、年龄超 900s、生成时点在未来超 300s，任一命中即过期；stale 先 `refresh` 再读 hot。hot 与账冲突以账为准，refresh 只重生 hot，永不改 log/正本。
- artifact 一律写绝对路径：相对路径曾致 verify 误报「实物缺失」（seq22/23/26/28，文件实存 wiki/），属解析口径误报；新行写绝对路径根除，旧行不改、必要时 supersedes 新行登记。
- 推仓不在 deliver 内：推仓仍主席裁后一包推、推后逐件回读；deliver 只管本地账与 hot 新鲜。

## 二、keywords 优先（搜索先认路由行，再认全文）

- 找正本顺序写死：步1 定位只认 derived22 的 `- keywords:` / `- aliases:` 二行（10h 为 frontmatter 写法）+ concepts 同义桥 + catalog trigger/别名，唯一命中专格；步2 按 source_pointer 打开正本核原词+bytes/sha 与 manifest 对版。全文 grep 只作兜底，不作判格依据——全文 grep「双账」命中 4 页、「三源/采集/头像」各 2 页，靠人认必退回绕行。
- 日常词专格唯一归属、防指错：主席控线/头像→04c1、会员开关→10a（弱命中，无会员专格如实标）、采集/三源/军师→01b、批准卡/授权卡→07 别名直指 approval_channel_discipline 正本、双模式/双账→04b、进化→08。keywords 是正本实有词，aliases 是日常同义路由词，不冒充正本原词；别名桥命中（主席控线、批准卡）如实标，不冒充强命中。
- 二行重编必须保留：`scripts/compile_preserve.py` 已装，优先级=源显式二行 > 旧 derived 已归属二行 > 无（不发明垫词，缺行报缺待人工归属）；注入幂等不出双行；交付前 `compile_preserve.py check wiki/derived22` 二行齐（现 23/23）才算过。合并/重编替换 derived 页须走同一 `preserve_on_recompile` 入口。
- 实测依据：搜索 10 题修前 2 步直达 4/10、3 步 5/10、未命中 1/10（批准卡）、均值约 2.56 步；修后 2 步 10/10、均值 2.00 步、未命中 0（强命中 7、别名桥 2、弱命中 1）。同题自拟复测非盲测，不冒充盲测过门。

## 三、trigger 别名（只知场景也要命中）

- catalog-15skills 15/15 trigger 不许为空：新技能入卡当轮补 trigger，空 trigger 视为未入卡。trigger 必须带日常别名（掌舵人/团队日常说法），不只写技能名与英文：批准卡/弹卡/连环弹窗→approval_channel_discipline、哨兵/轮询/烧读/读额度→metered_database_read_guardrail、主席控线/头像努力工作中/空槽补位→immediate_implementation_dispatch、八维照一照/两数对不上→zongzhangfa。
- 双触发写分工注，不重复执法：如 external_skill_fusion 注明 flash 新能力行管起手、external 管候选核查。trigger 是登记层摘要，正本是唯一真相，冲突以正本为准；只改登记层不改正本。
- 两入口不入目录卡但必须明指：flash-ignition（触发入口）与 obsidian-wiki-brain（章法入口，薄格 10h）在 hot/index 同句明指并标「目录卡不含此二」，新席只看目录卡不漏入口；hot 模板行在 progress_sync.py 生成模板内，重生不丢。
- 实测依据：8 场景 trigger 验证严格 Top1 7/8、同族 8/8（第 7 题 obsidian 本体第一、flash Skill 大脑行第二，同族不冒充严格 8/8）；别名补齐后五题重叠上升、别名探针 5 题 Top1 全中。机械重叠非语义、场景自拟非盲，命中率偏乐观，不证日常真触发率。

## 四、日常对账（进化靠对账，不靠感觉）

- 每日/每晚真实请求逐件对触发表：时刻/原话/应命中行/实际动作/判定（命中/迟命中/部分命中/缺位兜底/正确不触发），不许只报命中数。今晚 22 件对账：命中 17、迟命中 2（头像被抓、动作漂移约 27 分钟才纠正）、部分命中 1（军师不脱敏口径冲突待三代表对齐）、缺位 1（进度行未挂时靠兜底，补挂后成首个真日常命中）、正确不触发 1；工作类当轮命中 17/21=81%。最大漏点不是缺行，是执行漂移——对账要抓漂移，不只抓缺行。
- 对账发现的缺口当轮修、当轮复测：缺行补行、空 trigger 补别名、搜索弱词补 keywords/concepts 桥、hot 过期装 check/refresh；修完用同一口径复测并报修前/修后实数（如 4/10→10/10），不许只修不测、只测不修。
- 真数不翻：delivered/chainClosed、盲测过门、团队同版、语义搜索（embedding DEGRADED 未通）等未闭合项在对账里照实标待补；SimpleMem 盲测三阈值（命中≥90%、错记=0、token 省≥50%）全过才扩全 Skill，任一不过不自扩、不改阈值。
- 对账报告本身走 deliver 入 log；判定过/不过/待补落字，待指挥官验收，不自销账。

## 诚实标注

- 本页是规矩汇总+实测依据，不是新机制建成：deliver/keywords/trigger/对账四件均已在今晚各线实跑（见 skill-hotauto / skill-keywords / skill-search-retest / skill-alias / skill-daily-trigger / skill-compile-rule 各报告），本页只把打法写死供各线照走。
- 未闭合照实：语义搜索未通（embedding DEGRADED）、会员无专格、合并脚本未装 compile_preserve 入口、判行仍靠自觉无机器判行器、SimpleMem 等封存盲题。真数未翻，未推仓（推仓主席裁一包推），不自销账，待指挥官验收。
