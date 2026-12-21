# S6 真功能证据：驾驶舱部署清单更新核查（2026-12-22）

停刷模板，待指挥官验收，不自销账。只核查更新，不部署、不代裁。

## 发现的过期（实查）
- G11 全量回归详情仍写「未跑全量」，未记 T0/T1 已真跑 40/40（cockpit-regression-t0t1-run-2026-12-22.json，ranAt 2026-12-21T20:57:55.796Z，fullRunDone=false）。
- 界面节内嵌样本 7/2/5 为旧数，与快照 8/1/5 不对平，file:// 回退会显过期数。
- 快照本体 5,008,914B 已过期（并行增长）。

## 更新动作
1. 核心 collectReal 新增实读回归运行件 + 全量方案件 verifyCount，G11 详情动态生成：「T0/T1 已真跑 40/40 全绿；T2 全量 3806 件未跑待裁，不冒充全跑」，状态仍 pending-ruling；快照新增 regression 字段（fullRunDone=false）。
2. autorescan --once 后核心实跑重生成快照：本体 5,025,416B、section id 2814/2814 唯一、重复元素 id 0、坏脚本 0、坏锚点 0。
3. 内嵌样本原地同步新数 9/0/5（节文件与驾驶舱各唯一命中 1 处）；守卫对既有 id 拒重复追加（duplicate-id，exit 2），新脚本探针过守卫 pass exit 0。
4. 验证补 2 测（G11 记 T0/T1 不冒充全量、内嵌样本与快照对平），实跑 18 pass / 0 fail。
5. 过程如实：首跑快照曾抓到并行追加重复 id era-out ×2（G2 blocked），复查时已被并行线修掉（现 1 处），重扫后重复 0。

## 更新后实数（2026-12-22 05:02 CST，并行增长报告时重数）
- 十四闸 pass 9（结构/重复/脚本/锚点/索引 fresh/外部登记 fresh/守卫/快照/停刷模板真功能 118 模板 0）、blocked 0、pending 5（截图装机批准/T2 全量 3806 未跑/法律定价 James/指挥官验收/部署裁定）。
- G5/G6 fresh 为 autorescan 后瞬时对平，并行六线持续写入会秒级再 stale，部署前静默窗重扫，如实不冒充常绿。
- deployAllowed=false、productionReady=false、selfClosed=false、ruling=null。

## 实物（驾驶舱 files/）
- 核心 cockpit-predeploy-checklist-core.mjs 8,666B sha256 前缀 11733d1d
- 快照 cockpit-predeploy-checklist-2026-12-22.json 3,372B sha 前缀 4aff731c（核心实跑生成）
- 验证 verify-cockpit-predeploy-checklist.mjs 4,455B sha 前缀 73696840，18/0
- 界面节 cockpit-predeploy-checklist-section.html 1,414B sha 前缀 e58090b9

待指挥官裁：autorescan 挂法（追加后调用消秒级 stale）、T2 全量时点与范围、T3 装机批准、部署目标与时点；法律与定价报 James。
