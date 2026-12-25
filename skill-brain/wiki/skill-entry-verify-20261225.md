# Skill 唯一入口验证（S4，2026-12-25 19:37 北京时间）

James 令先把 Skill 施工完、应用起来。承 CMD327 裁定：唯一入口挂 flash-ignition SKILL.md 触发表指向 skill-brain/wiki/index，不另建独立入口。本席只验不改（S2 一处合并施工并行在制，避免同文件双写）。

## 实测结果

1. **入口行在册**：`~/workspace/custom-skills/flash-ignition/SKILL.md` 第 50 行触发表新增一行「Skill大脑/找正本/工作进度 | 先读 skill-brain/wiki/hot.md 指针→derived22/index→正本(≤2步); 进度append log.jsonl自动重生hot, 推仓须主席裁 | skill-brain/wiki/index.md」。SKILL.md 现 27,596B，sha256 `890fa197ee6b93d2916e02498459a3eb6d7bc62f50df873cc9e75e92c6f196e6`；`skill-brain/wiki/index` 全文恰 1 处，唯一入口成立。注：19:37:23 首查时 SKILL.md 为 27,394B 无入口行，19:37:43 复查入口行已由并行合并线补入——入口是刚补的，不是旧有。
2. **hot→index→正本 ≤2 步（flash-ignition/skill-brain 面）**：`skill-brain/wiki/hot.md`（208B）指针含 `index.md`（第 1 步）；`skill-brain/wiki/index.md`（2,384B）逐格指针 `grids/<格>.md`（第 2 步到正本）。抽验 2 格字节+sha 全对版：02-方向 1,092B sha `60cec384`、04b-效率-双账 2,142B sha `7cbc5329`。
3. **obsidian 面同链**：`obsidian-wiki-brain/wiki/derived22/index.md`（2,707B，23 行指针）抽验 02-方向/04b-效率-双账 字节+sha12 全对版正本 grids。
4. **NAV-MAP 对版**：`NAV-MAP.md` 14,688B sha256 `b9653c1e4d0c56a9cb3e2f8148e6d93ad229fe70f54fe93cc0dd4395e585596e`；格子导航表 22 行逐行字节与 grids/ 实文件全对版（22/22，异版 0）。

## 缺口（点名不垫）

- 入口行写的 `derived22/index` 在 `flash-ignition/skill-brain/wiki/` 下不存在（该面只有 index.md/hot.md/log.md 等）；derived22/index 现住 `skill-brain-apply/wiki/`（3,931B）与 `obsidian-wiki-brain/wiki/`（2,707B）。入口行 `log.jsonl` 在 skill-brain/wiki 下亦不存在（现住 obsidian 面，7,233B）。即入口行路径与一处合并完成前的实际布局不完全对版，须 S2 合并施工把 derived22/log/hot 落进 skill-brain 一处后复验，或入口行改指实际路径——二选一由主席/指挥官裁，本席不双写抢改。
- NAV-MAP 正文仍写「正本 SKILL.md 27,394B sha256 218a5c60」，与现 SKILL.md 27,596B/`890fa197` 不符（入口行补入后未同步）；skill-brain/wiki/index.md 内 SKILL.md/NAV-MAP.md 两行亦为旧字节旧 sha（27,394/14,291），其余 22 格行对版。合并后须重编 manifest/index/NAV-MAP 声明行清 stale。
- obsidian 面 hot.md 不含 derived22/index 指针（只指 manifest 与 SKILL 章法），hot→index 一步在 obsidian 面不成立、在 flash skill-brain 面成立；一处合并后只留一面 hot 即消除双面口径。

## 判定

**待补**：唯一入口行已挂且唯一，hot→index→正本两步链在现布局抽验通，NAV-MAP 22 格对版；但入口行 derived22/log 路径与实际布局错位、NAV-MAP/index 两处声明 stale，须等 S2 一处合并落位后复验清零才算入口闭环。入口验证 ≠ Skill 施工完成 ≠ 团队同版 ≠ 验收，不自销账，未碰 D1。
