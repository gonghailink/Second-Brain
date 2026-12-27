# 撤离第2步影子对账跑批（2026-12-27，S4 `liudi-evac-step2-shadow-s4-1227`）

判定：本地影子对账跑批建成并亲跑过——合成矩阵 1856 格全一致、差异 0、未归因 0；已知分歧变体 16 格差异逐件归因。影子只算不判，生产判官仍现面；生产零触碰、未切流，sellable=0、charging=false。不自销账，待指挥官验收。

- begin ack 2026-12-27 08:19:59、taken 08:20:01 北京时间，真延迟 38.2 秒，latency_unknown=false，开工行 08:20:03；sb434 fetch 后 HEAD=origin/main=`dac4c540` 脏 0，与派单仓头一致。
- 脚本 `wiki/scripts/evac_step2_shadow_run.py`：现面 node 真调用仓内 `src/lib/entitlement.js` canUse；影子面会员判定接口样机独立复刻判定序（未知行→OFF_RESERVED→管理员超集→basic_free→advanced grant→switch_off），功能表解析 entitlement.js FEATURES 行得到（29 行，basic6/advanced23，reservedOff 仅 matrix_social），不手抄防漂移。
- 合成矩阵：档位 4（free/entry/medium/advanced）× 管理员 2 × grant 态 4（无/有效/过期/撤销）× 开关态 2（off_reserved/on）× 功能 29 = **1856 格**；逐格喂 `evac_shadow_attr.evaluate` 归因闸：consistent=1856、diff=0、unattributed=0、reason 逐格一致（reason_mismatch=0），闸面 cutover_allowed=true（仅闸面，生产切判仍保留域须掌舵人放行）。
- 已知分歧变体（后端 canUseVerdict 管理员直通无 reserved 检查，batch10:323，矩阵 A 案补丁待指挥官裁）：影子面按该变体跑，diff=**16**（matrix_social × 管理员 × 档4 × grant4 × 开关关），逐件归因 `RESERVED_OFF_FACE`=16、未归因 0；抽掉归因码注入验证未归因挡切判（cutover_allowed=false）。未知功能两面一致拒（unknown_feature）。
- 亲跑：py_compile 过，`python3 scripts/evac_step2_shadow_run.py` exit 0，`selftest 12/12 matrix=1856 consistent=1856 diff=0 variant_diff=16 unattributed=0 shadow_judges=false production_judge=current_only sellable=0 charging=false`。旁证 triad all PASS，REFERENCE 24,699B 子弹头 grep 1（canonical 已推 f542821，09:00 窗验根治）。

边界：合成矩阵非生产真用户对账，指挥官 728 影子真数本席未亲核不冒充；生产 gw 面 D 类未核（等指挥官 08:50 给只读路径后补真对账）；未改仓内本体、未部署、未切流、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。下一步：指挥官验收+08:50 定生产 gw 只读路径后，同一跑批换真输入复跑，差异未归因清零才谈第3步。
