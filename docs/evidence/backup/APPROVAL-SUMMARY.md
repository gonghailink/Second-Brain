# 备份四证呈裁总包（2026-12-24 15:42 更新，只本地，price=null）

四证现况 **0/4**，未部署，price=null。2026-12-24 15:42 本地实跑
`check_four_proofs.py`：自测 15/15，实查 score=0/4（本地包 29、
17,192,725B、2026-11-22~12-23、缺 11-27/12-11/12-20）。
本包是四证呈裁总入口：逐证「待裁什么 / 准备到哪 / 翻证认什么」。
翻证一律认回执目录实数 + 脚本自动翻牌，不认口头、不认准备件。

## 逐证呈裁表

| 证 | 待裁一句话 | 批域 | 准备态（本地实物） | 翻证认什么 |
|---|---|---|---|---|
| #3 keep-2 | 远端删 12-17/12-18/12-19 三包（合计 1,566,595B），保留 12-21/12-22；执行前远端复列，清单已变（尤其 12-23 包已上远端）停手重报，不多删 | 不可逆删除，掌舵人批 | KEEP2-APPROVAL.md（5,318B） | 删后 list 恰剩 2 包 + 拉回哈希对版，回执落 `backup-keep2-readback/` |
| #2 解密复验 | 批准主席用口令解密 `brain-2026-12-23.json.gpg`（528,796B，sha256 `cddf3d11…66478`）一次复验，口令不落盘不外发，明文即用即删；最新包已换代停手重报 | 凭证，掌舵人批、主席亲手 | DECRYPT-APPROVAL.md（6,328B）；gpg 结构 AES256/SHA512-S2K/MDC 实测真 | 四件实数齐（条目>=30/抽样回读/明文哈希对平/即删回执）落 `backup-decrypt-true-receipt/` |
| #1 定时同步 | handler 施工开工（主席裁）→ staging 凭证登记（主席亲手，新登记非复用）→ cron 行+部署（掌舵人点头）→ dry-run 后真跑两回执 | 开发/凭证/部署分格批 | SYNC-APPROVAL.md（4,478B）；handler 四缝+链模拟 56/56、接线 A+A+A 已裁、dryrun 独立前缀案A 已裁、bucket 回执判定+fetcher+双源对账+切换裁定包齐（见下） | 首跑回执+次日自动跑第二回执落 `backup-sync-run-receipt/`，bucket 源判定翻牌；单回执/手动跑不翻 |
| #4 版本自报 | 部署母体（掌舵人点头，第一闸）→ meta 回读 → workflow 接线亲推（gw 总线凭证，+4 行补丁已备）→ 连续 2 日实跑 | 部署保留域，掌舵人点头 | VERSION-APPROVAL.md（5,920B）；代码 `6ab9fc9e0` 入仓、测试 21/21 | meta 回读在位（`backup-meta-readback/`）+ 连续两自然日 schedule manifest 回执（`backup-manifest-2day/`）；单日/断日不翻 |

## #1 准备面增量（2026-12-24 下午，只本地未接线）

- handler 骨架：四缝（manifest/body/receipt/alert）+ 全链模拟，
  `handler-skeleton/`（INTERFACE.md 9,058B、WIRING-PLAN.md 7,843B）；
  接线三裁 A+A+A（staging 面/同桶异前缀回执/告警现面走 gw 总线），
  顺序面5→1+2→3→4。staging 凭证是**新登记**，现链无 R2 写步，
  「复用冷存凭证」假设已证伪（STAGING-PATCH.md）。
- dryrun 回执：独立前缀 `backup-sync-dryrun-receipt/` + 独立八键形
  （案A 已裁），与真回执互拒，演练永不翻证。
- bucket 回执判定：CHECK-BUCKET-RECEIPT-DESIGN.md（10,018B）；
  bucket/file 双源判定纯函数、fetcher 薄层（FETCHER-WIRING.md
  4,506B）、双源对账（DUAL-SOURCE-RECONCILE.md 4,143B）、
  切换裁定包（SWITCH-RULING-PACK.md 2,050B，六闸全齐才呈裁）。
- gw 只读器官：入口名本地无实物，未编造；登记闸两段
  （wire/accept）已备（GW-READONLY-ENTRY.md 8,782B），
  施工时核 gw 工具清单原文填登记过闸才接 fetcher；
  核出需新钥匙停手回主席（新增凭证默认 0）。

以上全是准备面：器官未核、handler 未施工、cron 未加、真回执 0，
#1 仍 NOT_PASS。

## 执行顺序（不变）

1. **#3 与 #2 可并行先批先跑**：独立无冲突，各自一跑翻一证，
   0/4→2/4。解密目标包 12-23 不在 keep-2 拟删名单内。
2. **#1 随后**：keep-2 删一次只翻一次，长期守住靠 #1 闭环；
   #1 未闭环前每日新包会让 keep-2 再次漂移。
3. **#4 最后且顺序写死**：部署母体 → /export `_meta` 回读 →
   workflow 接线 → 连续 2 日实跑。接线早于部署会让 manifest 闸
   拒造、每日 05:30 备份整跑红自断，禁止倒序。

## 呈裁纪律

- 四证四批互不捆绑：批一证只授权该证动作，不顺带授权其他证
  （删包批≠解密批≠部署批≠凭证登记）。
- 每证执行前复核现状与本包一致（远端清单/最新包/部署态），
  不符停手重报，不按旧表执行。
- 合成演练、结构完整、准备件测试全绿都不算过证；
  六弟 1/4 说法与告警去重件不采信为过证证据。

诚实边界：本包为呈裁汇总，非任何一证的执行本身；
批前四证保持 **0/4**，未部署，price=null。
