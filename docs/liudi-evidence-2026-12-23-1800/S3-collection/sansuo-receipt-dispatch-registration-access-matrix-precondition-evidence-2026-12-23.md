# 采集派单登记权限矩阵前置包证据（2026-12-23，S3，待指挥官验收，不自销账）

## 接口卡五栏
- ①归件：器官 collection+总线（S3采集线）。
- ②输入：真调用上游派单登记分片传输 `registrationShardTransferGate` + 水印 `registrationWatermarkGate` 取状态（14单/预期782封）；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费不删除不真登记不真授权不真执行不外发，不碰凭证值，不持有盐值/标记钥，不外带矩阵本体/行内容。
- ③输出：14单登记权限矩阵面——30操作×9席位270格逐格定级、执行格恒0、越权提级逐名挡、通配/转授挡、临时授权不超本格、呈递矩阵篡改逐名、缺单 partialAccessMatrix、载荷白名单、限速、幂等、夜里离线挂队。
- ④唯一操作人：liudi-s3（登记席提案）；不自销账不自验收。C波三路与涉钱/商用/售卖面升 James，charging=false，price=null。
- ⑤验收：verify 全过+证据回读；真登记0、真授权0、真执行0、完整三锁0/17、登记0/83。

## 防重复实查
同名件施工前文件0（备份/ERP权限矩阵判各自单，不混）、开关账「采集派单登记权限」命中0，是真新面。

## 真缺口
各登记面闸只各自声明席位分级（谁提谁批谁看哪级），分片传输只判逐片重组，水印只判逐行标记，脱敏只判谁看哪级——14单登记权限矩阵面此前无一处实算（30操作对9席位逐格谁能提议/批准/看脱敏/看汇总/全拒无总表，越权提级、通配授权、临时授权超格、转授链、呈递矩阵篡改无实算）。本包真调用上游分片/水印闸取状态，本地逐格实算，不复制分片/水印/脱敏/查询/登记判定、不改上游本体。

## 实跑（--write，exit0）
- 14单逐单11字段，权限矩阵/分片传输指纹/单号各14唯一且权限矩阵≠分片传输，总指纹 `c5944182646b`；预期回执782封不与台账65封混计；依赖边16条；分桶低2单/高12单。
- 矩阵：30操作（audit…shard-transfer）×9席位（commander/james/liudi-s1..s6/public）=270格：approve30（指挥官）、propose30（登记席 liudi-s3，不自批）、view-masked150（其余五席）、view-summary30（James）、deny30（公开）、execute0（执行格恒0，批准≠执行）。
- 权限矩阵闸12闸提案：登记席只提议、真授权只认指挥官 approve 非附条件+独立 letterRef 不复用 accessMatrixRef、自批挡、James 只汇总；受众分级承水印 full 只指挥官/masked 只其余五席/James 只 summary；逐格核查提级逐名挡、降级 deny 放行；通配席位/操作整拒；临时授权只认指挥官授出、单操作具名、期限1-720小时、不超本格定级、永久授权整拒；转授链整拒；呈递矩阵计数/校验和篡改逐名；载荷白名单11字段不带防重码/letterRef/证据/矩阵本体；缺单 partialAccessMatrix；单次14/限速10；夜里离线挂队；ref 异参复用挡。
- 100景 SIM-ONLY：masked 未登记露出12抑制2、checkedCells270、escalation0、executeCells0，仍 authorized=false、executed=false、closed=false、下批解锁0（**矩阵齐≠已授权≠已执行≠已销账**）；全登记/全完成/前沿/部分3 partialAccessMatrix/k2露出14/full指挥官14/James汇总；逐格核查五席定级+降级 deny 放行；临时授权格内/1小时/720小时边界 valid；验矩阵 exact 错误0、校验和/格数/执行格篡改/多余字段各检出1；提议0/重复幂等/夜里离线挂队 valid。提级八向（登记席 approve/full、五席 propose/full、James masked、公开 masked、指挥官/登记席 execute）/通配两向/核查席操作级别未知/重复/空/多余字段/授权非指挥官/超格/execute/期限0-721-小数/永久/转授/通配/受授未知/矩阵本体/行内容/级别错配六向/公开/自分享/权限席错/盐值映射表/k/用途白名单/无批准自批附条件信复用/真授权真执行外发/未知重复空单/汇总带单/限速11/字段/错误计数漂移/ref复用/ack·宣称/凭证·私钥键全挡逐名。`--authorize` 拒绝 exit2 实跑验过，executable 恒 false。
- 真状态：真登记0、真授权0、真执行0、真派发0、计入0、closed=false、下批解锁0；完整三锁0/17、登记0/83、captureAllowed/inLake/supplied/charging=false、price=null。

## 验证
- **152 pass / 0 fail**（真数+100景边界+逐格直测五席定级/无执行格/规范矩阵校验和/核查聚合提级2降级放行+篡改12整拒+status回读）。
- 回归上游登记分片传输 **172/0**、登记查询 **60/0** 未破；node --check 过。

## 实物（comms-methods/）
- 核心 sansuo-receipt-dispatch-registration-access-matrix-precondition-core.mjs 34376B sha `94422434`
- 验证 verify-sansuo-receipt-dispatch-registration-access-matrix-precondition.mjs 4417B sha `058b3d54`：152/0
- 状态 sansuo-receipt-dispatch-registration-access-matrix-precondition-status-2026-12-23.json 77118B（--write 实跑）
- 一页 sansuo-receipt-dispatch-registration-access-matrix-precondition-page-2026-12-23.md 334B（未发送）
- 证据 本文件

## 诚实边界
矩阵齐≠已授权≠已执行≠已登记≠已派发≠已计入≠已销账≠下批自动解锁≠已供数≠已售卖≠已删除；半锁明示不冒充完整三锁，ruling=null，pending_unique_total=null，registered/authorized/executed/dispatched/accepted/closed/cardShown/deleted 全 false。逐格定级只是前置提案，真授权系统与真执行未证，不外带矩阵本体。
待指挥官裁：权限矩阵闸12闸与提议/批准分级、30操作清单与9席位定级口径、执行格恒0口径、提级挡降级放行口径、通配整拒口径、临时授权期限1-720小时与不超本格口径、转授整拒口径、partialAccessMatrix 标记、单次14/限速10、登记落点；C波三路与涉钱/商用/售卖面升 James，裁前不弹卡不派发不销账不收费不删除，证据只记面名不记值。
