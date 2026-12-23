# 接线收口三（batch49 第1线）

batch48 三代层入总线：承 batch47 收口二（安全底座前置闸）与 batch48 安全运营面/收费八代/生态客服二代，import 真器官不重写。本地样机，未部署，未接生产总线。

## 接入面

- `security` 器官新增运营面 13 动作：覆盖盘点（期望清单调用方给、无清单判待补不编造）、本人值班登记/排班、分派建议、SLA 看门狗、通知回执/重试、校准、透明报告、检查点、审计排水、收口盘点三。`SecurityOps(core=收口二同一 SecurityFoundation)`，政策/事件一本账——收口二登记的政策覆盖盘点同账可见（测试实证）。coverage/transparency/inventory 任何已鉴权令牌，其余仅 admin/platform。
- `pricing` 器官新增七八代 28 动作：值班/通知/改价生效/节律/季度/新鲜度 + 班次/催办/双签/复核回滚/年度/日报/检查点/排水/验链。`SurvivalOps(gov=接线八同一 SurvivalGov)`、`SurvivalGovernance(ops=同一 SurvivalOps)`，四至八代一本账。仅 admin/platform；催办仍待补不许关案冒充补齐、年度缺月判待补承器官。
- 新器官 `eco_service` 26 动作：跨域桥工单/争议/申诉/同步/认领/关闭/主人状态/日报/容量 + 运营收口扫描/SLA 看门狗/通知/分派/校准/SLA 提案双人批/交接日报。桥 `commons=接线八同一 EcosystemCommons, service=同一 ServiceOps6`，不分裂账本。主人面（submit/dispute/appeal/status）任何已鉴权令牌且 owner 只来自令牌、他人状态 not_found 防枚举承器官；运营面仅 admin/platform，SLA 自批拒。
- pricing/eco_service 信封先过收口二前置策略闸：enforce 开且无政策 fail-closed 逐闸给因（测试实证两器官均拦）；security 器官豁免防冻结锁死承收口二。enforce 默认关，政策真值未登记齐不冒充全覆盖。
- 身份只来自令牌、payload 自报剥离；秘钥扫描/幂等/熔断/审计链承收口一二；恢复不走总线。`health` 新增 `gen_close3_layers/eco_service_wired`。

## 测试

`python3 -m unittest test_wire_close3` — 9/9 过；收口二回归 9/9、security2 11/11、pricing8 13/13、eco-service2 12/12 不破。真器官实证：覆盖待补→登记政策后 enforce_ready、值班自报剥离、催办开案与待补关案拒、工单 owner 令牌化与防枚举、扫描幂等重放、SLA 双人批、enforce 闸覆盖新器官、幂等与审计排水。

## 待补

政策真值逐项登记未齐（enforce 默认关）、真值班表/排班/通知通道、S/C/费率与三指标真值登记、生态真节点联调与争议金额团队定案、真 gw 传输与真鉴权源、审计落统一账本/D1 化预算、检查点恢复人工流程、生产时点属掌舵人保留。
