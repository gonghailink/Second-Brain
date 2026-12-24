# 通话开关真跑证据 2026-12-25

OFF_RESERVED 全关含管理员；四闸判定落账；flip 保留域拒；
团队测试免费-only 与公共层分开。

- init: initialized_off_reserved unchanged=false
- free: evaluated unchanged=false
- medium: evaluated unchanged=false
- advanced: evaluated unchanged=false
- admin: evaluated unchanged=false
- single_grant: evaluated unchanged=false
- expired: evaluated unchanged=false
- replay_admin: already_recorded unchanged=true
- credential_rejected: stop unchanged=true
- gates_none: gates_assessed unchanged=false
- flip_gates_incomplete: stop unchanged=true
- gates_partial: gates_assessed unchanged=false
- gates_complete: gates_assessed unchanged=false
- flip_reserved: stop unchanged=true
- team_test_public_rejected: stop unchanged=true
- team_test_charge_rejected: stop unchanged=true
- team_test_free_allowed: team_test_allowed_local unchanged=true
- gates_reset_real_state: gates_assessed unchanged=false
- tamper_detected exit=1
- verify: VERIFY ALL PASS
- ledger sha256 d6db0bd8ccdc81ff945f475a346078c656c975cea96d7f5fa7da1829d5a47da4

边界：本地账本真执行；未租机/装机/建账号/买号码，未接
LiveKit/CF Realtime 生产，公共通话仍 OFF_RESERVED，price=null sellable=0。