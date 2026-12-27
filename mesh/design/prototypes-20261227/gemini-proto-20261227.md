# 参谋长队列样机（2026-12-27，S2 liudi-gemini-proto-s2-1227）

判定：本地纯逻辑样机建成并亲跑自测 38/38 过；不真发问、未接 Gemini/总线、未部署、未收费，sellable=0、charging=false。不自销账，待指挥官验收。

## 实物
- 脚本 `wiki/scripts/gemini_proto.mjs` 11,490B，sha256 `71503a20…5fda`
- 本件 `wiki/gemini-proto-20261227.md`

## 口径（承定版）
- Gemini 参谋长只献策、不拍板不施工不持钥匙（2026-12-15 接入定版）；通用/方法问题直接原话问、不添油加醋不过度脱敏（James 2026-12-22；2026-12-26「大白话直白问·别加修饰」）；凭证、钱、私人安排、团队内部对话、八维与引擎核心永不外露。
- 参谋面 `mcp:advise` 限速 6/小时、20/日，与只读白名单分开（承 OAuth 样机同口径）。
- 队列过期时限待定——样机 TTL 可配（默认 24 小时）并明标 `ttlPendingRuling=true`，过期判定本身 fail-closed，不冒充已定版。

## 样机五面
1. **角色闸**：只许 `advise/ask_question/record_advice`；`decide/build/deploy/hold_key/sign/pay/charge/write_state/apply_advice/rule` 整单拒，未知动作拒。建议回来只记 `adviceOnly=true, applied=false`，队列内无已裁定/已应用状态——应用建议是团队裁定，不在参谋席。
2. **原话直问**：入队须带原话；外发文本若与原话不逐字一致整单拒 `not_original_words`（添油加醋与过度脱敏同拒）。
3. **禁外发硬拒**：声明标签六类（credential/money/private/internal_dialogue/bawei_core/engine_core）任一命中拒；正文模式扫描兜底——凭证词与凭证形态（sk-/oat_/ghp_/AKIA/Bearer）、钱（付款/定价/首收等）、私人安排、内部对话与信件号、八维/三源三角锁/万能钥匙、引擎核心，命中点名拒，凭证形态不回显。入队与出队两面都筛，旧队列件也漏不出去。
4. **队列过期**：每件带 `expiresAt`；过期件出队整单拒并标 `expired`，`expireSweep` 批量标过期；已发/已建议件不受扫。
5. **限速**：滑动窗 6/小时、20/日，出队才计数；满窗点名 `rate_hour/rate_day`，窗过自动恢复。审计只带 id/状态/判定，含凭证形态拒写。

## 亲跑真数
- begin ack/taken 2026-12-27 08:38:32/08:38:34 北京时间，真延迟 24.05 秒，latency_unknown=false，开工行 08:38:35。
- 仓头亲核：sb434 HEAD=`914ffaf2`，与派单仓头一致，工作树干净。
- `node --check scripts/gemini_proto.mjs` 过；`node scripts/gemini_proto.mjs --selftest` exit 0：`selftest ok pass=38 fail=0 limits=6/h,20/d ttlPendingRuling=true sellable=0`。覆盖：角色闸六拒、禁外发六标签+六模式、原话逐字、入队/出队双筛、建议不应用、过期拒发+扫、小时帽 6 与滑动恢复、日帽 20、审计凭证拒写。
- 旁证：triad all PASS；REFERENCE 24,699B 子弹头 grep 1（canonical 已推 f542821，09:00 整点镜像再核）。

## 边界
只做本地纯逻辑样机：不真发问、未接 Gemini APP/总线、未改仓内本体、未部署、未上线、未收费、未推仓、未发信、未碰 D1/凭证、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。下一步：指挥官验收后裁队列过期时限数值，再排格接参谋面（唯一操作人、回读证据）。
