# 矩阵社交开关事件 outbox 真链证据（2026-12-25，只本地）

- 矩阵账本 sha256 `f55fcd9fa3031389cedfa2d9e58b3a0262b1c39fff5df7d209201ddf79a2a249`
- 事件账本 sha256 `ddc5bb05958335b19e3ef854e72426ee72f9ff50a636714caa3a23c484548c6d`
- 评估真变更与待发事件同账本同事务入 outbox，提交后才发布
  `matrix_social.switch_evaluated`（payload 明记 on=false/platform_reserved_off）。
- 拒绝类（范围/政策绕过/开闸 flip/凭证）与重放不入 outbox、不发事件。

1. **init_off_reserved** PASS `{"decision":"initialized_off_reserved","ok":true,"changed":true,"reservedState":"OFF_RESERVED","price":null,"sellable":0,"published":null}`
2. **free_off_channel_down_pending** PASS `{"on":false,"published":{"kind":"outbox_pending","id":"matrix_social.switch_evaluated:u-free:1","attempts":1,"error":"channel_not_open"}}`
3. **admin_advanced_still_off** PASS `{"on":false,"reason":"platform_reserved_off"}`
4. **all_tiers_off_outbox5** PASS `{"users":["u-free","u-admin","u-medium","u-single","u-expired"],"outbox":5}`
5. **rejections_no_outbox_no_event** PASS `{"scope":"platform_reserved_off","policy":"invalid_policy","flip":"opening_reserved_to_helmsman","cred":"credential_field_rejected"}`
6. **replay_no_outbox** PASS `"already_recorded"`
7. **flush_channel_down_stays_pending** PASS `{"attempted":1,"sent":0,"pending":5,"deadLetter":0,"results":[{"kind":"outbox_pending","id":"matrix_social.switch_evaluated:u-free:1","attempts":2,"error":"channel_not_open"}]}`
8. **crash_before_commit_both_absent** PASS `{"code":42}`
9. **crash_after_commit_both_present** PASS `{"code":43}`
10. **flush_after_recovery_six_sent** PASS `{"sent":6,"received":6,"seqs":[1,2,3,4,5,6]}`
11. **flush_again_noop** PASS `{"attempted":0,"sent":0,"pending":0,"deadLetter":0,"results":[]}`
12. **crash_after_ack_pending** PASS `{"code":44}`
13. **duplicate_ack_no_double_event** PASS `{"sent":1,"ackSeq":7}`
14. **online_rejections_still_no_event** PASS `{"flip":"opening_reserved_to_helmsman","scope":"platform_reserved_off"}`
15. **tamper_control_detected** PASS `{"tamperExit":1}`
16. **independent_verify** PASS `"VERIFY ALL PASS"`

- 独立读回：VERIFY ALL PASS
- 诚实边界：本地真链一格，不是生产上线——同文件原子提交是本地 JSON，
  不是生产 DB 事务；崩溃点为注入钩子处真子进程退出，非随机 kill/断电；
  未接 gw 总线统一事件层/驾驶舱 UI、无鉴权/多租户；矩阵社交生产仍
  OFF_RESERVED 灰锁含管理员，开闸属掌舵人保留域；price=null、sellable=0、真数未翻。
