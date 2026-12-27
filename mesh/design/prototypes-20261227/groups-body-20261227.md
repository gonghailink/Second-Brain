# 两群进本体判定表（2026-12-27 S4）

代码 liudi-groups-body-s4-1227。判定：两群样机+规则已入仓并仓内复跑全过，本体仍无两群面；进本体只差指挥官排格点名唯一操作人，不改本体、不部署、sellable=0。

## 亲核证据（2026-12-27 09:25 北京时间）

- begin ack 09:25:24、taken 09:25:25，真延迟 28.86 秒，latency_unknown=false，开工行 09:25:27。
- 仓头亲核：sb434 fetch 后 origin/main=`6c631048`（batch7 prototypes pushed），与派单仓头一致，工作树干净。
- 样机入仓件（`mesh/design/prototypes-20261227/`）：`groups-proto-20261227.md` 2,207B、`groups-proto-20261227.html` 3,761B、`groups_proto.mjs` 6,610B、`groups-rules-check-20261227.md` 2,657B、`scripts/groups_rules_check.mjs` 8,135B；设计稿 `mesh/design/hot-sense-cockpit-group-DESIGN.md` 5,785B 在位。
- 仓内复跑本席亲验：`groups_proto.mjs --selftest` 21/21、`groups_rules_check.mjs --selftest` pass=16 fail=0 rules=9 sellable=0，均 exit 0。
- 本体亲核：`public/index.html` 142,367B sha `7a9b6ba3…`；两群聊天面 grep 无（仅 Team 页签 display:none、矩阵社交群聊会员栏目，非内部两群）；两群未进本体。
- 旁证 triad all PASS；REFERENCE 24,699B 子弹头 grep=1。

## 进本体判定表

| # | 件 | 状态 | 进本体动作 | 回读验收 |
|---|---|---|---|---|
| 1 | 日常群（掌舵人主持看全局） | 样机 21/21 ✅ | 本体新增日常群面，默认只看、有情况才报 | 面存在 grep 恰 1、默认只看态截图/探针 |
| 2 | 开发群（专走开发通讯不刷屏） | 样机 21/21 ✅ | 与日常群分开两面，互不刷屏 | 两面分离、开发信不进日常群探针 |
| 3 | 成员列表 | 样机含 ✅ | 群内显示成员列表 | 列表渲染+成员数对版 |
| 4 | @回话 | 规则 9/9 ✅ | 只 @ 到的成员回话，未 @ 不回 | @探针：被 @ 回、未 @ 静默 |
| 5 | 引擎接入（军师等能接都接） | 样机开关默认关 ✅ | 引擎以成员身份入群，开关默认关 fail-closed | 开关关时引擎零发言探针 |
| 6 | 英伟达大模型备注用途禁区 | 定版在册 | 只起草分析、不碰钱不写状态，备注随成员卡 | 禁区探针：钱/状态写请求拒绝 |
| 7 | ERP 可视化仅内部 | 定版在册 | ERP 面仅内部群可见 | 外部面 grep 0 |
| 8 | 唯一操作人+施工序 | ⏳ 待指挥官排格 | 同一时间只许一个操作人改本体，逐件单提交 | 提交链+逐件回读，CI 非 mesh 触发避取消窗 |
| 9 | 回滚 | 备 | 开关关即回退只看面，revert 单提交 | 回滚探针过 |

## 边界

只备判定表+亲核证据，未改本体、未部署、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。样机入仓≠两群建成，指挥官排格后才进本体施工。
