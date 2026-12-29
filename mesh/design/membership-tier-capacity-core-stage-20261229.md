# 会员档位容量用量判定核 stage（2026-12-29，S2 真活，本地攒批）

判定：待补——用量判定纯核已施工亲测 8/8，容量口径未定版、未接生产面、未改容量、未建仓、未收费、未部署。真数格未翻（本地准备明标）。

## 亲核缺口
现有面：档位配置核 membership-tier-config-core.ts 19,768B（四档配置/审计/老用户不缩水）、package-four-tier-core.ts 4,094B（PACKAGE_FOUR_TIER_QUOTAS 单真相 free 4MiB/entry 300MiB/medium 1024MiB/advanced 10×1024MiB 逻辑配额）、供给描述符 stage（判供给完整性 0/4）。缺：用量对容量的机器判定（能存/剩多少/超容拒/老用户快照抬升），此前各面自算易漂移。

## stage 两件（push-stage-s2-tier-capacity/src/lib/，目标主仓 src/lib/，同批推勿单推测试）
- 核 membership-tier-capacity-core.ts 4,632B md5 431b62fe + 测试 3,008B d9c4570f。纯核零 IO，容量全注入配置、核内不写死任何容量数值（测试供给 100/300/1000/10000 仅验逻辑）。
- validateTierCapacityConfig：四档齐、正 safe integer、严格递增、未知档具名。
- effectiveTierCapacityBytes：配置值与 grandfathered 快照取大（只抬不缩），无效输入 null fail-closed。
- checkTierStore：恰好装满允许、超 1 字节拒 exceeds_capacity、已超容零增量亦拒 already_over_capacity、未知档/非整数/坏配置 fail-closed，返回 capacity/used/incoming/remaining 全数。
- 验证亲跑：临时落 sb434 vitest 8/8 绿，临时副本已删无残留，未跑全量 tsc 不冒充全绿。

## 卡点
指挥官定版容量口径（四档期望 bytes）+ 推 stage 远端重对齐 → 接仓写入面调用本核（总线只验票、判定在会员）→ 白天 12:00–20:00 指挥官部署回读。首收与真建仓掌舵人保留域。硬闸不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118、facade_ready=false。未推仓、未自销账。
