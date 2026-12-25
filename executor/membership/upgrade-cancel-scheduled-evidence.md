# 会员升级取消排期降档事件真链真跑证据 2026-12-25

- PASS whitelist_contains_cancelled_type type=membership.downgrade_cancelled
- PASS fragment_subscribed_live conn=open tier=free
- PASS medium_activated_no_schedule seq=1 tier=medium scheduled=none
- PASS downgrade_scheduled_rendered seq=2 current=medium scheduled=entry effectiveAt=2027-03-25
- PASS unpaid_upgrade_rejected_schedule_kept_no_event reason=paid_tier_requires_payment_confirmed events=2 scheduled=entry
- PASS upgrade_publishes_cancelled_and_cockpit_clears activatedSeq=3 cancelledSeq=4 tier=advanced scheduled=cleared
- PASS upgrade_replay_idempotent_no_republish decision=already_active events=4 cancellationApplied=1
- PASS duplicate_cancelled_no_double_apply duplicateSeq=4 cancellationApplied=1
- PASS old_effective_day_does_not_land_cancelled_entry sweepAt=2027-03-25 tier=advanced events=4
- PASS reload_replay_cleared_once replays=4 scheduledApplied=1 cancellationApplied=1
- PASS dom_no_overflow_no_pageerror scrollW=390 errors=0
- PASS frozen_cockpit_unchanged 5ad438fb6f54a5898ca4ce907d41b9a3ac54de5a19ca25f2f0f3ee5528e5c50a
- PASS independent_readback_verify 

- DOM: current=advanced scheduled=none cancellationApplied=1
- 截图: cockpit-upgrade-cancel-scheduled-390x844.png 125342B sha256 b2608158ae0ed6554b196eb9ca56199985f8284f4d1aa45b15ccfa37597946bc
- 冻结驾驶舱 sha256 5ad438fb6f54a5898ca4ce907d41b9a3ac54de5a19ca25f2f0f3ee5528e5c50a 前后不变,独立片段未注入。
- 边界:只本地 127.0.0.1,未接 gw 总线统一事件层、无鉴权/多租户;模拟 payment_confirmed 无真扣款/签名;会员账本先落账再发布,尚无事务 outbox,发布失败重试/补发未接;price=null、sellable=0、真数未翻。
- 入仓建议:executor/membership/upgrade-cancel-scheduled-evidence.md + membership_executor/membership_event_bridge/ws_event_channel/cockpit_scheduled_downgrade_cell 四共享件同推,主席亲推。
