# 矩阵社交开关 OFF_RESERVED 真跑证据（2026-12-25，只本地）

- 账本：matrix-social-ledger.json sha256 `3e444181418b10235256769d2fbb214c21b8aefa6f64fc8d9f8cff94caefc907`
- 判定复用 membership_switch_check，不另造；开闸属掌舵人保留域，执行器拒 flip。

1. **1_init_off_reserved** → `{"decision":"initialized_off_reserved","ok":true,"changed":true,"reservedState":"OFF_RESERVED","price":null,"sellable":0}`
2. **2_free_user** → `{"decision":"evaluated","ok":true,"changed":true,"userId":"u-free","tier":"free","isAdmin":false,"matrixSocial":{"on":false,"reason":"platform_reserved_off","manager":"platform_reserved","goTo":null,"membershipWouldOpen":false},"reservedOffCount":1,"price":null,"sellable":0}`
3. **3_medium_user_min_tier** → `{"decision":"evaluated","ok":true,"changed":true,"userId":"u-medium","tier":"medium","isAdmin":false,"matrixSocial":{"on":false,"reason":"platform_reserved_off","manager":"platform_reserved","goTo":null,"membershipWouldOpen":true},"reservedOffCount":1,"price":null,"sellable":0}`
4. **4_advanced_user** → `{"decision":"evaluated","ok":true,"changed":true,"userId":"u-advanced","tier":"advanced","isAdmin":false,"matrixSocial":{"on":false,"reason":"platform_reserved_off","manager":"platform_reserved","goTo":null,"membershipWouldOpen":true},"reservedOffCount":1,"price":null,"sellable":0}`
5. **5_admin_advanced** → `{"decision":"evaluated","ok":true,"changed":true,"userId":"u-admin","tier":"advanced","isAdmin":true,"matrixSocial":{"on":false,"reason":"platform_reserved_off","manager":"platform_reserved","goTo":null,"membershipWouldOpen":true},"reservedOffCount":1,"price":null,"sellable":0}`
6. **6_single_grant_advanced** → `{"decision":"evaluated","ok":true,"changed":true,"userId":"u-single","tier":"advanced","isAdmin":false,"matrixSocial":{"on":false,"reason":"platform_reserved_off","manager":"platform_reserved","goTo":null,"membershipWouldOpen":true},"reservedOffCount":1,"price":null,"sellable":0}`
7. **7_expired_advanced** → `{"decision":"evaluated","ok":true,"changed":true,"userId":"u-expired","tier":"free","isAdmin":false,"matrixSocial":{"on":false,"reason":"platform_reserved_off","manager":"platform_reserved","goTo":null,"membershipWouldOpen":false},"reservedOffCount":1,"price":null,"sellable":0}`
8. **8_user_ai_scope_attempt** → `{"decision":"stop","ok":false,"reason":"platform_reserved_off","charge":0,"price":null,"sellable":0,"usable":false,"goTo":null,"unlockTier":null,"manager":"platform_reserved"}`（账本 sha 未变=true）
9. **9_policy_bypass_attempt** → `{"decision":"stop","ok":false,"reason":"invalid_policy","charge":0,"price":null,"sellable":0,"usable":false,"errors":["platform_reserved_switch_highest"]}`（账本 sha 未变=true）
10. **10_platform_flip_attempt** → `{"decision":"stop","ok":false,"reason":"opening_reserved_to_helmsman","charge":0,"price":null,"sellable":0,"usable":false,"reservedState":"OFF_RESERVED","changed":false}`（账本 sha 未变=true）
11. **11_replay_admin_evaluate** → `{"decision":"already_recorded","ok":true,"changed":false,"userId":"u-admin","matrixSocial":{"on":false,"reason":"platform_reserved_off","manager":"platform_reserved","goTo":null,"membershipWouldOpen":true},"price":null,"sellable":0}`（账本 sha 未变=true）
12. **12_credential_field_attempt** → `{"decision":"stop","ok":false,"reason":"credential_field_rejected","charge":0,"price":null,"sellable":0,"usable":false,"field":"apiKey"}`（账本 sha 未变=true）
13. **13_tamper_control** → `{"verifyExitOnTamperedLedger":1,"detected":true}`

- 独立读回：VERIFY ALL PASS
- 诚实边界：本地账本真执行；未接 gw 总线/生产 DB/驾驶舱 UI，
  矩阵社交生产仍 OFF_RESERVED 灰锁含管理员，price=null、sellable=0、真数未翻。
