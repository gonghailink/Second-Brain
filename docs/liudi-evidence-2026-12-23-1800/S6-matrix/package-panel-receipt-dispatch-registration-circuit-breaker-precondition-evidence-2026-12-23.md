# 套餐派单登记熔断器前置包证据（S6，2026-12-23）

归件器官会员+面板。唯一操作人 liudi-s6。只读本地不登记不真熔断不真执行不派发不追加本体不点亮不部署不公开不收费不删除不碰凭证值不外发不外带调用本体，`price=null`，价格与全部数值会员系统自主设置不写死，军师API不外卖。待指挥官验收，不自销账。

## 接口卡五栏（与核心头同文）

- 输入：上游真导入登记重试退避 retrySpecs()/OPERATIONS/WRITE_SEATS、登记水印 receiptDispatchRegistrationWatermarkGate()/manifestFor()/RESULT_FIELDS/TIERS/tierChecks()/SALT_REF、登记查询 deriveStates() 与登记 slips() 依赖边——13单 S6-ORD-R01..R13、预期回执363封（不与台账36封混计，价格1封链外单独）、全登记ready只dispatch1单；四档正本 PACKAGE_FOUR_TIERS.md 经 tierChecks 回读核对19/19（CMD20261223061，旧三档作废，中档=个人开发者）；价格与全部数值（容量/互联台数/群数量/入门数据源数量等）会员系统自主设置不写死、改数值不重新发布版本，表内为当前默认值（James 16:23/16:26/16:28/16:31）；熔断器仅 SIM-ONLY 本地呈递调用链测算（真登记0真熔断0真执行0，不持有盐值不外发不外带调用本体，熔断齐不证明真通道已有熔断器或下游真被保护）；price=null；不复制重试/幂等/乐观并发/限流/矩阵/分片/水印/脱敏/查询/登记判定不改上游本体（7,522,363B未动），只判13单登记熔断器面，视图行真调用上游水印闸取标记行、依赖边 slips()真取。
- 输出：熔断器规格13单逐单12字段（序/步/单号/依赖数/预期回执/裁席/登记席/单指纹/重试指纹/熔断策略/熔断规则/熔断指纹），预期回执363封；熔断器闸12闸提案（核查只认liudi-s6、批准只认指挥官approve非附条件+独立letterRef不复用circuitRef、自批挡；受众指挥官/James/其余五席，公开未知本席自发挡；级别承水印闸full只指挥官、masked只其余五席、James只summary，级别受众不对版整拒；写席只认liudi-s6与指挥官；每单独立熔断不全局共享，滚动窗默认20（5-100）、最小量默认10（1-50且不超窗），量未达不开路；失败率阈值默认50%（10-90）或慢调用率阈值默认50%（10-90，慢界默认1000ms）任一达标开路；开路后快拒走降级、降级不冒充成功；休眠默认30000ms（1000-300000）后半开，探针默认3个（1-10）全成功才关闭、任一探针失败立即重开；excluded-4xx/auth不计入窗口不触发；输出白名单11字段不带调用本体/防重码/letterRef/证据；缺单标partialCircuitBreaker；整批一错全拒；载荷白名单7字段；单次13单/调用130条、限速10；夜里离线挂队不测算；重复幂等circuitRef异参复用挡；只读不产生ack不宣称已熔断已执行）；判定 receipt-dispatch-registration-circuit-breaker-precondition-awaiting-policy。
- 字段：circuitSpecs[]；tiers[]；tierChecks[]；scenarios[]；totals；trueRegistered=0；trueTripped=0；trueDispatched=0；counted=0；closed=0；nextBatchUnlocked=0；appendedDrafts=0/15；litDrafts=0/15；pending_unique_total=null；price=null；applied/appendedToBody/panelLit/deployed/publicOpen/charging/accepted/tripped/executed/registered/credentialTouched/deleted=false。
- 错误态：circuit_missing_field:*/checker_blocked:*/approver_blocked:*/self_approve_blocked/audience_blocked:*/level_blocked:*/level_audience_mismatch:*/mode_blocked:*/failure_threshold_blocked:*/slow_threshold_blocked:*/min_volume_blocked:*/window_blocked:*/sleep_window_blocked:*/probe_permits_blocked:*/slow_call_blocked:*/outcome_unknown:*/call_no_blocked:*/call_sequence_gap:*/call_duplicate:*/call_time_regression:*/duration_blocked:*/duration_outcome_mismatch:*/writer_blocked:*/call_unknown:*/call_outside_steps:*/calls_empty/calls_over_cap/call_extra_field:*/presented_missing/presented_mismatch:*/presented_extra_field:*/presented_in_plan/completed_without_registration:*/step_unknown:*/steps_missing/steps_empty/steps_over_cap/step_duplicate:*/summary_with_steps/circuit_output_extra_field:*/type_unknown:*/reason_missing/purpose_missing/approval_not_approve/approval_conditional/approval_letter_missing/approval_letter_reused/manifest_rows_drift/manifest_expected_drift/manifest_checksum_drift/payload_extra_field:*/rate_over_cap/ack_claim/overwrite_claim/delete_claim/tier_unknown:*/tier_calibre_mismatch:*/values_hardcoded_claim/price_hardcoded_claim/no_breaker_claim/global_shared_breaker_claim/fallback_as_success_claim/count_excluded_claim/never_open_claim/instant_half_open_claim/unlimited_probes_claim/closed_claim/dispatched_claim/registered_claim/tripped_claim/applied_claim/executed_claim/external_destination_claim/charging_claim/executable_claim/credential_key:*/price_field/extra_field:*/circuit_ref_reused。
- 验收数：verify-package-panel-receipt-dispatch-registration-circuit-breaker-precondition.mjs 全过（198/0）。

