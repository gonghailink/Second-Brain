# 19类数据类型卡片接线 stage（S1真活，停预备件刷版）

判定：本地准备——真数格未翻。sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118、facade_ready=false 不变。未推仓、未部署、未自销账。

## 亲核缺口（读 sb434 实物）
- data-sale 栏（cockpit-ui-backends-batch8.ts）只注册 catalogue / sellable_gate / attribution，无 category_cards 方法。
- cards 核（push-stage-s4-data-category-cards）、selection 核（push-stage-s1-chosen-selection）、resolver 核（push-stage-s2-category-cards-resolver）全在 stage，sb434 src/lib 无此三核，生产调用者 0，19 卡上不了屏。
- 依赖在仓：cockpit-data-category-render-core、data-category-registry-core、membership-data-pack-grant-core、membership-account-record-face-core（planAccountRecordFace）。

## 本件补缺口代码
- push-stage-s1-category-cards-wiring/src/lib/cockpit-category-cards-wiring-core.ts 6,148B md5 45189809：env.DB → resolver deps 真接线。readAccountFace=planAccountRecordFace(db,session)；readSelectionRows 查 admin_events membership_entitlement_set（target_user_id 本人、created_at 窗口、feature 三前缀 data_category_choice:/data_category:/data_pack:、ORDER BY created_at,rowid、LIMIT 10000），映射 {feature,action,expires_at,created_at}。
- fail-closed：坏 JSON/非对象/缺 feature → unknown-category 哨兵行，selection 核具名 defect 阻断整面，不静默丢污染行；无 db/无 session 抛入 resolver → category_cards_unavailable，绝不 tier-only 冒充；客户端 args 不读。
- makeCategoryCardsMethodFromDb(env.DB) 即 data-sale.category_cards 注册件（注册行写在核头注释）。

## 能跑证据（亲跑，临时落 sb434 后已删临时副本）
vitest 4 文件 20/20 绿：cards 4 + resolver 6 + selection 5 + 本 wiring 5（真 entitlement 事件行 → 19 卡面、坏 payload 具名阻断、licence-blocked military_spending 具名阻断、无 session fail-closed 且零查询、行映射哨兵）。
未跑全量 tsc，不冒充全绿；sb434 工作树本有并行线改动，未动。

## 翻格条件（卡点）
指挥官同批推：cards 核 + selection 核 + resolver 核 + 本 wiring 核/测试（目标 src/lib/，推前远端重对齐勿整件覆盖），并在 batch8 data-sale 注册 category_cards: makeCategoryCardsMethodFromDb(env.DB)；前端 public/js/cockpit-data-category-cards.js 挂载同批；白天 12:00–20:00 指挥官部署 + 生产回读（19 卡、entitlement_source=entitlement_rows_selection、sellable=0）后才算接线落地。medium 配额 5 vs 矩阵 unlimited 分叉未站队，待指挥官裁。
