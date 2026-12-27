# S3 两群样机（liudi-groups-proto-s3-1227）

- begin ack 2026-12-27 07:36:11、taken 07:36:12 北京时间，真延迟 51.84 秒，latency_unknown=false，开工行 07:36:13。
- 判定：两群本地样机建成并亲跑自测过——纯逻辑+静态页，未接后端、未部署、未进驾驶舱本体、未建真群，sellable=0、charging=false。不自销账，待指挥官验收/排格施工。

## 实物（亲核真数）
- 纯逻辑 `wiki/scripts/groups_proto.mjs` 6,610B，sha256 `2ad45e55…9db3`；`node --check` 过，`--selftest` 亲跑 exit 0，**selftest ok 21/21**。
  - 覆盖：日常群/开发群成员各≥4、James 双群全可见可发言、两兄弟双群在位、军师引擎开关默认关不可发言、未知成员/未知群拒绝、@liudi 只触发 liudi、未@默认只看静默、incident 有情况才报两兄弟、@去重、@非成员忽略、两群消息隔离不串话、未知群投递拒绝、sellable=0/charging=false/未部署/未接后端。
- 静态样机页 `wiki/groups-proto-20261227.html` 3,761B，sha256 `32462637…04a6`：成员列表（在线/忙/关状态灯）、日常群/开发群两 tab 切换、群规行、输入框占位禁用（未接后端），手机窄屏单列。
- 照 `wiki/groups-build-20261227.md` 六步对位：①两群独立面（样机 tab 分离）②群规默认只看/有情况才报/@回话/成员状态灯 ③冲突四防中点名谁谁答已入判定 ④引擎开关默认关 fail-closed、军师 API 不外卖不变 ⑤影子样机先行、正式发言派单待对账+排格 ⑥管理员专有、与矩阵社交会员面分离。
- sb434 fetch 后 HEAD=origin/main=`0d530b94`（LIUDI076 回执 CMD433）脏 0，与派单仓头一致；无新指挥官信、无撤离第6步回读，单封信不算指挥官恢复。
- 旁证 triad all PASS；REFERENCE 24,659B 子弹头 grep 1（07:00 覆盖后主席重落版，08:00 窗再核）。

## 边界
只做本地样机，未改仓内本体、未建真群、未接总线/后端、未部署、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0，embedding 仍 DEGRADED。正式进本体唯一操作人由指挥官排格。
