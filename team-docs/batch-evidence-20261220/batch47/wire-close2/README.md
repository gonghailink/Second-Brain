# 接线收口二（batch47 第1线）

安全底座入总线作前置策略闸：承 batch44 收口一（语义八层入总线）与 batch46 安全底座一（中央策略判定点，其待补明写「各器官政策真值登记与入总线接线」），本片收口入总线缺口，import `WireClose1` + `SecurityFoundation` 真器官不重写。本地样机，未部署，未接生产总线。

## 接入面

- 新器官 `security`，14 个动作：政策提案/批准/拒绝（双人批，提案人/批准人只来自令牌、payload 自报剥离）、冻结/解冻、开/关闸、手动判定、政策与事件清单、事件认领/关闭、健康、检查点、审计排水、收口盘点二。仅 admin/platform 真人面（`security_health`/`closeout2_inventory` 任何已鉴权令牌）；恢复不走总线。
- 前置策略闸：enforce 开启后，一切非 security 器官信封先过 `evaluate`——无生效政策默认拒绝（fail-closed）、角色/scope/第三方最小权限/敏感确认/秘钥深扫/注入/出口/限速逐闸判定，deny 不进器官、自动开安全事件并逐项给因（`security.failed_gates`），allow 才下放原总线。闸判定幂等键由信封 `idempotency_key` 派生，重放不重复计数/开事件。
- enforce 默认关：政策真值未逐器官登记齐前开闸等于全线停摆，不冒充全覆盖；开闸须异人真人确认令牌（`confirm_token`，只认令牌解析的 admin/platform actor），关闸单人可为恢复路。敏感动作确认同理只认 `confirm_token`，payload 自报 `confirmed_by` 一律剥离。
- security 器官本身豁免前置闸：否则全局冻结把解冻动作一并锁死；其自身仍有 admin/platform 角色闸 + 双人批，不是后门。冻结后管理员不豁免（承安全底座）。
- `health` 新增 `security_wired/enforce/policies/frozen_*`；`closeout2_inventory` 盘点政策覆盖器官与已知待补，判定诚实标待补。
- actor_type 用总线角色（user/admin/platform）；vendor 令牌总线未有，第三方最小权限闸在总线面暂不可达，如实标待补。

## 测试

`python3 -m unittest test_wire_close2` — 9/9 过；收口一回归 8/8、安全底座回归 15/15 不破。真器官实证：默认关闸旧器官照常、政策双人批（自报剥离/自批拒/user 提案拒）、开闸异人确认、enforce 无政策 fail-closed 开事件→登记政策放行、角色/scope 逐闸给因、冻结拦管理员而解冻可达、敏感确认自报无效/同人无效/异人放行、秘钥 payload 闸面拒绝、事件认领关闭与幂等重放不重复计数、语义 ask 经闸放行、检查点与审计排水游标幂等。

## 待补

各器官政策真值逐项登记未齐（enforce 默认关）、vendor 第三方令牌与最小权限闸总线面、真 gw 传输与真鉴权源、审计落统一账本/D1 化预算、限速/事件阈值真数据校准、冻结通知面与值班表、检查点恢复人工流程、语义真语料/十七类正本/真盲测（承收口一）、生产时点属掌舵人保留。
