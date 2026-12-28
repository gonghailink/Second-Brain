# can_use 纯函数包抽取准备（2026-12-28 S2夜线补位）

判定：待补——只备抽取契约，未抽包、未迁仓、未改代码，不冒充已迁。承 `member-canuse-migrate-prep-20261228.md` 步1。

## 亲核现状
- 会员仓 `nexus-membership` can_use/canUse 命中 0（前件实数）；判定全在主仓。
- 主仓三件：`membership-tier-switch-core.ts` 14,628B、`data-chain-core.ts` 7,884B、`membership-data-pack-grant-core.ts` 10,107B，合计 32,619B。
- 依赖面：tier-switch 依赖 `package-four-tier-core`（PACKAGE_FOUR_TIER_FEATURES）、`feature-registry-core`（featureEntry）、`text/chunk`（hasLoneSurrogate）；data-chain 依赖分类核、卡桥核、`data-category-registry-core`（19类注册表+矩阵）。抽包须连依赖闭包一起抽，漏一件即分叉。

## 纯函数包契约（抽取目标）
- 包名候选（待指挥官定版）：`can-use-core`，零 IO、零时钟、零随机、零环境读；同输入同输出。
- 入口一函数：`judgeCanUse(input) -> {can_use:boolean, blocker:string|null, depth, sellable:0, price:null, purchasable:false}`。
- 输入快照字段（own-enumerable 一次读，继承/隐藏/符号键/抛错 getter 具名拒）：tier、switches、chosen_category_ids、purchased_category_ids、entry_category_quota、selected_category_id、want_deep、grant 集。
- 具名拒因全集：unclassified/unbridged/gap/license_blocked/can_use_denied/over_quota/tier_insufficient/selection_outside_entitlement/reserved_switch/invalid_input。
- 硬闸随包走：RESERVED_SWITCHES（matrix/call/strategist_api/matrix_social/matrix_group_chat）永不开；sellable 恒 0 回显不放大；fail-closed 默认拒。

## 抽取施工表
| 步 | 做什么 | 验证数 |
|---|---|---|
| 1 | 依赖闭包清单落字（上列 6 件逐件字节/导出面） | 清单与 grep 导出面对版 |
| 2 | 主仓内先抽包、原地改调包（不迁仓） | 同输入对照表差异 0，现有测试全绿 |
| 3 | 19类×四档矩阵测试随包 | 76 格逐格具名，reserved 格恒拒 |
| 4 | 包复制入会员仓、主仓改调会员结论删双份 | grep 本地判定逻辑 0 残留 |
| 5 | 总线验票接结论真票回读 401/403/200 | 生产三码具名（部署另裁） |
| 6 | 异席影子对账新旧同输入 | 差异 0 或具名 |

## 卡点具名
- 包名/会员仓落位待指挥官定版；生产切换保留域。
- sellable 回显口径分叉（票面 1 回显 1 vs 钳 0）待指挥官确认，抽包前先钉死。
- 真数不翻：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118。

开关账 slot=S2，不自销账，待主席验收。
