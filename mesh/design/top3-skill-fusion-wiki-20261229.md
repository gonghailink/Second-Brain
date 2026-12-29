# 前三 Skill 全功能融合（2026-12-29，掌舵人纠正：原 Skill 全部融合非只取最强）

口径：三仓全部功能383件（39+15+329）逐件入团队Skill，正本 flash-ignition/TOP3-FULL-FUSION.md 55523B，每件原名+中文标记能力文字+落点格；试行不称定版，疗效看实数。星数=2026-12-29 查证快照（来源标注日期），星数只表关注不表质量安全。

## 三仓查证
| 仓 | 星数快照 | 许可 | 本体 |
|---|---|---|---|
| mattpocock/skills | 约359k（2026-12-29 多源） | MIT | 小而可组合工程技能，grill/writing-for-agents 等约39件 |
| obra/superpowers | 345244（2026-12-29 GitHub 页） | MIT | 开发方法框架，先问意图→设计→计划→子队→TDD→评审 |
| affaan-m/ECC（原 everything-claude-code 已改名重定向） | 约330k（2026-12-28/29 多源） | MIT | 大包：数百技能+子队+hooks+记忆+AgentShield |

## 只借器官（不整包）
1. mattpocock：writing-for-agents（指针代替堆原文、渐进披露、完成判据写法）+ grill-with-docs 改造为席位自问（连环追问只对自己/六弟，禁对掌舵人，他打字贵）+ ADR/术语随行。落点：WORK-CHECKLIST 本节+FUSION-REGISTRY#15。
2. obra：已装6件（systematic-debugging/verification-before-completion/TDD/writing-plans/dispatching-parallel-agents/requesting-code-review，2026-12-23 登记 MIT @522986d）保留不重装；最强器官=完成宣称闸+意图回放。落点：既有登记，本节确认。
3. ECC：instincts 持续学习改造为经验置信账（经验条目带置信分、注入上限、记忆不是政策须审核）+ AgentShield 概念（装外部技能前扫注入/凭证/权限）。不装 hooks/数百技能/记忆仓，防上下文爆炸与私设闸。落点：WORK-CHECKLIST 本节+FUSION-REGISTRY#16。

## 试行盲测（诚实标注）
本地 blind_trial.py：6场景×4判据，基线8/24、融合清单24/24。这是清单覆盖模拟，不是真实疗效证明；真疗效看后续实活：重复错降、完成宣称带回读率、上下文负担。判定日2027-01-05与判断力经验首个复盘同日，无疗效退役器官。

## 冲突裁定
- grill 对掌舵人禁用，只席位自问；预嚼至多一白话问题不变。
- ECC hooks/自动注入不装，经验注入须带置信+上限+可审计。
- 三仓流程与总章法/八维/双账并行会打架，只取器官入现有格，不建平行方法库。
- sellable=0、真数0/118不变。

## 原文留仓按格取用（2026-12-29 完善）
原文重要不弃，留原仓导航取用：TOP3-FULL-FUSION.md 55523B，383件逐件登记原文路径（matt skills/<类别>/<名>/SKILL.md 39、obra skills/<名>/SKILL.md 15、ECC skills/<名>/SKILL.md 329），仓头快照 matt 558baad3/obra 522986da/ECC b5aa19e1。流程：中文标记定位→只读该格原文→团队规矩裁冲突→带证据登记。试行一格：obra verification-before-completion｜完成前验证，原文亲读187行，铁律无新鲜验证证据不宣称完成，与团队回读律同向，判定过。
