# 法律十二门样机（2026-12-27 S3）

代码 `liudi-legal-gates-proto-s3-1227`。判定：本地判定样机建成并亲跑自测 12/12；未送法律审核、未上线、未收费，sellable=0、charging=false。不自销账，待指挥官验收。

## 实物
- 脚本 `wiki/scripts/legal_gates_proto.mjs` 6,999B，sha256 `1dcdd219…90d9`；`node --check` 过，`--selftest` exit 0：`selftest ok pass=12 fail=0 gates=12 sellable=0 charging=false`。
- 口径承 `legal-gate-20261226.md` 十二门：terms/privacy/payment/data_license/agency_split/user_data_strategist/deletion/content_ads/ai_disclosure/security/jurisdiction/first_charge，owner 分 legal/james_money_gate/security_gate。

## 判定规则（亲跑覆盖）
- 逐件证据判定：每门输出 passed/selfChecked/reason，缺门逐件点名 `missing`。
- **内部自查不冒充法律审核**：`internal_self_check` 只记进度，十二门全自查 passedCount 仍 0，reason 明标 `internal_self_check_only_not_legal_review`；只有 `legal_review`（专业审核意见，须带 ref）算过门。
- **首收 James 硬门**：`first_charge` 只认 `james_ruling` 且 `by=james`；法律意见顶不了、他人代裁拒（`first_charge_must_be_james`）、James 裁定也不能顶其它门的法律审核。
- **缺一 sellable 锁 0**：十一门齐、首收未裁 → `canLaunch=false`、sellable=0；十二门全过 `canLaunch=true` 但样机 sellable 仍恒 0、charging=false（真开卖另须 James 裁价）。
- 未知门/未知证据类型/缺 ref/坏输入整单 fail-closed 并点名 problems。

## 现状真数
十二门证据现为 0（未送审），`evaluate([])` passedCount=0、missing 全十二门。接线序照旧：逐件备材料→法律专业审核出意见→指挥官复核对图纸→James 裁价格与首收→checkout 才许开。

## 边界
只做本地样机，未送审、未改仓内本体、未接总线、未部署、未收费、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0，embedding 仍 DEGRADED。仓头亲核 HEAD=origin/main=`914ffaf2` 脏 0；triad all PASS；REFERENCE 24,699B 子弹头 grep 1。
