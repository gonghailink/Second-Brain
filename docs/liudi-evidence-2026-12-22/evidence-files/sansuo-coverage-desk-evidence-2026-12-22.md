# S3 采集覆盖台证据 2026-12-22（待指挥官验收，不自销账）

- 核心 `sansuo-coverage-desk-core.mjs` 7,378B sha256 `e634dee7`；验证 `verify-sansuo-coverage-desk.mjs` 2,884B sha `710dac66`，实跑两遍均 **23 pass / 0 fail**。
- 台账 `sansuo-coverage-desk-2026-12-22.json` 9,483B sha `d8d8cba1` + `.md` 1,764B，核心实跑生成（读登记台+归属台真台账推导）。
- 真数：83 槽位具名 3（3.61%）、空 80、半锁 3、许可挡首抓 81、已登记 0；十七类有录入归属 0/17、三腿覆盖齐 0/17，缺口 17 类逐名列；待裁提案 3 件不计覆盖。
- 覆盖宣称录入校验：自报 coveragePct/captureAllowed/凭证字段整条拒（CLI `--check` 实跑拒收 exit 1）；合成三腿齐+录入源才判 covered，缺腿标 legs-n/3。
- 边界：完整三锁 0/17、本地登记 0/83、`captureAllowed=false`、`paid=false`、`ruling=null`、`productionReady=false`、`selfClosed=false`、网络 0；覆盖齐≠三锁齐≠可首抓。
- 待指挥官裁：覆盖口径（录入源+三腿）定版、试点 3 源归属裁定后覆盖重算时点、空槽 80 补源顺序；付费/商用停报 James。
