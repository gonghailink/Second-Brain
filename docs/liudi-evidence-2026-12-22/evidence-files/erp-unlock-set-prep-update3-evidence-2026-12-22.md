# S4 ERP解锁集预备更新v3 证据（2026-12-22，停刷模板，待指挥官验收，不自销账）

本地样机，金额全合成，未部署、未接真账。唯一操作人 S4。

## 补的缺口
解锁v2未回链零后悔更新v2逐件一致性；晨包登记22件/329（零后悔v2登记23件/348）已过期，现晨包24件375/0；逐里程碑预备覆盖未算。本件四方对账，v2原件不改不删。

## 实算结果
- W1-W5逐件十查（名/依赖/建成就绪/执行门对版/零后悔一致/owner/注入字段/停报/未执行/不可注入）一致 **5/5**，预备建成且就绪 5/5，注入序三源对版，现状可注入 **0/5**，三里程碑全 locked。
- 逐里程碑覆盖：M0启动闸 covered0/uncovered[P12]；M1反结账链 covered4/uncovered[P12,P3]；M2披露链 covered6/uncovered[P12,P3]。解锁并集8项预备覆盖6项，无预备挂载 P12/P3 逐名登记，补预备与否待指挥官裁，不垫绿。
- 新鲜度：`morningStale=true` 如实登记刷新，晨包计数下限口径（>=24件/>=375/待裁12）防互嵌振荡。
- 合成模拟：无裁定可注入0；仅P1→W1；P11 partial→W5不可注入且M2 locked；全依赖裁→可注入5/5但里程碑仍locked；全解锁裁→三里程碑unlocked但 `constructionAllowed/executionAllowed` 恒false（解锁/注入≠放行）。

## 实物（驾驶舱 files/）
- 核心 `erp-unlock-set-prep-update3-core.mjs` 7,558B sha256 `ee8dbb24`
- 生成器 `erp-unlock-set-prep-update3-plan.mjs` 753B sha `1d7433e0`；方案件 `erp-unlock-set-prep-update3-2026-12-22.json` 12,159B sha `d6676a69`（generatedAt随重跑变，核心实跑生成）
- 验证 `verify-erp-unlock-set-prep-update3.mjs` 4,056B sha `9fad25fc`：实跑两遍 **24 pass / 0 fail**（含校验器拒15类），记账后回读复跑见开关账；回归解锁v2 19/0、零后悔v2 27/0未破
- 界面节 `erp-unlock-set-prep-update3-section.html` 1,425B sha `71aac380` 已追加进驾驶舱1处，真按钮+localStorage

## 守卫自查
追加前 `chair-pre-append-guard.mjs erp-unlock-set-prep-update3` pass exit 0；追加后深查驾驶舱 5,053,056B（并行增长，报告时重数）、本节1处、重复元素id 0、坏锚点0、section 2842/2842平衡。改前快照 `/tmp/s4-unlock3-bak/`。

## 边界照实
`ruling=null`、`executed=false`、`executionAllowed=false`、`constructionAllowed=false`、`productionReady=false`、金额null；截图未做（装机须批准）。

待指挥官裁：v3四方对账与逐里程碑覆盖口径确认、P12/P3补预备与否、W1-W5注入序与正式执行确认、逐件注入字段定版、部分裁定登记落点；P5凭证分档/P11对外开闸报James。
