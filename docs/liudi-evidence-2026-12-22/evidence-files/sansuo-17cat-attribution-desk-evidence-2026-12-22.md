# S3 采集十七类归属台证据（2026-12-22，待指挥官验收，不自销账）

真功能：源归类录入 + 冲突标记台。不首抓、不付费、不部署、不代裁。

## 做成的工具
- 核心 `sansuo-17cat-attribution-desk-core.mjs` 10,988B sha256 `da8237bc`：录入校验（槽号 SRC-###/源ID/指标键/录入人必填；主类 1-17 须带理由 R5；主类 null 须带 gapNote R3 无类不硬塞；副类不含主类/不重复/不越界；captureAllowed/paid/registered 冒充整条拒）、冲突标记三类（同槽异主类/同源异主类/同指标异主类含 null vs 有类，冲突条入账标 `conflict-awaiting-ruling` 不覆盖旧条 R6）、完全重复幂等、逐类统计（主类计数、副类只作指针不计覆盖 R2/R4、冲突条不计覆盖）。CLI `--check entry.json` 只校验一条不写文件，实跑过。
- 生成器 `sansuo-17cat-attribution-desk-plan.mjs` 768B；台账 JSON `sansuo-17cat-attribution-desk-2026-12-22.json` 8,491B sha `a12b2fa4` + 归属台 HTML `sansuo-17cat-attribution-desk-2026-12-22.html` 6,017B sha `14834d75`（逐类覆盖表+试点提案表+录入表单，浏览器 localStorage 台账同口径校验/冲突标记），核心实跑生成回读对版。
- 十七类正表复用归属方案件 `CATEGORIES17`（出处 17cat-sansuo-check-2026-12-13.md），不另造口径。

## 现状真数
- 骨架 83 槽 category17 已填 **0**、未填 83（实查）；试点 3 源提案（WDI 拟主类 7、OECD/Eurostat 失业率拟 null 无类待裁）只列待裁，**未自动录入**，台账为空。
- 完整三锁 **0/17**、本地登记 **0/83** 不变：归属录入≠登记完成≠三锁齐≠放行首抓。

## 验证
- `verify-sansuo-17cat-attribution-desk.mjs` 实跑两遍均 **35 pass / 0 fail**（含冲突三类+null冲突、硬拒 12 类、统计口径、生成件回读）。
- 回归：归属方案 verify 12/0、登记台 verify 23/0 未破。

## 边界照实
`ruling=null`、`executed=false`、`captureAllowed=false`、`firstCaptureDone=false`、`paid=false`、`productionReady=false`、`selfClosed=false`、网络 0。

## 待指挥官裁
归属规则 R1-R6 与本台录入/冲突口径定版；试点 3 源主类裁定（失业率无类处置：扩类/子类/挂靠）；83 源真表下发后逐源录入执行序；冲突条裁定落点。付费/商用停报 James。
