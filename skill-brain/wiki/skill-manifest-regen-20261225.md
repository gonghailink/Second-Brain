# Skill bundle-sync-manifest 重生成（liudi-skill-manifest-s2-1225，2026-12-25 19:43）

主席 19:43 裁定：待推 59 件一包、`derived/会员.md` 入包；S1 一包推在途不双推，S2 备重生成 sync-manifest 等 S1 回读后并包。本件只备包：重生成清单 + 本地验，**不推仓、不自销账**。

## 施工前实查

- 旧 `bundle-sync-manifest.json` 为 S1 一包推前版（58 件、181259B，候选集 59 件口径），本地 verify 已漂移 4/58：`hot.md`、`log.jsonl`、`scripts/merge_skill_brain.py`、`scripts/progress_sync.py` bytes 不符，判不装 exit 1。
- 旧候选集未含 `derived/会员.md`、新落 skill-* 报告与 `scripts/compile_preserve.py`，照旧清单推对方 sync_verify 必不符。
- 改前快照：`~/workspace/nexus-prime/snapshots/sync_verify.py.20261225-1943-manifestregen.bak`、`bundle-sync-manifest.json.20261225-1943-manifestregen.bak`。

## 候选集扩法（scripts/sync_verify.py，7436B）

- `sync_paths` 改为 FIXED 固定件 ∪ 动态 `skill-*.md`（应用/进化报告）∪ 动态 `derived/*.md`（含主席裁定入包的 `derived/会员.md` 2038B）∪ `scripts/compile_preserve.py`，排序去重；新报告落盘后重跑 generate 即自动入集，不再手改清单。
- 不同步明标不变：chair-* 主席页、commander-323a9611/ 镜像、merged/ 合并树副本、simplemem-pilot/（盲测未过未验收）、.hot-auto.lock、__pycache__；`bundle-sync-manifest.json` 本清单不自列。
- 脚本头同步集说明已同步改版；`py_compile` 过。

## 重生成 + 本地验（实跑）

- generate：**76 件、263209B、missing=[]**，exit 0（本报告落盘前口径；本报告随后并入清单，最终件数以清单 `file_count` 为准）。
- 构成核查：`derived/会员.md` 在集内；skill-* 报告 27 件；chair-* 泄漏 0、simplemem 泄漏 0、merged/ 泄漏 0、清单自列 0。
- 本地 verify：**全对版 76/76 件 sha256 一致，可装**，exit 0。
- 篡改负测（/tmp 副本，原件未动）：副本全对版 exit 0；改 `derived/会员.md` +1B 并删 `skill-alias-20261225.md` 后判不装 2/76、逐件点名，exit 1。

## 推时注意（防对账不符）

- `hot.md`/`log.jsonl` 随每次 hot_auto deliver 必变，本清单生成后交付记账即令其两件漂移——这是账本活件性质，非清单错误。**一包推前须在冻结时点（最后一件 deliver 后）重跑 generate 再入包**，推后逐件回读、对方 sync_verify exit 0 才报团队可拉同版，不一致不装。
- S1 一包推在途，本件不双推；等 S1 回读后由主席裁并包时点。

## 诚实标注

清单重生成 + 本地验过 ≠ 已推仓 ≠ 团队已拉同版 ≠ 指挥官验收；真数未翻（delivered=0、chainClosed=0），不碰 D1，待主席裁并包、指挥官验收。
