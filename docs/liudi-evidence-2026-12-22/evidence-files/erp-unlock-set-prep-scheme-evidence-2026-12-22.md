# S4 交付证据：ERP 解锁集预备方案守卫自查（2026-12-22）

停刷模板，待指挥官验收，不自销账。本地样机，金额全合成，未部署、未接真账。

## 补的缺口
关键路径件只给最小解锁集（启动 P12／反结账链 P1,P2,P3,P8,P9／披露链再加 P10,P11）与裁前零后悔预备列名；每项裁定信必带字段、部分裁定解锁面、预备件注入点/验收闸/停报、解锁状态机无规格。本件逐项定规格。

## 实物（驾驶舱 files/）
- 核心 `erp-unlock-set-prep-scheme-core.mjs` 7,858B sha256 前缀 `16aa1df3`：实读关键路径件对版（12 项错位报错）、三里程碑解锁集、8 项裁定字段表（rulingLetterId 恒必填）、部分裁定口径、零后悔预备 5 件、解锁状态机 assessUnlock（pending/partial/ruled，解锁≠放行施工 constructionAllowed 恒 false）、提案校验器。
- 方案件 `erp-unlock-set-prep-scheme-2026-12-22.json` 6,825B sha `18b0f08d`（核心实跑生成，generatedAt 随重跑变）。
- 验证 `verify-erp-unlock-set-prep-scheme.mjs` sha `111c6b94`：实跑 **14 pass / 0 fail**，追加后回读复跑仍 14/0。
- 界面节 `erp-unlock-set-prep-scheme-section.html` 1,719B sha `7068a1fb` 已追加进驾驶舱 1 处：已裁项/里程碑输入+真按钮+localStorage。

## 要点
- 现状实算：全 pending，三里程碑均未解锁，缺项逐名不垫绿。
- 缺裁定信 id 不记已裁；部分裁定不解锁；全裁带信 id 才解锁且施工恒不放行。
- 校验器拒：自代裁/冒称已执行/生产就绪/接真账/金额非 null/解锁即施工/对外开闸非 James/凭证分档非 James/无信 id 记已裁/冒称已解锁。

## 守卫自查
追加前 `chair-pre-append-guard.mjs erp-unlock-set-prep-scheme <抽出脚本>` pass=true exit 0；追加后驾驶舱 5,035,336B（并行增长，报告时重数），本节 1 处、重复元素 id 0、坏锚点 0。

## 边界照实
`ruling=null`、`executed=false`、`constructionAllowed=false`、`productionReady=false`、金额 null；截图未做（装机须批准）。

## 待指挥官裁
P12 元裁定先裁确认、逐项裁定字段定版、部分裁定登记落点、零后悔预备 5 件开工确认；P11 对外开闸与 P5 凭证分档报 James。
