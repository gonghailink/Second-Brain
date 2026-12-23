# batch739 记忆核查（2026-12-20 20:56 CST）

判定：**AGENTS 已落地 / MEMORY 本体仍未落地 / 通话开关预留新口径两正本皆缺，增补 v2 已备齐**。测试 4/4 过（本席实跑），凭证扫描 0 值（仅 token×实物方法词）。

## 实物
- `check_memory.py` 1,198B 只读核查器（17 定版词 × 四文件）+ `result.json` 2,637B 真跑快照 + `test_check_memory.py` 1,055B，4/4
- `insertion-v2.md` 2,455B sha256 `c44bf10c…`——MEMORY 增补定稿 v2（承 batch705/718，LiveKit 条更新为 20:51 开关预留口径）

## 一手实数
- 日记层 `~/memory/2026-12-20.md` 652,310B，今日定版全量在册，非记忆丢失。
- `AGENTS.md` 44,361B `4487b4c6…`（batch699 落地）：17 词缺 3——仅「开关预留/OFF_RESERVED/暂不搞 VM」（20:51 新令，落地后新增缺口）。
- `MEMORY.md` 30,676B `464c348c…` 未动（子队只读卡点，batch705/718 同数）：17 词全缺，提炼层欠账未销，不冒充已入正本。
- batch718 patched 32,908B `3d09050d…` 同缺通话开关 3 词——直接落 patched 会带旧 LiveKit 口径（内部默认开/须外置 VM），与 20:51 令冲突，**勿直接落**。
- insertion-v2 17 词缺 0：6+1/售卖部 60–70%/ERP 通讯办公/实时事件层/LiveKit 开关预留 OFF_RESERVED 暂不搞 VM/统一图纸 batch682/embedding DEGRADED 书办 152。

## 待主会话一步
把 insertion-v2 插入 MEMORY.md `## Current open work` 前（锚点唯一，batch705 已核）并回读（应约 33,131B=30,676+2,455），提炼层欠账全销；AGENTS 补通话开关预留一句（或下版并入）。脑内正本待 embedding 恢复亲写回读；证据入仓下增量带本包 README。
