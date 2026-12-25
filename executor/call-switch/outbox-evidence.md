# 通话开关事件 outbox 真链证据（2026-12-25，只本地）

- 通话账本 sha256 `c5a702edf3121e2ef3b028de32e6608fc4c9b70485c9bc44d5176c9bcb2848a9`
- 事件账本 sha256 `f5252f54aeab8dd8899741c212310c70df5a83d128e46e31d3f7428e518427b6`
- 评估/四闸判定真变更与待发事件同账本同事务入 outbox，提交后才发布
  `call.switch_evaluated` / `call.gates_assessed`（payload 明记
  on=false/callOn=false/platform_reserved_off，四闸缺失逐项点名；
  四闸齐也只判可请拨，不自动开）。
- 拒绝类（开闸 flip/团队测试越界/凭证/政策绕过）与重放不入 outbox、
  不发事件；团队测试免费-only 允许也与公共层分开、不发开通事件。

1. **init_off_reserved** PASS `{"decision":"initialized_off_reserved","ok":true,"changed":true,"reservedState":"OFF_RESERVED","price":null,"sellable":0,"published":null}`
2. **free_off_channel_down_pending** PASS `{"callOn":false,"published":{"kind":"outbox_pending","id":"call.switch_evaluated:u-free:1","attempts":1,"error":"channel_not_open"}}`
3. **admin_advanced_still_off** PASS `{"callOn":false,"reason":"platform_reserved_off"}`
4. **all_tiers_off_outbox5** PASS `{"users":["u-free","u-admin","u-medium","u-single","u-expired"],"outbox":5}`
5. **gates_all_missing_named_pending** PASS `{"verdict":"gates_incomplete","missing":["helmsman_order","host_real_price","full_cost_ledger","compliance_list"]}`
6. **rejections_no_outbox_no_event** PASS `{"flip":"gates_incomplete","teamPublic":"team_test_scope_only","teamCharge":"free_only_hard_condition","cred":"credential_field_rejected","policy":"invalid_policy"}`
7. **team_test_free_separate_no_event** PASS `"team_test_allowed_local"`
8. **replays_no_outbox** PASS `{"evaluate":"already_recorded","gates":"already_assessed"}`
9. **flush_channel_down_stays_pending** PASS `{"attempted":1,"sent":0,"pending":6,"deadLetter":0,"results":[{"kind":"outbox_pending","id":"call.switch_evaluated:u-free:1","attempts":2,"error":"channel_not_open"}]}`
10. **crash_before_commit_both_absent** PASS `{"code":42}`
11. **crash_after_commit_both_present** PASS `{"code":43}`
12. **flush_after_recovery_seven_sent** PASS `{"sent":7,"received":7,"seqs":[1,2,3,4,5,6,7]}`
13. **flush_again_noop** PASS `{"attempted":0,"sent":0,"pending":0,"deadLetter":0,"results":[]}`
14. **gates_partial_online_sent** PASS `{"verdict":"gates_incomplete","missing":["full_cost_ledger","compliance_list"],"seq":8}`
15. **gates_complete_still_reserved_flip_rejected** PASS `{"verdict":"gates_complete_awaiting_helmsman_flip","flip":"opening_reserved_to_helmsman"}`
16. **gates_reset_real_state_sent** PASS `{"verdict":"gates_incomplete","seq":10}`
17. **crash_after_ack_pending** PASS `{"code":44}`
18. **duplicate_ack_no_double_event** PASS `{"sent":1,"ackSeq":11}`
19. **online_rejections_still_no_event** PASS `{"flip":"gates_incomplete","cred":"credential_field_rejected"}`
20. **tamper_control_detected** PASS `{"tamperExit":1}`
21. **independent_verify** PASS `"VERIFY ALL PASS"`

- 独立读回：VERIFY ALL PASS
- 诚实边界：本地真链一格，不是生产上线——同文件原子提交是本地 JSON，
  不是生产 DB 事务；崩溃点为注入钩子处真子进程退出，非随机 kill/断电；
  未租机/装机/建账号/买号码，未接 LiveKit/CF Realtime 生产/gw 总线
  统一事件层/驾驶舱 UI、无鉴权/多租户；通话公共层仍 OFF_RESERVED
  灰锁含管理员，开闸属掌舵人保留域；price=null、sellable=0、真数未翻。
