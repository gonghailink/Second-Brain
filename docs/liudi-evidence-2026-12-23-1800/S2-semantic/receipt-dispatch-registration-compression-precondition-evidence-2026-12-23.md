# 语义派单登记压缩前置包证据（S2，2026-12-23，待指挥官验收不自销账）

归件器官 semantic+总线。接口卡五栏写死核心头与本证据，唯一操作人 liudi-s2，
只读本地不派发不销账不验收不供数不入湖不首抓不弹卡不售卖不收费不删除
不真压缩落盘不真恢复，不碰凭证值/字典材料，商用升 James，price=null。

## 防重复实查
同名件施工前文件 0（仅 hard-image-compression/quantization 评估件判图片/
量化压缩，不混）、开关账「语义派单登记压缩」命中 0，是真新面。

## 真缺口
登记水印只判逐行标记绑定，脱敏只判谁看哪级，查询只判逐查——13 单登记
压缩面此前无一处实算：谁压缩谁批准、算法白名单与 none/弱算法降级、
dictRef 只记名混字典材料明文压缩体怎样挡、压缩清单（原大小/压缩大小/
校验和）绑定防调包、输出上限与膨胀比、篡改调包重放逐单具名、整批全拒、
部分压缩标记。本包真调用上游水印件 slips 与通知件状态派生聚合，规范载荷
只在内存真压缩测算大小与校验和（gzip/bzip2/lzma），不外带明文/压缩体，
不持有任何凭证值/字典材料，不复制水印/脱敏/解密/加密/签名/校验/查询/
登记判定、不改上游本体。

## 实跑（--write，exit 0）
- 13 单逐单 13 字段，单号/指纹/脱敏/水印/压缩指纹各 13 唯一，
  总指纹 c329b345ffff；预期回执 3793 封提案（层单各 379、派发/总对账/
  关闭核各 1），不与台账 379 封混计，台账外 2 封计法仍待裁。
- 压缩闸 12 闸提案：提案席只认 liudi-s2、批准只认指挥官 approve 非附条件
  +独立 approval_ref 不复用 compression_ref、自批挡；受众指挥官明细+汇总、
  James 与同席汇总、同席 masked 明细、公开未知挡；类型 detail/summary；
  级别受众 full 只指挥官、masked 只其余五席、summary 只 James/指挥官/同席，
  不对版逐单具名；可见字段钉版 full7/masked4/summary3，明文/压缩体/原值
  字段整拒；算法白名单 gzip-6/bzip2-9/lzma-6，none/弱算法降级整拒；
  dictRef 只记名 semantic-reg-compress-dict-ref-v1，字典材料/明文/压缩体
  字段整拒；清单摘要绑定算法+dictRef+受众+级别+单号+步+水印指纹+原大小+
  压缩大小+压缩体校验和，压缩大小逐单对版、上限 1MiB、膨胀比不超 100，
  篡改/调包/重放逐单具名；记录白名单 8 字段；缺单 partialCompression；
  整批一错全拒 compress_now=0；错误逐单聚合、presented_error_count 对版；
  载荷白名单 7 字段不带防重码/letter_ref/证据/明文/压缩体；原因白名单
  4 种（pre-registration-compression/audit-compression/storage-saving/
  commander-order）；用途+compression_ref 必填、单次 13 单/限速 10 提案；
  夜里离线挂队不压缩；重复幂等、compression_ref 异参复用整拒；须通知
  不静默压缩；只读不改状态不产生 ack。masked 行单号替 CMP-摘要前缀、
  序号 -1，不露原单号。
- 94 景 SIM-ONLY：全量 compress_now 13、error_count 0、原大小总 17352B→
  压缩总 2170B（内存测算），仍 compressed=false、persisted=false、
  recovered=false、closed=0、下批解锁 0（压缩齐≠已压缩≠已落盘≠已销账）；
  masked 同席 s1/s6 明细 13 行全掩、bzip2/lzma 算法、前沿 2 单/部分 3 单
  partialCompression、指挥官/James/同席汇总、字段子集、原因三种、呈递指纹
  与错误计数钉版、限速边界 valid；重复幂等 dup1；夜里/离线挂队行 0。
  清单篡改/调包 2 单具名/重放、full 给同席 13 错/full 给 James、masked 给
  指挥官·James、受众公开未知、目标不对版、级别非法、算法 none/弱/未知、
  dictRef 漂移、大小漂移/布尔/零/超上限、摘要格式、字段缺失、字典材料/
  明文/压缩体/多余字段、记录缺失重复未知、单号漂移逐名出 error 且整批
  全拒；多错聚合一景 ≥3 错逐名；错误计数漂移/James 明细/公开未知/自发/
  提案批准类型模式原因单集汇总带单/指纹漂移/静默/防重码证据明文压缩体
  字段/限速/ref 复用/上游无效/ack·已压缩·已落盘·已恢复宣称/覆盖删/
  凭证字典材料明文价格全挡逐名。--compress 拒绝 exit2 实跑验过，
  executable 恒 false。
- 真状态：真登记 0、真压缩 0、真落盘 0、真恢复 0、真派发 0、计入 0、
  已销账 0、下批解锁 0。真数未动：half47、clear0、card_ready0/47、
  覆盖 0/68、盲评 0/64、阈值 0.40、winner=null、price=null。

## 验证
137 pass / 0 fail（真数+94 景+闸直测清单稳定/绑受众·级别·算法·dictRef
全异+三算法逐单压缩变小+级别受众矩阵+篡改 13 整拒+status 回读）；
回归上游登记水印 137/0 未破；py_compile 过。开关账记交付 S2，
evidence 字段写全。

## 实物（semantic-prototype/）
- 核心 receipt_dispatch_registration_compression_precondition_2026_12_23.py 33665B sha df4cf1f6
- 验证 verify-receipt-dispatch-registration-compression-precondition-2026-12-23.py 6214B sha 5b8cb452：137/0
- 状态 receipt-dispatch-registration-compression-precondition-status-2026-12-23.json 113326B（--write 实跑）
- 一页 receipt-dispatch-registration-compression-precondition-page-2026-12-23.md 461B（未发送）
- 证据本文件

## 诚实边界
压缩齐≠已压缩≠已落盘≠已恢复≠已水印≠已登记≠已派发≠已计入≠已销账≠
下批自动解锁≠可售卖；全部 false 旗含 compressed=false、persisted=false、
recovered=false，commercial_authorized=false，charging=false，price=null，
ruling=null，pending_unique_total=null。内存压缩测算只是清单绑定信号，
不证明真通道已有压缩器或落盘恢复，不外带明文/压缩体，不持有字典材料。
待指挥官裁：提案/批准席分级（自批挡）、级别受众矩阵口径、可见字段
full7/masked4/summary3 钉版、算法白名单三套与降级口径、dictRef 命名与
真字典落点、清单绑定字段集、大小上限 1MiB 与膨胀比 100 口径、
partialCompression 标记、原因白名单 4 种、载荷白名单 7 字段、单次 13/
限速 10、夜里离线挂队、登记落点；商用/转售/定价/收款开通与真字典
创建保管升 James，证据只记面名不记值。
