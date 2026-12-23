# 备份回执派单登记有序交付前置包证据（待指挥官验收，不自销账）

归件器官 backup，接口卡五栏写死核心头与本证据，唯一操作人 liudi-s5，只读本地不派发、不真写、不真登记、不真交付、不外发、不删除、不碰凭证、不弹卡。

## 防重复实查
同名件施工前文件 0、开关账「备份回执派单登记有序」命中 0，是真新面（ERP 有序交付判 ERP 单，不混）。

## 真缺口
死信只判失败消息落点，补偿只判逆序退步与枢纽，重试只判隔多久再试——14 单登记有序交付面此前无一处实算（同分区事件乱序到达先到后序号能不能先交付/缺口未填后面的能不能跳过/水位线能不能越过缺口推进/重复序号会不会双交付/乱序缓冲无界会不会撑爆/分区之间能不能宣称全局有序/迟到旧序号怎样具名）。本包真调用上游 `receiptDispatchRegistrationDeadLetterGate` 取状态，本地有序实算，不复制死信/补偿/取消/超时/舱壁/熔断/重试/限流/幂等/查询/登记判定、不改上游本体。

## 实跑（--write，退出码 1=四证 0/4 报警态）
- 14 单逐单 11 字段，有序指纹/单号各 14 唯一、有序指纹≠死信指纹，总指纹 `dd61b3e65e21`；预期回执 326 封不与台账 27 封混计（353 整拒）、预期事件 342，真前沿 ledger+seat-ruling。
- 有序闸 12 闸提案：核查只认 liudi-s5/批准只认指挥官自批挡；受众指挥官/James/其余五席，公开未知本席自发挡；full 只指挥官、masked 只其余五席、James 只 summary；写席只认 liudi-s5 与指挥官；4 分区并行不宣称全局有序；分区内序号连续才交付、乱序缓冲；缺口不跳过具名；水位线=已连续交付最大序号只进不越缺口；重复序号去重不双交付；每分区缓冲上限 16 溢出具名不静默丢；迟到旧序号具名不重交付；缺口填齐缓冲连续段一并按序交付；输出白名单 11 字段不带事件本体；缺单 partialOrderedDelivery；单次 14/限速 10；orderedRef 异参复用挡；夜里离线挂队。
- 111 景 SIM-ONLY（23 有效/88 挡）：全登记 masked 事件 14 将交付 14 缓冲 0 水位和 14，仍 delivered=false、applied=false、closed=false、下批解锁 0（有序齐≠已交付≠已销账）；乱序逆序到达重组将交付 14；缺口（分区 0 缺序号 1）将交付 10 缓冲 3 缺口分区 1 水位和 10；重复序号去重 1 将交付 14；迟到旧序号具名 1；缓冲溢出（上限 4、20 事件）将交付 0 缓冲 4 溢出 16；单分区将交付 14 水位 14；未登记/全完成事件 0、前沿 12、full 指挥官 14 单、summary James ready 格<3；验表 exact；重复幂等 dup1；夜里/离线挂队。席位/批准/受众/级别/模式/用途 ref/salt/十宣称/分区数缓冲上限/分区序号事件/操作/单/事件空超限/写席四向/事件字段五向/输出字段四向/汇总带单带事件/单集/验表篡改六向/外发/限速/ref 复用/落库 ack 已交付已按序已处理覆盖删原件凭证宣称/353 台账相加全挡逐名。`--deliver` 拒绝 exit2 实跑验过，executable 恒 false。
- 真状态：真登记 0、真交付 0、真应用 0、真派发 0、真回执 0、计入 0、closed=false、下批解锁 0、四证 0/4；席位不一致 6 封待指挥官裁不擅自合并。

## 验证
161 pass / 0 fail（真数+111 景+闸直测乱序重组/缺口/缺口填齐/重复/溢出/分区并行+篡改 10 整拒+status 回读）；回归上游登记死信 174/0、登记查询 48/0 未破；node --check 过。

## 实物（comms-methods/）
- 核心 backup-receipt-dispatch-registration-ordered-delivery-precondition-2026-12-23-core.mjs 39058B sha `39a38b5b`
- 验证 verify-backup-receipt-dispatch-registration-ordered-delivery-precondition-2026-12-23.mjs 6935B sha `932c7b79`：161/0
- 状态 backup-receipt-dispatch-registration-ordered-delivery-precondition-status-2026-12-23.json 74730B（--write 实跑）
- 一页 backup-receipt-dispatch-registration-ordered-delivery-precondition-page-2026-12-23.md 286B（未发送）
- 证据 backup-receipt-dispatch-registration-ordered-delivery-precondition-evidence-2026-12-23.md（本文件）

## 诚实边界
有序齐≠已交付≠已应用≠已登记≠已派发≠已计入≠已销账≠下批解锁≠四证齐（仍 0/4）；flags 全 false，ruling=null。呈递事件集是提案，不证明真通道已有分区与序号，交付判定不证明下游真按序收到。待指挥官裁：有序闸 12 闸与核查/批准/写席分级、分区数 4 口径、缓冲上限 16 口径、缺口不跳过口径、水位不越缺口口径、重复去重口径、溢出具名口径、迟到具名口径、partialOrderedDelivery 标记、单次 14/限速 10、登记落点、席位不一致 6 封口径；批 2 保留域、S09/S12 workflow/secret、S10 网盘写档、S11 口令面、真删除/真交付落冷仓升 James 保留域，证据只记面名不记值。
