# S3 真功能交付证据：采集许可核查台（2026-12-22）

停预备循环改真功能，待指挥官验收，不自销账。不首抓、不付费、不部署、网络 0。

## 做成的工具
- 核心 `sansuo-licence-check-desk-core.mjs` 8,661B sha256 `03ee7ddf`：许可字段录入校验（13 字段）+ 挡首抓判定纯推导，不信自报 verdict/captureAllowed/licenceBlocksCapture（整条拒收）；CLI 无参出台账、`--check entry.json` 只校验一条录入不写文件（实跑拒 OECD CC BY 冒充，exit 1）。
- 台账 `sansuo-licence-check-desk-2026-12-22.json` 3,825B sha `ac0f1c08` + `.md` 1,092B sha `dd5a2e43`，核心实跑生成、回读对版。
- 验证 `verify-sansuo-licence-check-desk.mjs` 2,596B sha `25345ccb`：实跑两遍均 **28 pass / 0 fail**，记账后回读复跑见开关账。

## 判定口径
- 挡首抓任一命中即挡：付费必需 / 官方许可原文未直读（转引不算清）/ 商用不许或未知 / 第三方附加限制在场未逐集核。
- 许可清只到 `licence-clear-awaiting-ruling`，`captureAllowed` 恒 false，放行须指挥官裁定逐源注入。
- 付费或商用受限（NC 类）→ `stopReportJames=true` 停报，不由台面处置。
- 义务随判定输出：署名引文、子许可传递（OECD 类）。
- 防线：OECD 数据集以 CC BY 录入整条拒（CC BY 只覆盖书面内容，不等于数据许可）。

## 现状真数（三试点，承 83 源骨架 + OECD 许可核查件）
- 许可清待裁：WDI（CC BY-4.0 已核）、Eurostat une_rt_a（2011/833/EU 已核含例外）。
- 许可挡首抓：OECD 失业率（官方 Data 节未直读 + Eurostat 生产腿第三方限制未官方元数据直读，两因逐名）。
- 80 空槽未登记许可未核恒挡；完整三锁 **0/17**、本地登记 **0/83** 口径不变，核查台不升锁级不冒充登记。
- `ruling=null`、`captureAllowed=false`、`firstCaptureDone=false`、`paid=false`、`productionReady=false`、`selfClosed=false`。

## 待指挥官裁
- 核查台字段/判定口径确认；OECD 官方元数据面直读派工或接受转引为据；83 源真表下发后逐源录入核查；试点首抓裁定。付费/商用停报 James。
