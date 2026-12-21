# S5 备份清单台真功能证据 2026-12-22（待指挥官验收，不自销账）

不碰真包、不碰凭证、不购买、未部署。

## 真功能
- 清单模板 10 项（关键 6：指纹登记齐/哈希全值/目录登记齐/异地副本/解密沙箱过/恢复演练过；非关键 4：介质腿/加密确认/保留策略/持包席点名），提案口径待指挥官定版。
- 运行登记校验：done 须 evidenceRef、关键项禁 na、na 须理由、未知/重复项、未来时间整条拒；自报 complete/ready/passed/recoverable/usable/verified 及凭证/内容/金额/购买字段（嵌套）整条拒。
- 完整度与判定纯由逐项状态推导：关键缺 → blocked-critical-missing 逐名列；非关键未完 → incomplete-noncritical；操作人=复核人 → blocked-self-check；全齐只到 checklist-complete-awaiting-acceptor，台永不自判通过。
- 登记闸：同 runId 同字段幂等、异字段冲突停闸不覆盖。CLI 无参出台账、`--template` 出模板、`--check` 只校验评估不写（自报 complete 样例实测拒收 exit1）。

## 现状真数
- 已知包 2（pack-2026-12-19 GitHub 腿 526,741B / pack-2026-12-17 网盘腿 518,508B）；清单运行登记 0，两包均无清单，判定 checklist-gaps-open。
- 指纹仍缺 14 字段；四证 0/4，recoverableProven=false，productionReady=false，ruling=null，executed=false，purchaseAllowed=false，amount=null。清单齐≠可恢复。

## 实物（comms-methods/）
- backup-checklist-desk-core.mjs 5,938B sha256 b6dc263b
- backup-checklist-desk.mjs 1,581B sha c658098b
- backup-checklist-desk-2026-12-22.json 950B sha 42cf4595 + .md 381B（CLI 实跑生成回读对版）
- verify-backup-checklist-desk.mjs 3,975B sha 5a712234：实跑两遍均 16 pass / 0 fail

## 待指挥官裁
模板 10 项/关键 6 项口径定版、首轮真清单运行排程与唯一操作人/复核人（指纹登记齐后）、na 适用范围；介质三决策与购买归 James（钱只列不买）。
