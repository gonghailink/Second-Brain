# 备份 sync 证最小真执行证据（2026-12-25 04:08 CST，只本地）

真动作已跑通：本地最新真包同步到本地冷存目录，哈希比对 + 读回验证 +
幂等复跑，三段全过。执行件 `sync_true_run.py`（差集判定复用
`code/sync_check.py` 的 upload/skip/conflict 逻辑），回执
`sync-true-run-receipt/sync-true-run-20261225-040857.json`。

## 前后态

- 前：冷存目录 `cold-store-local/` 不存在，差集判定
  `upload=[brain-2026-12-23.json.gpg]`。
- 首跑 outcome=`synced`（04:08:56→04:08:57 CST），差集转
  `skip=[brain-2026-12-23.json.gpg]`，upload/conflict 均空。
- 复跑 outcome=`skip_idempotent_already_synced`（同 sha 不重传）。

## 实物对平（脚本外独立复核）

- 源：`~/workspace/repos/second-brain/backups/brain-2026-12-23.json.gpg`
  528,796B，sha256
  `cddf3d115ae6bc4f0d58af2b6b7247962f935b4c4d0e3c6d9f42aeaf69c66478`
  （与 2026-12-24 README 记录 `cddf3d11…66478` 对版）。
- 冷存：`cold-store-local/NexusPrime/brain-cold/brain-2026-12-23.json.gpg`
  528,796B，sha256 同上；`cmp` 逐字节一致。
- 纪律：只增不删（静态核无删除/联网调用）、同名 sha 不符停跑不覆盖
  （conflict 分支）、拷贝先落 `.part` 验哈希再 `os.replace` 晋升。

## 诚实边界（不翻证）

本地冷存真跑通的是**同步动作链**；四证之「定时同步证」仍 **0/4 未翻**——
远端 R2 `NexusPrime/brain-cold/` 真同步仍欠 SYNC-APPROVAL 待批格：
gw scheduled handler、secret 登记（凭证域主席亲手）、cron 行+部署
（保留域点头）、dry-run + 真跑两回执。本件未联网、未碰凭证、未删除、
未部署，`flips_sync_proof=false`，price=null。
下一步真接线：handler 施工时直接复用本件的差集+幂等+读回对平逻辑，
把 DST 换成 R2 前缀即可，动作链已验。
