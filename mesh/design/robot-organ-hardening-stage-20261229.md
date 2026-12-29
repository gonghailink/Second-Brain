# 机器人手脚器官供给核硬化 stage（2026-12-29 S5 真活，本地攒批交指挥官统一推）

判定：待补——供给核缺口补齐亲测 10/10，项目仍未点名、许可证未知、档位/开关/器官名三问未答、供给仍 0/4，未下载、未首装、开关未开、不识别人脸。承 s2 供给 stage（记录 4,527B，核 13,408B `e0a469fc`+测试 5,971B `8942ba76`，已入批 77）与安卓桌面机器人融合提案：总线手脚器官候选（Freefall 家族），不另起第五系统；手机当眼耳嘴脸、开源双轮底盘当脚；会员开关默认关 fail-closed，摄像头/麦默认关，帧留用户层，人脸只追踪不识别不存模板，移动须授权、急停/断联停；逐件许可证核查+掌舵人点头前不首装。

亲读 s2 核查出可穿缺口：未知/声称字段静默吞（塞 `sellable`/`installed`/`ready` 照过）、继承字段冒充供给且原型 getter 可被触发、席名大小写/空白别名绕异席与 builder≠checker、占位变体 `pending-evidence`/`unknown-licence` 放行、项目/器官名填 `tbd` 算已点名、组件标 permissive 却挂 GPL 等 share-alike SPDX 不查、负/小数时间戳可穿新鲜窗、plan 面无裁定照计数虚增供给面、开关名可复用 matrix 等保留名、repo 段 `.`/`..` 可过、深嵌套递归可栈溢出。

stage 两件（`push-stage-s5-robot-organ/src/lib/`，目标主仓 `src/lib/`，同批推勿单推测试，**硬化超集取代 s2 同名核只推本版勿双推**，推前远端重对齐）：核 18,397B `6bbc2530…` + 测试 8,334B `e5f4089a…`。原口径全未动：四面（裁定/项目快照逐组件许可证/安全供给/呈报计划）互不连带、未裁先供不计数、unknown/share-alike/proprietary 逐件具名阻断、摄麦默认关+急停+断联停显式 true、人脸识别与模板显式 false、download/install 显式 false、掌舵人点头 required 且 asserted 显式 false、全齐只到 `ready_to_present_project_verification`，`installed/downloaded/switch_opened/helmsman_nod_by_core` 恒 false、applied 恒 0、sellable 恒 0。硬化补齐：六面闭集字段表未知整拒、声称/密钥扫描扩 sellable/charging/purchasable/applied/installed/downloaded、只读自有数据属性（继承不计数、原型 getter 不触发）、席名归一（trim+小写）、占位变体拒（含待补/未知）、permissive 须已知 permissive SPDX 闭集（MIT/Apache-2.0/BSD/ISC 等，share-alike SPDX 误标具名 mismatch、未列 SPDX fail-closed 待指挥官扩集）、毫秒正安全整数、plan 无裁定不计数、保留开关名具名拒、repo 段形校验、深度上限 32 fail-closed。

验证亲跑：临时落 sb434 vitest **10/10 绿**（原 8 + 硬化 2），临时副本已删亲核无残留；未跑全量 tsc 不冒充全绿，合成项目/许可证不冒充真项目真核查，未做任何外部抓取/下载/外联。具名不藏：开关账 start 行 ts 误写 1798516800（实际约 1798516764，差 36 秒），实物与时序以本件为准。

卡点：指挥官点名项目+裁档位/开关名/器官名+新鲜窗带证据（SPDX 闭集扩集亦归指挥官）→ 供给席逐组件供许可证证据、安全默认证据喂核复跑 4/4 → 推 stage 同批远端重对齐（只推本版）→ 呈项目核验、掌舵人点头后才谈首装（保留域：物理/首装/开关开启/收费归掌舵人，白天 12:00–20:00 指挥官操作回读四项：许可证核验/开关默认关/摄麦默认关/急停）。

硬闸不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118、facade_ready=false。不自销账，不推仓，不部署。
