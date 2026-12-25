# 驾驶舱排期降档状态真读链证据 2026-12-25

- PASS fragment_subscribed_live conn=open tier=free
- PASS activated_rendered_no_schedule seq=1 tier=medium scheduled=none
- PASS downgrade_scheduled_rendered current=medium scheduled=entry effectiveAt=2027-03-25 termEnd=2027-06-25
- PASS duplicate_scheduled_no_double_apply duplicateSeq=2 applied=1
- PASS reload_replay_applied_once replays=2 scheduledApplied=1
- PASS dom_no_overflow_no_pageerror scrollW=390 errors=0
- PASS frozen_cockpit_unchanged 5ad438fb6f54a5898ca4ce907d41b9a3ac54de5a19ca25f2f0f3ee5528e5c50a
- PASS independent_readback_verify 

- DOM: current=medium scheduled=entry effectiveAt=2027-03-25 scheduledExpiresAt=2027-06-25
- 截图: cockpit-scheduled-downgrade-390x844.png 122975B sha256 6afdab5430b79b18685783d3d5b4be7ee4bdd1aa181fa90c57e3df2c301ec472
- 冻结驾驶舱 sha256 5ad438fb6f54a5898ca4ce907d41b9a3ac54de5a19ca25f2f0f3ee5528e5c50a 前后不变,独立片段未注入。
- 边界:只本地 127.0.0.1,未接 gw 总线统一事件层、无鉴权/多租户;模拟 payment_confirmed 无真扣款/签名;price=null、sellable=0、真数未翻。
- 入仓建议:executor/cockpit/cockpit_scheduled_downgrade_cell.html + 证据/截图,主席亲推。
