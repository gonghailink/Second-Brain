# Actions 禁用根因只读查（2026-12-20，五线十批第3线）

## 公开 REST 实查（一手，2026-12-20 11:28 CST）
对 `gonghailink/Second-Brain` 四端点未认证 GET：
- `GET /repos/gonghailink/Second-Brain` → **403 API rate limit exceeded**
- `GET .../actions/workflows` → **403 rate limit**
- `GET .../actions/runs?per_page=5` → **403 rate limit**
- `GET .../actions/permissions` → **403 rate limit**

判定：公开未认证通道被限流（共享出口 IP），**无法以公开 REST 独立核实** Actions 状态；403 是限流不是禁用证据，不冒充结论。仓为私有，公开通道本就看不到 workflows/runs 明细。

## 账本一手证据（六弟 LIUDI202612200027，转述层待指挥官复核）
- CI 根因修复已推 main `945e5c23`，本地 privacy 全绿、受影响文件 59 过/160 过 1 跳。
- push 未触发 CI；手动 dispatch 报 **HTTP 422 "Actions has been disabled for this repository"**。
- 末次运行 `50557339620` 停在 00:05Z。
- permissions API（六弟认证查）显示 `enabled=true`。

## 本地实物核对（一手）
- `.github/workflows/` 11 个 workflow 文件在位，ci.yml push(main/v*)+pull_request+workflow_dispatch 触发，paths-ignore 仅 mesh/**——代码侧触发配置正常，修复提交非 mesh 路径本应触发。
- 本地 HEAD `d7ba4f12`，含 LIUDI027 卡点信。

## 根因判定：待补（三选一，须认证查）
permissions enabled=true 与 dispatch 422 disabled 矛盾，指向仓级开关之外的禁用层：
1. **额度/账单禁用（最疑）**：Actions 分钟额度耗尽或 spending limit 触顶，GitHub 在账单层禁用 dispatch，permissions 仍显示 enabled。
2. **账号级限制**：账号被 flag/风控，Actions 整体停用。
3. **仓级手动禁用与 permissions 读数不一致**：设置页 Actions 被关但 API 缓存/口径差。

## 下一步（只读查法，不动设置）
1. 认证通道查 `GET /repos/{owner}/{repo}/actions/permissions` + workflows 列表 state（active/disabled_*）——state 字段能区分手动禁用（disabled_manually）与额度禁用。
2. 查账号 Billing → Actions minutes 用量与 spending limit。
3. 若额度禁用：等月重置或调 spending limit（钱，保留域呈掌舵人）；若手动禁用：设置页重开后重跑 ci.yml 验绿运行号。
4. 六弟不自销账口径不变：绿运行号拿到才销 CI 账。

判定：**待补**——公开通道限流查不到，禁用事实有 422 实证（转述层），根因层级须认证查 state 字段定案。
