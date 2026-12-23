# S3 真功能证据：采集配额台（2026-12-22，待指挥官验收，不自销账）

- 核心 `sansuo-quota-desk-core.mjs` 6,888B sha256 前缀 `26a9b435`：用量录入校验（7 维 cf-reads/cf-writes/cf-ops/github-actions-minutes/storage-bytes/rows/objects）+ 80/90/95 报警判定纯推导，不信自报 pct/level；limit 未核实恒 null、pct=null 不垫数；报警只降速/停非必要，`paidUpgradeAllowed` 恒 false，付费升级停报 James。
- 台账 `sansuo-quota-desk-2026-12-22.json` 1,801B sha 前缀 `b0488022` + MD 735B，核心实跑生成回读对版。种子只登记已实测用量：2026-12-21 配额日 cf-reads 939,653 / cf-writes 5,629，limit 未经官方口径核实一律 null，最重 `unknown-limit-unverified`，不垫绿不垫红。
- 验证 `verify-sansuo-quota-desk.mjs` 2,832B：生成器+验证两遍均 **30 pass / 0 fail**（阈值边界 79.9/80/89.9/90/94.9/95/99.9/100、117.2% 超额实算、null limit 不垫数、拒收 12 类含自报 pct/level/付费升级/凭证/零负 limit）；CLI `--check` 合成 950/1000 实跑判 `stop-95`。
- 边界照实：`ruling=null`、`captureAllowed=false`、`firstCaptureDone=false`、`paid=false`、`productionReady=false`、完整三锁 0/17、本地登记 0/83。不首抓、不付费、不部署。
- 待指挥官裁：各维 limit 官方口径核实与录入、80/90/95 动作细则（汇总条数阀门）定版、配额台与日结 18:35 并轨方式；付费升级停报 James。
