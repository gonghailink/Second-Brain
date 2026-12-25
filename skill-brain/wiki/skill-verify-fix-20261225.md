# Skill verify 相对路径误报修复（2026-12-25，S3 liudi-skill-verifyfix-s3-1225）

## 病灶（实跑复现）
- `progress_sync.py verify` 旧版对 log 的 artifact 只做 `expanduser` 后按调用方 cwd 找文件。
- log 里相对登记 5 件（seq22 `skill-concepts-20261225.md`、seq23 `scripts/progress_sync.py`、seq26 `skill-alias-20261225.md`、seq28 `skill-daily-trigger-20261225.md`、seq34 `skill-diff-close-20261225.md`），文件实存于 wiki/ 下。
- cwd=/tmp 实跑：`chain_ok=false`，5 件全误报「实物缺失」，exit 1。cwd=wiki 时才不误报——verify 结果依赖调用方站哪，是误报源。

## 修复（只改 wiki/scripts/progress_sync.py）
- 改前快照：`~/workspace/nexus-prime/snapshots/progress_sync.py.20261225-1943-verifyfix.bak`（11099B，sha256 `babb2bac80f9d98923f73475f0880ee381d81d4a3fce8560c01878a132ded8f0`）。
- 新增 `resolve_artifact(p)`：绝对/`~/` 原样；相对路径以 wiki 目录为基准（log 住 wiki/，相对指针默认相对 wiki），候选序 `wiki/rel` > `wiki父目录/rel`（兼容 `wiki/` 前缀）> `cwd/rel`；都不存在返回 `wiki/rel`，缺失点名仍报原登记串，真缺失不放过。
- superseded 改按解析后绝对路径比对：相对/绝对两种登记串指同一实物也算取代（旧版按登记串全等比，seq23 相对登记永远等不到绝对新行取代）。
- 改后：12010B，sha256 `5267915721931cb989b484f373be75de9b27aa39bec0f346b2051b1048b6c49a`，py_compile 过。log 旧行一字未改。

## 复验（实跑）
- 修复后、登记新行前：相对误报 5→0；只剩 seq23「实物hash已变」1 件——真漂移（本修复改了脚本本身），按规矩新行登记清零、不改旧行。
- 脚本走 `hot_auto.py deliver` 绝对路径登记 seq37（event 纠错）→ verify `chain_ok=true, problems=[]`，hot 重生 fresh（log 37 行对版），exit 0。
- 三 cwd 复验（/tmp、~、~/workspace）：均为 `log_rows=37, manifest_rows=18, chain_ok=true, problems=[]`，exit 0。verify 结果不再依赖 cwd。
- resolve 探针 6 例：相对件、`scripts/` 件、`wiki/` 前缀件、绝对件、`~/` 件均解析到实存文件；不存在件 `no-such-file-xyz.md` 解析为 wiki 下同名且 isfile=false，真缺失仍会被点名。

## 诚实标注
- 本修复只治 verify 路径解析误报；log 里相对/绝对登记串并存的历史不回改，新交付照旧走 hot_auto deliver 绝对路径。
- 未推仓（推仓须主席裁合并包）、未碰 D1、真数未翻，不自销账，待指挥官验收。
