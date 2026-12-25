# Skill hot/index 双入口明指（S6，2026-12-25 19:39）

工单：liudi-skill-hotindex-s6-1225。James 令先把 Skill 施工完、应用起来；本件补新席入口漏认缺口，不自销账，待指挥官验收。

## 缺口实证（改前实查）
- 目录卡 `wiki/catalog-15skills.jsonl` 共 15 行，对 `flash-ignition|obsidian-wiki-brain` 命中 **0**：两入口按 17−2 口径不入卡，新席只看目录卡必漏两入口。
- `wiki/hot.md` 改前只有章法指针一行（obsidian-wiki-brain），无 flash-ignition；`wiki/index.md` 改前两入口皆未明指（只有 derived22/五类页/hot）。
- hot 为 derived 自动重生面：只改 hot.md 会被下次重生冲掉，须改生成模板 `wiki/scripts/progress_sync.py` 的 `cmd_hot`（改前 sha256 cf96628c…03fa3）。

## 施工（三处同句明指）
统一入口行：入口指针（两入口，目录卡15张不含此二，新席勿漏）：①触发入口 `custom-skills/flash-ignition/SKILL.md`（唯一入口，触发表指回本 wiki）②章法入口 `custom-skills/obsidian-wiki-brain/SKILL.md`（薄格 10h，三层不破）。
1. `wiki/scripts/progress_sync.py` 模板行改上句（11099B，sha256 babb2bac80f9d98923f73475f0880ee381d81d4a3fce8560c01878a132ded8f0）——重生不丢。
2. `wiki/index.md` 新增「两入口」节明指二入口+分工+其余 15 技能看目录卡（758B，sha256 5f759e7295c34a55d8bf8c9ac4bbcf332da8e257d9b0b1e94fda3653af829c8f）。
3. 现行 `wiki/hot.md` 同步同句（2999B，sha256 360159c4e4e788802a28b20fbddd9b342553a48827184cd83a5aa60b748a3d81；hot 随时重生，以模板为准）。

分工不混：flash-ignition 是唯一触发入口（CMD327 裁定挂其触发表，不另建独立入口）；obsidian-wiki-brain 是薄格 10h 章法入口，本 wiki 是其编译/进度面。两入口不入目录卡的口径不变，只在 hot/index 明指防漏，不立第四真相源。

## 实测指针（本席实跑）
- 三处各 grep `flash-ignition/SKILL.md`=1、`obsidian-wiki-brain/SKILL.md`=1（hot/index/progress_sync.py）。
- 两指针解析存在：flash-ignition/SKILL.md 27596B sha256 890fa197…96e6；obsidian-wiki-brain/SKILL.md 6915B sha256 e09903bc…a91。
- 回指闭合：flash-ignition/SKILL.md 第 50 行触发表指回 `skill-brain/wiki/hot.md` 与 `skill-brain/wiki/index.md`（≤2 步）。
- 重生实测：/tmp 副本跑 `progress_sync.py hot`（log 21 行）生成 hot 2999B，入口行双命中各 1——模板改动重生不丢；`py_compile` 过。
- 新席路径：醒来读 hot（或 index）→ 一眼见两入口 → 触发走 flash-ignition、章法走 obsidian-wiki-brain、其余 15 技能走目录卡。不再只看目录卡漏入口。

## 诚实标注
本地施工未推仓（推仓须主席裁合并包）；hot/index 明指 ≠ 团队已拉同版 ≠ 验收。真数未翻，不自销账，待指挥官验收。
