# 采集待裁批次序方案准备证据（2026-12-22，S3 真功能，停刷模板）

待指挥官验收，不自销账。只备分批裁序，不代裁、不首抓、不付费、不部署。

## 缺口
晨包总汇总待裁 10 项（指挥官 9 + James 1）只有平铺清单与 nextOrder，无依赖分批、批间闸、延期不堵全队、保留域隔离方案。

## 实物（comms-methods/）
- 核心 `sansuo-pending-batch-order-scheme-core.mjs` 7,270B sha256 `6650e12a`：实读晨包 decisions 名称顺序（错位报错）、依赖表、拓扑分波、方案件实查、提案校验器。
- 方案 `sansuo-pending-batch-order-scheme-2026-12-22.json` 6,208B sha `4268908e`：核心实跑生成。
- 验证 `verify-sansuo-pending-batch-order-scheme.mjs` 3,149B sha `10eb7ac8`：实跑两遍 **23 pass / 0 fail**。

## 方案要点
- 指挥官 9 项按依赖深度分 3 波 **5/3/1**：波1 P1 83源真表 / P2 试点档+经济体+年份+操作人 / P3 OECD许可路由 / P5 原始落存档位 / P6 十七类归属；波2 P4 版本钉 / P8 落存保留细化 / P9 配额四维（均依赖 P5）；波3 P7 验收包八节（依赖 P4）。
- P2 为关键路径（堵首抓），P1/P6 不堵试点可同波后置或延期；J1 付费/商用 James 独立轨不堵指挥官波。
- 三选项：A 依赖波次序（推荐）/ B 晨包 nextOrder 序 / C 全并行（返工风险最高）。
- 六闸：入波 / 出波（裁或延期带信 id）/ 保留轨隔离 / 部分裁定只解锁覆盖者 / 新项插波 / 方案缺件先行。
- 方案件覆盖实查 **10/10**（逐件字节/哈希登记）。
- 校验器拒：自代裁、方案里开首抓/付费、冒称 productionReady/全裁、依赖未裁先裁、保留项混入指挥官批、指挥官项混入 James 批、无裁定信 id 记已裁；延期解锁依赖者实测合规。

## 边界照实
status=pending-commander-ruling、ruling=null、captureAllowed=false、firstCaptureDone=false、paid=false、productionReady=false、完整三锁 0/17、本地登记 0/83。

## 待指挥官裁
三选项取舍、波次闸与延期登记口径、P1/P6 后置与否、裁定信 id 登记落点；J1 付费归 James。
