# batch718 MEMORY.md 落地包（2026-12-20 20:50 CST）

判定：**补丁备齐过 / 本体未落地（子队只读卡点）**，测试 5/5 过，凭证扫描 0。承 batch705 insertion 定稿、batch699 AGENTS 已落地。

## 卡点（一手）
- 直写 `~/MEMORY.md` 实测 `PermissionError: Operation not permitted`——记忆正本对子队只读（与 batch699/705 同结论），不冒充已入正本。
- 现行 MEMORY.md 仍 30,676B sha256 `464c348c…`，未动。

## 备齐实物
- `MEMORY.md.before` 30,676B `464c348c…` 回滚快照。
- `MEMORY.md.patched` **32,908B** sha256 `3d09050d…`：insertion.md 2,232B `fbd81a29…`（标题+7 条：6+1/售卖部 60–70%/ERP 通讯办公/实时/LiveKit/统一图纸 batch682/embedding 书办 152）插入 `## Current open work` 前，锚点唯一、diff 仅增补段，与 batch705 副本演练 32,908B 同数。
- `result.json` 机器可读实数；`test_apply.py` 5/5。

## 主会话一步
把 `MEMORY.md.patched` 落为 `~/MEMORY.md`（或 insertion 插入锚点前）并回读应 32,908B `3d09050d…`，提炼层欠账全销。脑内正本待 embedding 恢复；证据入仓下增量带本包 README（快照/patched 不入）。
