# S1 真功能交付证据：军师解锁集预备方案准备（2026-12-22，停刷模板，待指挥官验收，不自销账）

补的缺口：关键路径件只给四里程碑最小解锁集列名，未定逐项裁定信字段、部分裁定解锁口径、解锁状态机、零后悔预备细化。本件祖先闭包复算并细化。

## 实算
- 解锁集（目标+全部祖先）：全串联总判草稿 3 项、修正提案采纳 2 项、真引擎接线 3 项、接真源/总线 5 项（即关键链）；与关键路径件 milestones 逐项对版 4/4。
- 集外 2 项：个人格授权（James 独立轨，终裁归 James，不混指挥官波）、台账生产落点与留存；延期不堵里程碑。
- 现状四里程碑全 locked；每项裁定信通用 8 字段（rulingLetterId/itemName/owner/decision/scopeCovered/scopeNotCovered/effectiveAt/expiryReviewDays）+专属字段，无裁定信 id 恒 pending，部分裁定只解锁覆盖面。
- 解锁≠放行：合成全 ruled 只到 unlocked-pending-execution-ruling，executionAllowed 恒 false，接真源/走总线须另有执行裁定信。
- 零后悔预备 W1-W5（承关键路径件列名）逐件注入点/验收闸/停报，只列未执行。裁定过期重确认 30 天为提案。

## 实物（驾驶舱 files/）
- 核心 duanshi-unlock-set-prep-scheme-core.mjs 6,879B sha256 `6d18beb7`
- 方案件 duanshi-unlock-set-prep-scheme-2026-12-22.json 10,525B sha `45b54d82`（核心实跑生成）
- 验证 verify-duanshi-unlock-set-prep-scheme.mjs sha `0946eb87`：实跑两遍 16 pass / 0 fail，追加后回读复跑仍 16/0；回归关键路径 verify 21/0 未破
- 界面节 duanshi-unlock-set-prep-scheme-section.html 1,578B sha `e6e78f58` 已追加进驾驶舱 1 处，真按钮+localStorage

## 守卫自查
追加前 chair-pre-append-guard.mjs pass exit 0；追加后驾驶舱 5,039,492B（并行增长，报告时重数），本节 1 处、重复元素 id 0、坏锚点 0、section 开闭平衡。

## 边界照实
ruling=null、amount=null、executed=0、executionAllowed=false、productionReady=false、strategistApiForSale=false、selfClosed=false。未部署、不接真源/总线、无真用户数据，截图未做。校验器拒 12 类（自代裁/已执行/生产就绪/解锁当放行/金额/API 外卖/解锁集缩水/缺裁定信字段/预备冒称已执行/James 混轨/凭证字段/自销账）。

待指挥官裁：四里程碑解锁集口径确认、逐项裁定信字段定版、部分裁定登记落点、裁定过期天数、零后悔 W1-W5 开工确认、集外两项延期登记；个人格归 James。
