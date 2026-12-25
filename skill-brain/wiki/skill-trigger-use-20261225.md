# Skill trigger 日常触发验证（S4，2026-12-25）

代号 liudi-skill-triggeruse-s4-1225。目的：日常场景只靠 trigger 描述能不能命中对的技能——进化靠应用，触发不准 Skill 就睡在目录里。

## 方法（实测，非自评）

- 候选池：catalog-15skills.jsonl 15 条 trigger + flash-ignition SKILL.md 触发表逐行 + obsidian-wiki-brain 一条，共 15+触发表行+1。
- 匹配：场景句与 trigger 文本做中文二元组重叠计数，取 Top3（脚本 /tmp/trigger_test.py 本席实跑）。
- 诚实边界：二元组重叠是机械近似，不等于模型语义触发；场景句本席自拟、非盲题，命中率偏乐观，只证 trigger 文本可区分，不证日常真触发率。

## 8 场景结果

| # | 场景 | 期望 | Top1（重叠数） | 判定 |
|---|---|---|---|---|
| 1 | 刚醒来，先补捞信箱和开关账积压再干活 | flash 醒来补捞行 | flash 醒来补捞行（8） | 命中 |
| 2 | 要部署新版本，怕弹一串授权卡，先算卡数合并 | approval_channel_discipline | approval_channel_discipline（6） | 命中 |
| 3 | 改大脑正本文章，写完要全文回读对版 | second_brain_write_verification | second_brain_write_verification（8） | 命中 |
| 4 | 用源语言查外国官方原文，译回作答保留证据 | all_language_retrieval | all_language_retrieval（13） | 命中 |
| 5 | 新哨兵每分钟轮询，怕烧爆数据库读额度 | metered_database_read_guardrail | metered_database_read_guardrail（3） | 命中（弱） |
| 6 | 找优质开源项目补缺口，抽器官融合不整包 | external_skill_fusion | external_skill_fusion（11），flash 新能力行第二（9） | 命中（近） |
| 7 | 查工作进度到哪了，找正本指针两步直达 | flash Skill大脑行 | obsidian-wiki-brain（7），flash Skill大脑行第二（6） | 同族命中 |
| 8 | 驾驶舱页面改版，先定审美方向查无障碍布局 | frontend-design-taste | frontend-design-taste（12） | 命中 |

## 结论

- 严格 Top1 命中 7/8；第 7 题双入口（flash 触发表行与 obsidian-wiki-brain 本体）同族，任一入口都进 Skill 大脑，计同族命中 8/8。不冒充 8/8 严格命中。
- 弱点两处：①第 5 题重叠仅 3，metered trigger 缺「哨兵/轮询烧读」日常说法，建议补别名（哨兵、轮询、烧读、额度）；②第 6 题 external_skill_fusion 与 flash「新能力/优质开源」行 11 对 9 接近，日常可能双触发——双触发不算错（flash 管起手、external 管核查），但应在 external trigger 注明与 flash 行分工。
- 第 7 题双入口是设计（CMD327 唯一入口挂 flash 触发表），机械匹配把本体排第一不构成冲突；日常以 flash 行为准。

## 诚实标注

trigger 文本可区分 ≠ 日常真触发已验证；场景自拟非盲、机械重叠非语义。下一步真验证：日常真实请求事后对账命中率，或指挥官出盲题。未推仓、不自销账，待指挥官验收。
