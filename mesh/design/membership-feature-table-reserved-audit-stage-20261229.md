# 会员 feature 表保留清理审计核 stage（2026-12-29 S2 真活）

判定：待补——缺口补齐亲测绿，生产仍旧口径，真数格未翻
（本地准备）。本地攒批交指挥官统一推，未推仓、未部署、
未开通任何保留开关。

## 亲读与缺口

- 承 S4 十二件清理 stage（登记保留、权益剔除，专项+
  存量 37/37）：四档表/advanced 28/套餐页清单 5/定价
  三档 false/文案验收均已剔 matrix_group_chat；
  matrix_social+matrix_group_chat 两行 reserved:true。
- 保留开关共五件（membership-tier-switch-core
  RESERVED_SWITCHES）：matrix、call、strategist_api、
  matrix_social、matrix_group_chat。后两件有登记行，
  前三件硬关但**未登记**——只查登记 reserved 标的面
  会漏三件，此前无机器对账、靠人记。
- `MEMBERSHIP_BASIC_FEATURES` 只滤 `!advanced`、未剔
  reserved：将来加 reserved 基础行即漏成免费权益
  （advanced 表已剔、basic 表漏，口径不一致）。
- `publicFeatureCatalog` 保留行仍 `advanced:true`，
  直读面按 advanced 过滤即再含保留行，靠读者记得
  再剔 reserved。

## 施工（push-stage-s2-feature-table-reserved-audit/）

- `src/lib/feature-registry-core.ts` 5,698B `6e710efc…`
  超集取代 S4 同名件（只推本版、勿双推）：basic 表
  补 `!f.reserved`；目录行加 `entitlement` 布尔
  （保留行恒 false，给直读面安全谓词）。其余逐字承 S4。
- `src/lib/feature-table-reserved-audit-core.ts` 7,128B
  `9ffbe43f…` 纯核零 IO：吃登记表/basic/advanced/
  四档表/保留开关/目录六面证据+配置（应保留登记行、
  已知未登记保留名，核内不编造），具名阻断——
  重复登记名、reserved 标无硬关开关、应保留行被删、
  未登记保留开关未具名解释、保留名漏进任一权益面
  （basic/advanced/tier 逐面具名）、目录 reserved/
  entitlement 标与登记表不一致；已知未登记三件
  （matrix/call/strategist_api）作 warning 具名不藏。
  敌意输入 fail-closed：未知字段整拒、getter 不触发、
  继承字段读 absent。全齐只到
  `ready_to_present_reserved_audit`，
  `opening_authorized=false`、sellable=0 恒定。
- 测试 3,923B `a20c6c05…` 三例：真 stage 六面对账
  全齐+三 warning 具名；basic/tier 漏保留、删登记行、
  未解释未登记开关逐名阻断；标无开关/目录标分叉/
  敌意 getter+声称字段 fail-closed。

## 验证亲跑

- 临时落 sb434（滞后树）连同 S4 四档/套餐页/定价/
  文案四核：审计 **3/3** + 原清理专项 **3/3** 共
  **6/6 绿**；首跑 2/3 为测试自身展开触发 getter
  （非核缺陷），订正后全绿具名不藏。
- 临时副本已还原，git status 触碰路径干净无残留；
  未跑全量 tsc 不冒充全绿。
- 连带陈旧具名：十二件供给描述符核钉 registry
  5,273B `24b5b604…`，本超集 5,698B 后该钉陈旧，
  随指挥官裁定重钉才可喂供给，本轮未改供给核。

## 卡点

指挥官推前远端重对齐：本 stage 三件与 S4 其余十一件
同批（registry 只推本超集版），十二件供给钉重钉；
白天 12:00–20:00 部署后回读套餐页四卡清单 5 行无
矩阵群聊、目录 advanced 28 件、保留五件 can_use
仍 403。开通保留开关须法律审核+首收另行裁定，
届时同轮翻 reserved 标+功能表加名，不单边改。

硬闸不变：sellable=0、charging=false、price=null、
purchasable=false、三锁 0/19、真数 0/118、
facade_ready=false。未推仓、未部署、未改配置。
