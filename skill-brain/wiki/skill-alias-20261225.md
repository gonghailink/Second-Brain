# Skill catalog trigger 日常别名补齐（S4，2026-12-25）

代号 liudi-skill-alias-s4-1225。James 令：先把 Skill 施工完、应用起来，进化才是一切效率。本件承 skill-trigger-use 弱点两处：metered 日常说法弱、external 与 flash 新能力行接近。

## 改了什么（只改登记层，正本未动）

- `wiki/catalog-15skills.jsonl` 15/15 条 trigger 尾部补「日常别名」：批准卡/授权卡/弹卡/连环弹窗（approval）、哨兵/轮询/烧读/读额度/D1读爆/全表扫（metered）、主席控线/头像努力工作中/空槽补位（immediate）、八维照一照/两数对不上（zongzhangfa）、大脑正本/入脑（second_brain）、看X/推特（muse-xkit）、页面改版/驾驶舱UI（frontend）、画图（diagram）、代码关系图（code-graph）、外国资料（all_language）、最近大家怎么说（last30days）、人机验证过不去（turnstile）、获客（marketing）、宣传视频（video）、找项目/借智（external）。
- external 分工注写入 trigger：flash 触发表「新能力/优质开源」行管起手起融合念，external_skill_fusion 管候选核查（来源/许可证/星数真伪/多候选对比）；双触发先 flash 起手再 external 核查，不重复执法。
- catalog 7722B sha256 9c6f8066… → 9249B sha256 efc1ea11…；15 条 pointer 的 bytes/sha256 复验 15/15 对版（正本未动），空 trigger 0。改前快照在 /tmp（本席会话内）。

## 复测 8 场景（同 skill-trigger-use 方法，本席实跑）

候选池 39 = catalog 15 trigger + flash 触发表 23 行 + obsidian-wiki-brain 1；中文二元组重叠取 Top1。诚实边界同前：机械近似非语义、场景自拟非盲、命中率偏乐观。

| # | 场景 | 期望 | Top1（重叠） | 前次 | 判定 |
|---|---|---|---|---|---|
| 1 | 刚醒来，先补捞信箱和开关账积压再干活 | flash 醒来补捞行 | flash 醒来补捞行（8） | 8 | 命中 |
| 2 | 要部署新版本，怕弹一串授权卡，先算卡数合并 | approval | approval（6） | 6 | 命中 |
| 3 | 改大脑正本文章，写完要全文回读对版 | second_brain | second_brain（10） | 8 | 命中↑ |
| 4 | 用源语言查外国官方原文，译回作答保留证据 | all_language | all_language（14） | 13 | 命中↑ |
| 5 | 新哨兵每分钟轮询，怕烧爆数据库读额度 | metered | metered（4） | 3 弱 | 命中↑（仍最弱） |
| 6 | 找优质开源项目补缺口，抽器官融合不整包 | external | external（14），flash 新能力行第二（9） | 11 对 9 | 命中，差距 2→5↑ |
| 7 | 查工作进度到哪了，找正本指针两步直达 | flash Skill大脑行 | obsidian-wiki-brain（8），flash 行第二（6） | 同族 | 同族命中 |
| 8 | 驾驶舱页面改版，先定审美方向查无障碍布局 | frontend | frontend（13） | 12 | 命中↑ |

严格 Top1 7/8、同族 8/8，与前次同口径；五题重叠数上升，第 6 题 external 与 flash 行差距拉开。别名探针 5 题（批准卡连环弹窗/哨兵轮询烧读D1读爆/主席头像努力工作中空槽补位/卡住两数对不上八维/看X高手分享）Top1 全中期望技能。

## 诚实标注

别名补齐+机械复测 ≠ 日常真触发率已验证；真验证靠日常真实请求事后对账或指挥官盲题。第 5 题仍最弱（4），日常说法「烧读」已入 trigger 但场景词与 trigger 词面重叠天然少。只改登记层、未推仓、交付走 hot_auto deliver，不自销账，待指挥官验收。
