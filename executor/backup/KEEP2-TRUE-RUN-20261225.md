# 备份 keep2 证本地真跑证据（2026-12-25 04:14 CST，只本地测试包）

真动作已跑通：本地测试冷存多版本真保留最新 2 包、旧版逐包点名真删、
删后读回对账、新包滚动、幂等复跑、批复清单过期 DRIFT 停手负对照，
四步七查全过。执行件 `keep2_true_run.py`（判定复用 `code/keep2_check.py`
的 keep/delete/DRIFT 逻辑），回执
`keep2-true-run-receipt/keep2-true-run-20261225-041411.json`。

## 前后态（合成测试包，带 TEST 标记，包名镜像真包形态）

- 种入 5 包：`brain-2026-12-17/18/19/21/22.json.gpg`
  （2,706 / 3,315 / 3,924 / 4,533 / 5,142B，哈希在回执 seeded 段）。
- 负对照：批复清单漏列 12-19（清单过期形态）→ outcome=
  `drift_stop_nothing_deleted`，零删除、目录哈希清单不变。闸真在拦。
- 真跑一：判定 keep=[12-21, 12-22]、delete=[12-17, 12-18, 12-19]，
  逐包真删旧 3 包；读回恰剩保留 2 包、保留包哈希不变。
- 滚动：新包 `brain-2026-12-23.json.gpg`（5,751B）入冷存后重跑，
  keep 前移为 [12-22, 12-23]，旧保留包 12-21 变拟删并真删；
  读回恰剩最新 2 包、哈希不变。
- 幂等复跑：恰 2 包，outcome=`already_keep2_idempotent`，零删除。
- 旧版清单证据：四步合计真删 4 包 14,478B，逐包名/字节/sha256
  在回执 `deleted_total` 段（删前登记，非事后编）。

## 实物对平（脚本外独立复核）

- 终态测试冷存 `keep2-test-cold-store/NexusPrime/brain-cold/` 恰 2 包：
  12-22 包 5,142B sha256 `bd9108e37d79…85240`、
  12-23 包 5,751B sha256 `37fbac40a79e…40843`，
  与回执 `final_packs` 逐字一致（独立 sha256sum 复算）。
- 真冷存 `cold-store-local/` 真包 `brain-2026-12-23.json.gpg`
  sha256 `cddf3d115ae6…66478` 未动；删前逐包验 TEST 标记、
  无标记整步拒删，结构上删不到真包。
- 纪律：只本地（静态核无联网/子进程调用）、逐包点名删不通配、
  批复不符 DRIFT 停手不多删（KEEP2-APPROVAL.md §3/§4）。

## 诚实边界（不翻证）

本地测试包真跑通的是 **keep-2 动作链**（列包→判定→逐包删→读回→
滚动→幂等）；四证之 keep-2 证仍 **0/4 未翻**——远端 R2
`NexusPrime/brain-cold/` 真删旧包属保留域，仍欠 KEEP2-APPROVAL 待批格：
掌舵人批「删哪几包」→ 删前远端只读复列（清单已过期风险 §4）→
主席亲跑逐包删 → 删后回读落 `backup-keep2-readback/` 翻证。
本件未删真包、未联网、未碰凭证、未部署，
`flips_keep2_proof=false`，price=null。
下一步真接线：批后主席亲跑时直接复用本件判定+逐包删+读回对账链，
把 TEST_COLD 换成远端 list/delete 入口、删前复列对批复清单即可，
动作链已验。
