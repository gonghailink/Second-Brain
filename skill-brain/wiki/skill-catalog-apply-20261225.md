# 15技能目录卡应用验证（2026-12-25 19:38，S6 liudi-skill-catalog-s6-1225）

结论先行：目录卡 `catalog-15skills.jsonl`（15行，5942B）逐卡实跑找正本，**15/15 指针存在、bytes 对版、sha256 对版，找正本 2 步**（第1步开目录卡→第2步按 pointer 开 SKILL.md 正本），坏指针 0。缺口两件点名：trigger 空 8 张（按名能找、按场景触发词找不到）、flash-ignition 与 obsidian-wiki-brain 本体不在 15 卡内（17 个 custom-skills 目录减此 2 个 = 15 卡，属设计口径非漏卡，但应用时须走各自入口）。

## 逐卡实测（指针→正本，2步）

| # | skill | pointer 正本 | bytes 卡/实 | sha256 对版 | trigger |
|---|---|---|---|---|---|
| 1 | all_language_retrieval | custom-skills/all_language_retrieval/SKILL.md | 3450/3450 | ✅ | 空 ⚠️ |
| 2 | approval_channel_discipline | custom-skills/approval_channel_discipline/SKILL.md | 8295/8295 | ✅ | 空 ⚠️ |
| 3 | code-knowledge-graph | custom-skills/code-knowledge-graph/SKILL.md | 5367/5367 | ✅ | 有（120字截断） |
| 4 | diagram-design | custom-skills/diagram-design/SKILL.md | 6871/6871 | ✅ | 有（102字） |
| 5 | external_skill_fusion | custom-skills/external_skill_fusion/SKILL.md | 7564/7564 | ✅ | 空 ⚠️ |
| 6 | frontend-design-taste | custom-skills/frontend-design-taste/SKILL.md | 8028/8028 | ✅ | 有（120字截断） |
| 7 | immediate_implementation_dispatch | custom-skills/immediate_implementation_dispatch/SKILL.md | 19034/19034 | ✅ | 空 ⚠️ |
| 8 | last30days-brief | custom-skills/last30days-brief/SKILL.md | 3771/3771 | ✅ | 有（120字截断） |
| 9 | local-turnstile-route | custom-skills/local-turnstile-route/SKILL.md | 6788/6788 | ✅ | 空 ⚠️ |
| 10 | marketing-growth | custom-skills/marketing-growth/SKILL.md | 3540/3540 | ✅ | 有（120字截断） |
| 11 | metered_database_read_guardrail | custom-skills/metered_database_read_guardrail/SKILL.md | 5118/5118 | ✅ | 空 ⚠️ |
| 12 | muse-xkit | custom-skills/muse-xkit/SKILL.md | 13677/13677 | ✅ | 有（120字截断） |
| 13 | second_brain_write_verification | custom-skills/second_brain_write_verification/SKILL.md | 13905/13905 | ✅ | 空 ⚠️ |
| 14 | video-production | custom-skills/video-production/SKILL.md | 4711/4711 | ✅ | 有（120字截断） |
| 15 | zongzhangfa | custom-skills/zongzhangfa/SKILL.md | 8059/8059 | ✅ | 空 ⚠️ |

应用抽验：15 张正本首行标题逐件读出（如 approval_channel_discipline「Count every card…」、zongzhangfa「总章法·万能钥匙母法」），指针不是空壳、开卡即达正文。步数口径：目录卡（1）→正本（2），满足 CMD325「找正本 ≤2 步」门槛。

## 缺卡 / 坏指针点名

- 坏指针：0。15/15 存在且哈希对版，无 stale。
- trigger 空 8 张：all_language_retrieval、approval_channel_discipline、external_skill_fusion、immediate_implementation_dispatch、local-turnstile-route、metered_database_read_guardrail、second_brain_write_verification、zongzhangfa。影响：知道名字 2 步可达；只知场景、靠触发词检索时这 8 张不会被目录卡命中，须补 trigger（从各 SKILL.md 首节提炼）才算应用闭环。
- 未入卡 2 个目录：flash-ignition（SKILL.md 27596B，22格主体、走 derived22/index 入口）、obsidian-wiki-brain（SKILL.md 6915B，目录卡宿主本身）。17−2=15 与卡数对版，非漏登记；但新席只看目录卡会漏掉这两个入口，hot/index 须明指。
- trigger 截断：有 trigger 的 7 张中 6 张恰 120 字（登记时截断），检索可用、语义不全，补全时一并处理。

## 诚实标注

目录卡应用验证通过（15/15、2步、坏指针0）≠ trigger 补全 ≠ 团队同版拉取对版 ≠ 指挥官验收。登记只读不搬正文口径未变，正本未改一字。不自销账，待指挥官验收；trigger 补 8 张建议下一空槽施工。