## 防重复实查

施工前同名套餐件0、开关账「套餐派单登记熔断」命中0，是真新面（ERP同名件判ERP单，不混）。

## 真缺口

重试退避只判失败隔多久再试，限流只判三层配额，舱壁类面在备份/ERP判各自单——13单登记熔断器面此前无一处实算（下游持续失败还硬打会不会雪崩/失败率多少开路/量太小误开/慢调用拖死/开路后快拒还是排队等死/降级冒充成功/多久试探恢复/探针多少/4xx算不算失败/一单开路会不会连累其它单）。本包真调用上游水印闸取视图行，本地熔断实算，不复制重试/幂等/乐观并发/限流/矩阵/分片/水印/脱敏/查询/登记判定、不改上游本体、不持有盐值、不外带调用本体。

## 实跑（--write，exit0）

- 13单逐单12字段，熔断/重试指纹各13唯一且熔断≠重试，总指纹 `422bcaeeda23`，熔断校验和 `3319f1cada7e`，清单校验和 `8171bc7cbc3b`；预期回执363封不与台账36封混计，价格1封链外单独，依赖边17，全登记ready1。
- 熔断器闸12闸提案：核查只认liudi-s6、批准只认指挥官approve非附条件+独立letterRef不复用circuitRef、自批挡；受众指挥官/James/其余五席，公开未知本席自发挡；级别承水印闸full只指挥官、masked只其余五席、James只summary，级别受众不对版整拒；写席只认liudi-s6与指挥官；每单独立熔断不全局共享，滚动窗默认20、最小量默认10量未达不开路；失败率50%或慢调用率50%（慢界1000ms）任一达标开路；开路快拒走降级不冒充成功；休眠30000ms后半开，探针3个全成功才关闭、任一失败立即重开；excluded-4xx/auth不计入；输出白名单11字段；缺单标partialCircuitBreaker；整批一错全拒；载荷白名单7字段；单次13单/调用130条、限速10；夜里离线挂队；重复幂等circuitRef异参复用挡。
- 四档正本核对19/19全中（免费4M/入门300M互联2台自选1源/中级1G互联5台1群=个人开发者/高级10G10群）；旧三档中档10台、中档对象错、数值写死/价格写死宣称整拒（容量/台数/群数量/入门数据源数量全可设置、改数值不重新发布版本）。
- 130景SIM-ONLY（34有效/96挡）：全登记masked放行13关13开0（露出10抑制3），仍tripped=false、applied=false、closed0、下批解锁0（熔断齐≠已熔断≠已销账）；未登记13、全完成放行0、前沿11、full指挥官13、summary James 1行（ready格<3、waiting12精确）；10连失败开路1关12放行22、开路快拒2降级2、半开探针3全成功恢复关13、探针失败重开（开路2次/快拒1）、半开待定1、慢调用10开路、4xx/auth各10不计不开、9失败量未达不开、失败率恰50开路/40不开、最小量1时13单全开、窗5/休眠1000/探针1边界、verify exact/字段子集/限速边界/重复幂等valid；夜里离线挂队。核查/批准/受众/级别/阈值/最小量/窗/休眠/探针/慢界/结果类/序号跳号重复/时刻倒退/时长与慢界不对版/操作/写席四向/调用未知集外空超限额外字段/无熔断·全局共享·降级冒充成功·计4xx·永不开·即时半开·无限探针宣称/验呈递篡改/steps/汇总带单/完成未登记/清单三漂移/载荷输出字段/限速/ack/宣称/覆盖/删原件/旧三档/对象错/数值价格写死/closed/凭证/price/ref复用全挡逐名（挡96景）。`--trip`拒绝exit2实跑验过，executable恒false。
- 真状态：真登记0、真熔断0、真执行0、真派发0、计入0、closed0、下批解锁0、已追加0/15、已点亮0/15。

## 验证

198 pass / 0 fail（真数+130景+挡景逐名+闸直测开路/量未达/4xx不计/半开恢复+篡改10整拒+status回读）；回归上游登记重试 226/0、登记水印 121/0 未破；node --check过。

## 实物（驾驶舱files/）

- 核心 package-panel-receipt-dispatch-registration-circuit-breaker-precondition-core.mjs 47872B sha `1ae0bfc1`
- 验证 verify-package-panel-receipt-dispatch-registration-circuit-breaker-precondition.mjs 10219B sha `d267c249`：198/0
- 状态 package-panel-receipt-dispatch-registration-circuit-breaker-precondition-status-2026-12-23.json 121408B（--write实跑）
- 一页 package-panel-receipt-dispatch-registration-circuit-breaker-precondition-page-2026-12-23.md（未发送）
- 证据 本文件

## 诚实边界

熔断器齐≠已熔断≠已执行≠已登记≠已派发≠已计入≠已追加≠已点亮≠已销账≠下批解锁≠可收费≠已删除；appendReady=false，synthetic=true，boundary全false，price=null，ruling=null，pending_unique_total=null。呈递调用链是提案，不证明真通道已有熔断器，开路判定不证明下游真被保护，不外带调用本体。待指挥官裁：12闸与核查批准写席分级、窗20最小量10口径、失败率50慢率50慢界1000口径、休眠30000口径、探针3口径、4xx不计口径、降级不冒充成功口径、partialCircuitBreaker标记、限速10、登记落点；价格与全部数值会员系统灵活自主设置不写死、具体数按发达国家收入+大厂对比+先收未来钱定（James未定），收款开通与真盐值创建/保管升James。
