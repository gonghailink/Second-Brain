# 总线会员卸载施工（S4 `liudi-evac-unload-s4-1227`，2026-12-27）

掌舵人令先卸下来。本件只做卸载补丁副本+影子+回滚，不改生产、不部署，sellable=0、charging=false。begin ack 2026-12-27 14:15:28、taken 14:15:29 北京时间，延迟 17.28 秒，latency_unknown=false，ledger_start 14:15:31 两行齐；交付行未投不冒充。不自销账，待主席验收。

定版：内部总线直通、外部会员验票；会员判定归会员系统（支付改造同一系统），总线只拉线验票 wiring_only，judge_source='membership' 单开关，永不双写。

## 卸载补丁副本

- 对象：本体 `src/lib/entitlement.js` 13,299B，sha256 `cf1fba2ae63a…f644`（总线侧 can_use 本地判定面）。
- 补丁：`scripts/evac_unload.patch` 14,600B，sha256 前12 `0ea865b9ac8e`；卸载后桩 952B，sha256 `841cf0c375e3…4223f`。
- 桩内容：删除档位/grant/开关本地判定逻辑，只读会员结论 `membershipVerdict`；无结论 fail-closed（`membership_verdict_missing`）；导出 `JUDGE_SOURCE='membership'`、`BUS_ROLE='wiring_only'`、`canUse/canUseMany` 同名面，调用方不改名。
- 干净副本 `git apply --check`+`git apply` 过，node 实跑：无结论拒、有会员结论照结论放行，judge_source 恒 membership。
- 本体三文件（entitlement/membership-routes-core/membership-firewall）哈希前后一致未动；/tmp 已满 100%，副本落工作区 `scripts/evac-unload-copy/`，未删件。

## 影子对账+回滚（亲跑 exit 0）

脚本 `scripts/evac_unload_code.py` 亲跑 ok=true，12 项检查全过：

- 影子矩阵 696 格（4 档×管理员2×grant3组×29 功能）旧判定喂会员结论面，diff=0。
- 无会员结论 29/29 fail-closed，不拿本地判定兜底。
- 回滚演练：恢复卸载前字节，sha256 与卸载前逐字节一致。
- 本体未触碰、sellable=0、charging=false、永不双写明标。

## 缺口谁动

唯一操作人套补丁入本体→会员判定接口真源接线（membershipVerdict 由会员系统供）→typecheck/既有 can_use 测试改口径→影子真对账 unattributed=0→部署后外部验票+内部直通回读截图才销账。生产切判掌舵人已令先卸，执行仍走冻结窗+回滚单开关；真支付/首收法律闸+掌舵人裁；指挥官第6步回读仍欠。掌舵人不用动手。

边界：只补丁副本+影子回滚实测+落件，未改本体/生产，未部署收费推仓发信，未碰 D1/凭证，未删件。请主席整批推仓。
