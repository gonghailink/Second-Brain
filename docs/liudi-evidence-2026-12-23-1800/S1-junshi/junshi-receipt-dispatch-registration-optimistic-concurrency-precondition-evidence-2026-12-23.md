# 军师回执派单登记乐观并发前置包证据（S1，2026-12-23）

状态：待指挥官验收，不自销账。归件器官军师+面板，唯一操作人 liudi-s1。只读本地不放行、不接真源、不点亮、不追加本体、不部署、不真应用、不真执行、不外发、不登记、不删原件、不碰凭证值、不持有盐值。军师 API 不外卖，终裁 James。

## 接口卡五栏
1. 归件器官：军师+面板。
2. 输入：回执链13单登记限流配额规格（rateLimitSpecs 真导入）+ 登记限流闸（registrationRateLimitGate 真调用交叉对版，内含水印/权限矩阵）+ 乐观并发请求（核查席/批准席/受众/级别/用途/saltRef名/k/单集/optimisticRef/mode/writeSeat/writes/currentVersions/retryAttempt/reread/presentedCas/outputFields）。
3. 输出：13单登记乐观并发规格（12字段）+ CAS闸判定（见下12闸提案），输出白名单11字段不带写集本体/防重码/letterRef/证据，缺单 partialOptimisticConcurrency。
4. 唯一操作人：liudi-s1。
5. 边界：CAS齐≠已应用≠已登记≠已派发≠已放行≠已点亮≠已销账≠下批解锁≠已接真源（真路0）；executable 恒 false。

## 防重复实查
同名件施工前文件0、开关账「军师回执派单登记乐观」命中0，是真新面（ERP/套餐/备份同名件判各自单，不混）。

## 真缺口
限流配额只判三层配额与 Retry-After，权限矩阵只判逐格定级，各登记面闸只各自声明 ref 异参复用挡——13单登记乐观并发面此前无实算：两席同读一单后先后写谁赢、盲写怎样挡、陈旧版本逐单冲突还是后写覆盖、未来版本伪造、同批同单自冲突、已完成终态写、版本跳版/回退宣称、冲突后不重读重试、整批一单冲突其余应用还是原子不应用。本包真调用上游 registrationRateLimitGate 交叉对版，本地 CAS 实算，不复制限流/矩阵/水印/脱敏/查询/登记判定、不改上游本体（7,522,363B 未动）。

## 实跑（--write，exit0）
- 13单逐单12字段，乐观并发指纹/限流指纹/单号各13唯一且乐观并发≠限流，总指纹 `5e8c7bf05aff`，CAS校验和 `040b123f9676`；载荷410、回执41（指挥官37/James4）不混计，台账外1封单列待裁；82单零预期靠回读判据；载荷分桶低3单/高10单。
- CAS闸12闸提案：核查只认 liudi-s1、批准只认指挥官 approve 非附条件独立信（自批挡、James只汇总）；受众指挥官/其余五席/James，公开未知本席自发挡；级别承水印闸 full 只指挥官/masked 只其余五席/summary 只 James 与指挥官；用途+optimisticRef+saltRef名必填只记名 `saltref:liudi-s1-reg-redact-v1`，盐值/标记钥/映射表/CAS本体/写集本体整拒；写席只认 liudi-s1 与指挥官，James只汇总、同席/公开/未知作写席整拒；每写必带 expectedVersion，盲写整拒、版本非负整数；版本基底未登记0/已登记1/已完成2，陈旧版本逐单具名冲突、整批原子不应用不后写覆盖；未来版本整拒、同批同单重复整拒、未知单整拒；已完成终态不可写，版本只增新版本=当前+1，跳版/回退/强制覆盖宣称整拒；冲突重试须重读、上限3次；呈递CAS表篡改逐名检出；输出白名单11字段；缺单 partialOptimisticConcurrency；单次13/限速10，k2-5默认3承脱敏抑制；夜里离线挂队不测算；重复幂等 optimisticRef 异参复用挡。
- 110景 SIM-ONLY：全登记 masked 写13单对版13冲突0将应用13、版本和13→26，仍 casApplied=false、applied=false、executed=false、registered=false、closed=false、下批解锁0（CAS齐≠已应用≠已销账）；未登记版本和0→13；全完成写0终态13；前沿对版12终态1将应用12（露出9抑制4）；指挥官 full 13行；James summary ready格`<3`；陈旧1单对版12冲突1整批将应用0、陈旧13单全冲突；并发 bump 后对版13版本和14→27；指挥官写席/重试重读与上限边界/新版本宣称对版 valid；部分3单 partialOptimisticConcurrency；验CAS表 exact 对版，版本和/完成数/校验和篡改与多余字段逐名检出；重复幂等 dup1；夜里/离线挂队 cas 为 null。盲写两向/强制覆盖/未来负小数版本/同批重复/未知单/写集空超限非数组/写席四向/终态写宣称/跳版回退/重试不重读超限负数/当前版本未知单非法/写字段防重码letterRef证据载荷/席位批准受众级别模式用途salt/盐值CAS写集本体/k/输出字段/单集/汇总带单/验呈递缺失/限速/ref复用/上游无效/ack/真应用已应用执行宣称/外发/覆盖/删原件/凭证/宣称全挡逐名。`--apply` 拒绝 exit2 实跑验过，executable 恒 false。
- 真状态：真登记0、真CAS应用0、真执行0、派发0、计入0、放行路0/5、放行波0/5、点亮0/31、真路0、未关闭、未删除、未碰凭证值，结论 null。

## 验证
- 本包 verify：**148 pass / 0 fail**（真数+110景+挡景逐名+闸直测版本基底三态/CAS对版与陈旧原子/终态/盲写+篡改15整拒+status回读）。
- 回归上游登记限流配额：**152 pass / 0 fail** 未破；node --check 过。
- 开关账记交付 S1（见账本，ts 以落账为准）回读命中1行。

## 实物（驾驶舱 files/）
- 核心 junshi-receipt-dispatch-registration-optimistic-concurrency-precondition-core.mjs 37324B sha `1d2a5ad7`
- 验证 verify-junshi-receipt-dispatch-registration-optimistic-concurrency-precondition.mjs 10204B sha `b78144de`：148/0
- 状态 junshi-receipt-dispatch-registration-optimistic-concurrency-precondition-status-2026-12-23.json 106442B（--write 实跑）
- 一页 junshi-receipt-dispatch-registration-optimistic-concurrency-precondition-page-2026-12-23.md（未发送）
- 证据 本文件

## 诚实边界与待裁
CAS齐≠已应用≠已登记≠已派发≠已放行≠已点亮≠已销账≠下批解锁≠已接真源（真路0）；boundary 全 false，skeletonOnly/synthetic=true，conclusion=null，ruling=null，pending_unique_total=null，finalRuling=james。版本基底是状态派生提案，不证明真存储已有版本列，CAS判定不证明下游真已应用。待指挥官裁：CAS闸12闸与核查/批准/写席分级（自批挡）、版本基底0/1/2口径、陈旧整批原子不应用口径、未来版本硬挡、已完成终态挡、重试须重读与上限3、partialOptimisticConcurrency 标记、单次13/限速10、登记落点；真盐值创建/保管、真应用外发与 user-auth 聚合门槛、商用面升 James，证据只记面名不记值。
