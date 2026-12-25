# 到期事件驱配额缩容真链证据 2026-12-25

真跑 8/8 ALL PASS（只本地 127.0.0.1）

- PASS medium_expand_and_usage — seq1->2 limit=1024 usage=500/5/3
- PASS not_expired_no_shrink — events=2 limit=1024
- PASS expiry_shrinks_quota_usage_retained — seq3->4 limit 1024->4 usage kept 500 overage=496 headroom=-496
- PASS overage_allocation_rejected — reject=over_quota usage=500
- PASS repurchase_reexpands_usage_kept — seq5->6 limit 4->300 usage=500 overage=200
- PASS stale_expiry_no_shrink_renewed — seq11 stale limit=10240 events=11
- PASS no_quota_account_stop — seq13 stop=quota_account_not_found events=13
- PASS replay_no_double_shrink — replayed=3 decisions=already_seen,stale_expiry,stop events=13

终态配额 shrink-user: tier=entry storageMB 上限=300 用量=500 超额=200 charts 上限=4 用量=5
终态配额 stale-user: tier=advanced storageMB 上限=10240 用量=100（旧到期未误缩）

账本: membership 7959B sha256=35f2a399c56bcfca0cb50123acfacf114ca6a382f89a8c116d1588358374606c
账本: quota 6913B sha256=5df6b65f80d703711c27d967adf486378b1cbc836b220afe38f4dc3ac10734b3
账本: event 14600B sha256=d708a30206abb8ba73cf4bbfc6d9b7e9843af88baa08b38d8b547ce703ced938

诚实边界: local only 127.0.0.1; no gw bus unified event layer, no cockpit UI, no auth/multi-tenant; prices provisional draft 15/35/70 configurable, simulated payment_confirmed no real charge/signature; shrink lowers limits only, usage/data retained, overage blocks new allocation; price=null sellable=0 true numbers unflipped
