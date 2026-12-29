# 工具台账黄2供给核硬化 stage（2026-12-29 S5真活，本地攒批）

判定：**待补——供给核缺口补齐亲测 15/15，五项裁定未回、供给仍 0/4、两黄维持，未装机、未升级、未启用付费腿、未部署**。承黄2供给描述符 stage（核 14,866B `a974a3b3…`、测试 6,143B，vitest 8/8）：muse-xkit 本地 2.9.1 对上游 3.0.1、second-brain 生产 4.2.1 对上游 4.2.7，A1–A5/B 分段核完，五项裁定（xkit 开工/aimlapi 留删/安全热修先行或随整版/整版开工/装机时点）全未回，周查下一查不迟于 2027-01-04。

## 亲核缺口（旧核可穿）
- 未知字段静默吞：顶层塞 `sellable:1`、裁定面塞 `approved:true` 照过；密钥面只认 `credential_value`，`credential`/`private_key`/`bearer`/`token` 混入不拒；声称面漏 `installed_by_core`/`ready`/`approved`/`sellable`/`charging`/`applied`。
- 继承字段冒充供给：原型链上的 ruling/xkit 照样计数，原型 getter 在字段读取时被触发（旧扫描只看自有键）。
- 数值面：CF 窗小时 `NaN` 比较恒假直接放行、14.5 小数放行；上游测试数 141.5/141.5 判全绿；时间戳小数放行。
- 清单面：保留三件重复不具名；fork 六补丁未知件静默（保留件未知是 defect，两面不一致）；非字符串件 `String(piece)` 可触发敌意 toString。
- 席位/指针面：异席回读席写 `" s4 "` 与施工席 `S4` 字符串不等即绕异席；占位指针变体 `pending-evidence` 放行、纯重复字符指针放行。
- 时限面：周查钉死 2027-01-04 但 as_of 过期后仍判当前供给，不报 overdue。
- 保留域面：示例密码曾用且已呈报指针时 pending 已具名，但 verdict 仍可 `ready_to_present_fusion`。
- 敌意嵌套无深度上限，递归扫描可栈溢出而非 fail-closed。

## stage 两件（`push-stage-s5-tool-yellow2/src/lib/`，目标主仓 `src/lib/`，同批推勿单推测试，**硬化超集取代 s4 同名核只推本版**，推前远端重对齐）
- 核 19,225B `61a27d74…`：四面闭集字段表，未知/密钥/声称字段整拒；只复制自有数据属性进纯树（继承不计数、accessor 不触发、深度≤8/数组≤128/稀疏数组具名）；as_of/时间戳安全整数；CF 小时安全整数 12≤时<20；测试数安全整数；保留件/fork 补丁重复+未知双面具名、非字符串不 String 化；席位 trim+小写归一比异席；指针占位变体/控制字符/纯重复字符拒；as_of 过 2027-01-04 23:59 CST 具名 `weekly_check_overdue`；任一 pending_downstream（裁定 hold 或示例密码保留域）verdict 恒 pending。原口径全未动：五项闭集、版本钉死、整包覆盖显式 false、付费腿环境缺席+零请求、Keenable 默认关、安全双评估、embedding 不归因、操作人指挥官、卡合并、掌舵人放行指针；全齐只到 `ready_to_present_fusion`，`installed/paid_leg_enabled/deployed/yellow_cleared_by_core` 恒 false、`applied` 恒 0。
- 测试 10,274B `bf7cbd71…`，临时落 sb434 vitest **15/15 绿**（原 8 + 硬化 7：未知/密钥字段、继承不计数+原型 getter 不触发、NaN/小数三面、重复/未知清单、席位别名+占位变体+周查过期、示例密码已呈报仍 pending、深嵌套 fail-closed），临时副本已删、sb434 该路径干净，未跑全量 tsc 不冒充全绿；合成供给不冒充真裁定/真融合。

卡点：指挥官五项逐项回一字带证据 → 推 stage 与定版包同批 → 供给包喂本核复跑 4/4 → xkit 融合施工（禁整包覆盖、付费腿永不启用）与 second-brain 安全评估/合并预演 → 批准通道合并卡装机、CF 白天 12:00–20:00 指挥官部署、掌舵人生产放行 → 台账回填+异席回读才销黄。付费腿启用/凭证/生产放行掌舵人保留域。硬闸不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118、facade_ready=false。
