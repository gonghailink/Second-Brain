# 会员执行器挂宿主入口一格 · 实跑证据 2026-12-25

- 账本: `ledger-host.json` sha256 `ffd84d2d855973be5b90ce29cc1b12ccef8268aeda256b278628862d6a8ed5ea`
- 宿主: 127.0.0.1:32969 三入口(支付回调模拟/定时sweep/驾驶舱读账本)
- 坏回调(payment.pending): HTTP 400 callback_type_not_payment_confirmed 账本未变=true
- 支付确认回调激活medium: activated 真开 virtual_shop, virtual_ads, iot_connect, data_interface 保留关 matrix_social
- 驾驶舱入口读(激活后): tier=medium 存储 3.5/1024MB(0.3%) 商店=true 矩阵社交=false
- 回调重放: already_active 账本未变=true
- 定时器sweep自动回收: true (timer ticks=7,未手动触发) 回收关 virtual_shop, virtual_ads, iot_connect, data_interface
- 驾驶舱入口读(回收后): tier=free 存储 3.5/4MB(87.5%) 商店=false 笔记保留=2 末事件=expired_reclaimed
- 独立读回验证:
```
PASS host-user derive_ok
PASS host-user switches_match_tier_free — on=chart_basic,brain_navigate,document_creation,design_creation,image_creation,dev_assistant
PASS host-user quotas_match_tier — {"storageMB":4,"charts":2,"deepData":false,"devices":0,"groups":0,"sources":0,"shop":false,"showcaseWeight":0}
PASS host-user matrix_social_reserved_off
PASS host-user history_present — registered>activated>expired_reclaimed
PASS host-user data_retained_exact — {"brainNotes":["note-1","note-2"],"storageUsedMB":3.5}
VERIFY ALL PASS
```
- 总判定: PASS
- 边界: 只本地127.0.0.1;支付回调为模拟形状,真实支付通道未接;未部署;sellable=0,真数未翻。
