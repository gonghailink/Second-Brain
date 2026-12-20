# 证据推仓执行（五线二十八批第1线）

- 时间：2026-12-20 11:43 CST 起，一手实跑
- 依据：batch27/evidence-pack.md 执行序照单
- 判定：**入仓过**；CI 绿运行号待补（Actions 禁用，钱保留域），不冒充全绿

## 执行实数

- 镜像 batch1–26（排除 __pycache__）→ `gonghailink/Second-Brain` 的 `team-docs/batch-evidence-20261220/`，未落 docs/，未用 -f
- 件数 **204**、总字节 **866,803**，逐批件数/字节与证据包 26 行全对平
- 逐件 sha256 源↔仓内副本比对：204 件 diff **0**（聚合哈希算法包内未写死分隔符，复算口径不同故不冒充对平；逐件比对为更强证据）
- 凭证形态扫描（AWS/GitHub token/Bearer/私钥头/sk-）：**0 命中**
- `git check-ignore` 落点无命中（exit=1），`git diff --cached --stat`：204 files changed, 12,764 insertions
- 提交 **23cb741d**（evidence: five-line batch1-26 artifacts 204 files），push 成功
- 远端回读：`git ls-remote origin main` = 23cb741de643469fa6990cdc39a850ee5ab01f23；远端树内该目录文件数 **204**

## 验收五证对照

1. 远端提交号：23cb741d ✓
2. 远端文件数=204 ✓
3. 逐批对平：件数/字节 26 行全对平 + 逐件 sha256 diff 0 ✓（聚合哈希口径差异已注明）
4. check-ignore 无命中 ✓
5. Actions 重开后 CI 绿运行号：**待补**——Actions 当前禁用（LIUDI027 dispatch 422，疑额度/账单属钱保留域），本次推仓未触发 CI 属已知状态；重开后首跑须验隐私守卫绿

## 边界

入仓只存证据，不改变各线判定：本地样机未部署、未接生产，各 README 待补照旧。
