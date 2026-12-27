# 在场心跳样机（2026-12-27，S2 liudi-presence-proto-s2-1227）

本地纯逻辑样机，未接总线、未部署、未收费，sellable=0、charging=false。不自销账，待指挥官验收 + fresh 口径裁定。

## 实物
- 脚本 `wiki/scripts/presence_proto.mjs`（字节/sha 见交付回报）
- 复跑：`node --check scripts/presence_proto.mjs && node scripts/presence_proto.mjs --selftest`
- 亲跑：`selftest ok pass=20 fail=0 lease=600 freshA=180 freshB=330 channels=5 sellable=0`，exit 0

## 判定口径
- **600s 租约**：presence age ≤600 在线，>600 离线；presence 缺失判 `unknown`，不冒充离线/停摆。
- **fresh 两案并存不自裁**（`freshRuling=pending_commander_ruling`）：A 案 renew≤150s、fresh≤180s；B 案 fresh≤330s（300s renew+抖动，主席倾向 B）。每席同时报两案 fresh 值，指挥官裁一案后删另一案。
- **paired_fresh 相位**：renew 300s > freshA 180s 时，paired_fresh=false 是结构必然的相位轮换（如 07:09 样本一席 19s、另一席 278s：A=false、B=true），样机明标 `phase_rotation_not_stall`，且 paired 永远只是样本、不是停摆判定。
- **停摆多路合并、不单路定停摆**：五路（presence/doorbell/letter/artifact/heartbeat）逐路 stale 判定；单路 stale 只判 `suspect_only`；≥3 路 stale 且无近期 artifact/letter 才判 `stalled_suspect`（敲席核）；多路 stale 但有近期产出判 `working_output_recent`；无数据判 `unknown`。各路 stale 阈值与 ≥3 门槛为样机参数，定版待指挥官落字。
- **在场≠恢复**：presence 新鲜但 note 长时间未更新标 `onlineButNoteStale`；恢复闸须 presence 新鲜+近期实物+近期信件+持续补位四件齐，心跳单独永不判恢复。

## 边界
只做本地判定逻辑，未改仓内本体、未接 presence 真源、未部署、未推仓、未发信、未碰 D1/凭证、未删件、未弹新卡；delivered=0、chainClosed=0。仓头亲核 HEAD=origin/main=`914ffaf2` 工作树干净；triad all PASS；REFERENCE 24,699B 子弹头 grep 1。下一步：指挥官裁 fresh 口径（A/B）+ stale 阈值后排格接工作台真源，唯一操作人施工+回读。
