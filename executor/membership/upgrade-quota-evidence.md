# 会员升级事件驱配额扩容真链证据 2026-12-25

真跑 9/9 ALL PASS（只本地 127.0.0.1）

- PASS free_quota_over_limit_rejected — limit=4 usage=3 reject10=over_quota
- PASS unpaid_upgrade_no_event_no_expand — reason=paid_tier_requires_payment_confirmed events=0
- PASS entry_upgrade_expands_quota — seq1->2 storage 4->300 usage3->253 headroom=47
- PASS medium_upgrade_expands_quota — seq3->4 storage 300->1024 usage=953 headroom=71
- PASS same_tier_renewal_no_expand — seq5 no_expand events=5
- PASS downgrade_scheduled_no_shrink — decision=downgrade_scheduled limit=1024 events=5
- PASS advanced_upgrade_expands_quota — seq6->7 storage 1024->10240 usage=9953 headroom=287
- PASS no_quota_account_stop — seq8 stop=quota_account_not_found events=8
- PASS replay_no_double_expand — replayed=5 decisions=already_seen,already_seen,already_seen,already_seen,stop events=8

终态配额: tier=advanced storageMB 上限=10240 用量=9953 余量=287 charts=6 devices=10 groups=10 deepData=true weight=4

账本: membership 5620B sha256=bf0d36d522f4121a4f6a87baa2c0f110b50b12529e8b80623cabc264edaa34f8
账本: quota 3779B sha256=2db3c15c4c7116e6ea063ea7bf9c8b758d5448e94524fe9ee6f2667303bd08eb
账本: event 9347B sha256=439bcbd50389dfe051413bb8292854a0c1d3d5c09c3342210e2b499decf472e1

诚实边界: local only 127.0.0.1; no gw bus unified event layer, no cockpit UI, no auth/multi-tenant; prices provisional draft 15/35/70 configurable, simulated payment_confirmed no real charge/signature; downgrade shrink on expiry is separate cell; price=null sellable=0 true numbers unflipped
