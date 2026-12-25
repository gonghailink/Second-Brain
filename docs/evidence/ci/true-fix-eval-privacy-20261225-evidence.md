# CI eval privacy 族真修（2026-12-25，只本地 worktree，未推仓）

## 复现
- 基线 origin/main `addc4bc15` + 前七补丁（datebomb/team-mode/dashboard/hardcoded-color/backdrop-fullscreen/en-labels/hashtags-perf），隔离 worktree `wt-eval`（home 盘；/tmp 仅 512M 塞不下全仓）。
- `test/eval/privacy.test.ts`：**1 failed / 23 passed**，唯一红 `guard 1 > no tracked file is also ignored`。

## 根因
- `.gitignore` 有 `docs/*` 默认忽略；51 个 tracked docs 文件被 force-add 后未 re-include：`docs/chair-control-board.md`、`docs/prevention-implemented.md`、`docs/evidence/**` 49 件。
- 文件级 negation 单独写无效（父目录 `docs/evidence` 被排除，git 不下钻）：首试只写 51 条 `!文件`，tracked-but-ignored 仍 49。

## 修法（1 文件 .gitignore，+72 行）
- 逐 tracked 文件精确名 negation（不放开整个目录）：顶层 2 件直写；evidence 先 `!docs/evidence/` + `docs/evidence/**` 再忽略，再逐子目录（13 个）`!dir/` + 逐文件（49 件）negation。
- 新 untracked docs 仍默认忽略：探针 `docs/evidence/backup/new-untracked.md`、`docs/evidence/new-untracked.md`、`docs/superpowers/eval-private/x/corpus.jsonl` 均仍 ignored（check-ignore --no-index 实测）。
- 未改测试、未弱化断言；与前七补丁无重叠（只动 .gitignore），干净基线 `git apply --check` 过、重 apply 后 tracked-but-ignored=0。

## 验证
- privacy 单跑 **24/24 passed**（含全仓 canary 扫描 15.9s）。
- 邻居：repo-hygiene **12/12**、core-data **30/30** passed。
- 四文件并行跑时 privacy 全仓扫描 30s 超时、public-cli beforeAll hook 10s 超时（transform 9.78s，本地 1.5 CPU 节流），单跑 privacy 即绿；public-cli 超时与本修无关（未改其路径/规则语义），如实记。

## 实物
- `eval-privacy.patch`（3,555B，主席亲推）

## 诚实边界
- 本族 1 红清零；其余族未在本格，CI 全绿未成。后续再 force-add docs 文件仍会触发 guard 1——那是闸的本意，届时照此逐名 re-include。
