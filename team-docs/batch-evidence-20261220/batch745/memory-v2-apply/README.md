# batch745 记忆 v2 落地（2026-12-20 20:58 CST）

判定：**AGENTS 通话开关口径已落地 / MEMORY v2 补丁备齐过、本体待主会话落地**。测试 8/8 过（本席实跑），凭证扫描 0 值。

## 实物
- `MEMORY.md.patched-v2` 33,132B sha256 `5c929616…`——batch739 insertion-v2（2,455B `c44bf10c…`）插入 `## Current open work` 前（锚点唯一），diff 仅增补段+1 空行，17 定版词缺 0，无旧「内部默认开」口径。
- `MEMORY.md.before` 30,676B `464c348c…` 回滚快照；`insertion-v2.md` 副本；`result.json` 机器可读实数；`test_apply_v2.py` 8/8。
- `AGENTS.md.before` 44,361B `4487b4c6…` 改前快照。

## 已落地
- `~/AGENTS.md` 44,361B → **44,623B** `4b800644…`：最新图纸条通话段原地改——17 项旧口径删，改深学定版 24 项（P0×13/P1×7/P2×4，batch716）+ 掌舵人 20:51 功能开关预留（总开关 OFF_RESERVED 三面全关含管理员、灰显占位、暂不搞 VM、不租机不装机不建账号不买号码、四闸齐才许拨、判定日只判开关占位）。回读三词各 1 处、旧句 0，batch739 缺口 3 销。

## 待主会话一步（不冒充已入正本）
- `~/MEMORY.md` 现仍 30,676B `464c348c…` 未动（记忆正本子队只读）。主会话把 `MEMORY.md.patched-v2` 落为 `~/MEMORY.md` 并回读应 33,132B `5c929616…`，提炼层欠账全销。勿落 batch718 旧 patched（32,908B，带旧 LiveKit 口径）。
- 脑内正本待 embedding 恢复亲写回读；证据入仓下增量带本包 README。
