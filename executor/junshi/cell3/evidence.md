# 军师第三格真跑证据单（2026-12-25）
- 册面：ports 四层册（继 airports/universities），判定逻辑 `code/junshi_ports_check.py` 未改一字。
- 样本：四层各 10 个真实港口手工名单（见 source-list.md），计数由名单派生，surveyed 40/40。
- 样本档：ports-true-sample.json 3,665B，sha256 `5e835a89f99fccf825ec0c23a19fc76e1da2867c7cc6ec74abe9175380d9b378`。
- 真跑判定：valid，errors 空，exit 0。首跑 measured_at 晚于 recorded_at 被判 invalid，修正时序后 valid——闸真在拦。
- 篡改对照：改一层 surveyed 10→9（重算册哈希）判定 invalid。
- 读回验证：10/10 PASS。
- 诚实边界：真样本真判定一格，不是点灯——lights_lit=0、true_number=0/31、flips=false、price=null；无真实 ROLES/SEAL/盲测题。只本地，未推仓，主席亲推建议 `executor/junshi/cell3/`。
