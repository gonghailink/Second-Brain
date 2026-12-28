# can_use 19类×四档矩阵测试准备（2026-12-28 S2夜线补位）

判定：待补——只备测试表，未写测试代码、未迁仓，不冒充已测。承纯函数包抽取准备步3。

## 矩阵口径（亲核 data-category-tier-map-20261228.md）
- 19类：ai_compute/sovereign_credit/wealth_migration/livability/happiness/freedom/gdp_per_capita/health/education/population/energy/food/trade/military_spending/innovation_patents/cross_border_finance_debt/governance/corporate_registry/environment_climate。
- 四档：免费19类全 headline；入门自选配额内 deep（默认1类配置驱动）；中级按类单买 deep；高级按类单买 deep_api 且保留入门自选 deep（超集）。
- 例外行：military_spending（SIPRI许可停）入门/中级/高级深看恒拒 license_blocked，免费头条亦须带许可停标签；freedom 全档带 us_perspective 标签断言。
- 供数闸与权益闸分开测：三锁0/19、supply_ready=false 时权益判定可过、供数恒拒，两结论不混。

## 76格期望表（逐格断言）
| 档 | headline | deep（已选/已买） | deep（未选/未买） | deep_api |
|---|---|---|---|---|
| 免费 | 19/19 can_use=true depth=headline | — | 19/19 拒 tier_insufficient | 19/19 拒 tier_insufficient |
| 入门 | 19/19 true | 配额内所选类 true depth=deep | 未选类拒 selection_outside_entitlement | 19/19 拒 tier_insufficient |
| 中级 | 19/19 true | 已买类 true depth=deep | 未买类拒 selection_outside_entitlement | 19/19 拒 tier_insufficient |
| 高级 | 19/19 true | 自选类 true depth=deep（超集） | 未买类拒 selection_outside_entitlement | 已买类 true depth=deep_api |

注：military_spending 深看三档改期望 license_blocked（覆盖上表）；其余18类照表。格数核：19×4=76 主格 + 每格 headline/deep/deep_api 三深度子断言。

## 边界与负例（随矩阵同跑）
- 入门超配额：第2类拒 entry_category_quota_exceeded/over_quota（配额改配置2时第2类过，证不写死）。
- RESERVED_SWITCHES（matrix/call/strategist_api/matrix_social/matrix_group_chat）四档全开输入仍恒拒 reserved_switch。
- 硬闸回显：76格 sellable=0、price=null、purchasable=false 逐格断言（回显口径待指挥官钉死前按钳0期望，具名）。
- 非法输入：未知类id拒 unclassified、未桥接拒 unbridged、gap类拒 gap、继承/隐藏/符号键/抛错getter具名拒 invalid_input、未知档位 fail-closed 按免费或拒（待定版具名）。
- 同输入同输出：76格各跑两遍结果逐字段相等（纯函数性）。

## 施工与验收
| 步 | 做什么 | 验证数 |
|---|---|---|
| 1 | 矩阵表转参数化测试随 can-use-core 包落仓 | 用例数≥76主格+负例全集 |
| 2 | 主仓原地改调包后跑矩阵 | 76/76绿，现有测试不退 |
| 3 | 包入会员仓同表复跑 | 两仓结果逐格差异0 |
| 4 | 异席影子对账抽格复核 | 抽≥19格差异0或具名 |

卡点：包名/落位、sellable回显、未知档位处置待指挥官定版；真数不翻 sellable=0、charging=false、三锁0/19、真数0/118。
开关账 slot=S2，不自销账，待主席验收。
