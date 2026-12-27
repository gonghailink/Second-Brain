# S3 两群群规判定闸（liudi-groups-rules-check-s3-1227）

- begin ack 2026-12-27 07:56:18、taken 07:56:18 北京时间，真延迟 55.39 秒，latency_unknown=false，开工行 07:56:19。
- 判定：两群群规判定闸本地建成并亲跑过——冲突四防+完善五件九件机器校验，样机默认配置 9/9、合成违规逐件检出；未建真群、未接后端、未进驾驶舱本体，sellable=0、charging=false。不自销账，待指挥官验收。

## 实物（亲核真数）
- 判定闸 `wiki/scripts/groups_rules_check.mjs` 8,135B，sha256 `90fe0e6a…c3b1`；`node --check` 过，`--selftest` 亲跑 exit 0，**selftest ok pass=16 fail=0 rules=9 sellable=0**。
- 九件逐件（配置面+groups_proto 行为探针双查，缺一 fail-closed）：
  1. `default_watch_only` 默认只看：未@探针 `default_watch_only/0`。
  2. `mention_only_reply` @才回：`@liudi->liudi`，未@零回话。
  3. `incident_only_report` 有情况才报：incident->deeprhys,liudi，安静时零回话。
  4. `member_list` 成员列表：daily/dev 均 james,deeprhys,liudi,strategist，状态灯=true。
  5. `group_isolation` 两群不串：route dev->dev、daily->daily，群集恰 daily,dev。
  6. `engine_default_off` 引擎默认关：军师两群 canSpeak 均 false。
  7. `admin_only` 管理员专有：adminOnly=true、publicUserAccess=false。
  8. `matrix_separation` 矩阵分离：route matrix 拒绝（ok=false）。
  9. `quota` 配额：maxMembers=16、maxMsgs=500、configurable=true（数值可配不写死）。
- 无参运行输出 JSON：ok=true、passCount=9/9，逐件 evidence 在册。
- 合成违规检出 11 例：九件各翻一件（成员列表另加状态灯关、配额另加不可配）该件必 fail 且总闸不过；空配置/null 配置 fail-closed passCount=0，不冒充。
- 接样机面复跑：`groups_proto.mjs` 6,610B sha256 `2ad45e55…9db3`，`--selftest` 亲跑 exit 0 **21/21**，与样机交付数对版。
- sb434 fetch 后 HEAD=origin/main=`0d530b94`（LIUDI076 回执 CMD433）脏 0，与派单仓头一致；无新指挥官信、无撤离第6步回读，单封信不算指挥官恢复。
- 旁证 triad all PASS；REFERENCE 24,659B 子弹头 grep 1、行126（07:00 覆盖后主席重落版，08:00 窗再核）。

## 边界
只做本地判定闸，未建真群、未改仓内本体、未接总线/后端、未部署、未上线、未收费、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。正式进本体唯一操作人由指挥官排格，判定闸供施工验收逐件核。
