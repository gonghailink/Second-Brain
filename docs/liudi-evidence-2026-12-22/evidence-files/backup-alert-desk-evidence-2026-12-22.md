# S5 备份告警台真功能证据 2026-12-22（待指挥官验收，不自销账）

不碰真包、不碰凭证、不购买、未部署、永不外发通知。

## 真功能
- 8 类告警（包过期/同步落后/指纹未齐/四证未齐/无不可变腿/心跳缺失/验证失败/副本分歧），登记校验：alertId 格式、来源指针必填、未来时间、未知类整条拒；自报 severity/resolved/acked/sent/notified/recoverable 及凭证/内容/金额/购买字段（嵌套）整条拒。
- 严重度纯推导：类基础档 + ageDays≥7 升一档、≥30 再升封顶 critical（提案口径）；ack SLA 逐类（critical 4h/high 24h/medium 72h 提案），逾期纯推导。
- 生命周期：ack→acknowledged、escalate→escalated、resolve-request 只到 resolved-awaiting-acceptor（须 evidenceRef、验收人≠解决人），台永不自判解决、externallyNotified 恒 false。
- 登记闸：同 alertId 同字段幂等、异字段冲突停闸；同 kind+subject 未解决重复登记判 duplicate-open 不新开。
- CLI 无参出台账 json+md、`--check` 只校验不写（自报 severity 样例实测拒收 exit1）。

## 现状真数
- 种子只登记已实查缺口 7 件全 open：网盘包过期 high、GitHub 包过期 high、同步落后 medium、指纹缺 14 字段 high、四证 0/4 high、无不可变腿 medium、心跳 beats=0 medium；判定 alerts-open，ack 逾期 0（种子 raisedAt 2026-12-22 05:40 CST 口径）。
- 四证 0/4，recoverableProven=false，productionReady=false，ruling=null，executed=false，purchaseAllowed=false，amount=null。告警登记≠可恢复。

## 实物（comms-methods/）
- backup-alert-desk-core.mjs 8,403B sha256 f9697315
- backup-alert-desk.mjs 1,560B sha e206c600
- backup-alert-desk-2026-12-22.json 2,941B sha 8cce7c47 + .md 850B sha 5e4eacdc（CLI 实跑生成回读对版）
- verify-backup-alert-desk.mjs 3,329B sha 3e9ae4ce：实跑两遍均 23 pass / 0 fail

## 待指挥官裁
8 类与基础档/升档阈值（7/30 天）、ack SLA（4/24/72h）定版、7 件种子告警 ack/升级唯一操作人、外发通知通道与时点（本台不外发）；介质三决策与购买归 James（钱只列不买）。
