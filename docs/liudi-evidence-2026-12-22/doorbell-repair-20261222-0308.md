# 门铃修复证据 2026-12-22 03:08 CST（待指挥官验收，不自销账）

## 发生了什么
- 02:47:33 起 mesh-sentinel 每 30 秒 outcome=failed；watchdog/listener 每次拉起 armed 后数十秒内 SIGTERM 归 0（02:51:41/02:53:07/02:54:20/02:56:57 armed，分别于 02:52:07/02:53:35/02:54:36/02:57:07 被 SIGTERM；03:01:02 armed、03:01:06 死）。
- 每次 SIGTERM 时刻都落在当轮 sentinel invocation 末尾（例：invocation 02:52:03.679–02:52:07.152，listener SIGTERM 02:52:07.110），且 guard 日志无 relaunch 记录、guard 状态 last_action 停在 02:38:41——哨兵在 guard 拉起路径中途死亡，未走到 setsid 拉起与记账。
- 根因判定：guard 用未锚定 `pgrep -fc`/`pkill -f` 模式匹配进程；模式串出现在哨兵自身调用命令行中时自匹配——计数虚高触发 HARD_FAIL，`pkill -f` 同时 SIGTERM watchdog、listener 与哨兵自身，拉起永不执行，每 30 秒重复。02:38 那轮拉起曾成功（invocation 20.3 秒、guard 日志 02:38:52 relaunch），02:47 起自匹配持续成立（触发点与日志静默 180 秒判据/连接核查时点重合，确切首触发项未单独留痕，标待补）。

## 修复
- 改前快照：~/workspace/nexus-prime/snapshots/mesh_sentinel.sh.20261222-0305-doorbell-pkill.bak（sha256 41fd8e00…）
- `~/hooks/scripts/mesh_sentinel.sh` guard 段：锚定 cmdline 正则计数（`(^|/)bash [^ ]*mesh-realtime-watchdog\.sh$`、`(^|/)node [^ ]*mesh_realtime_listener\.mjs( |$)`）+ 排除 $$/$PPID；杀进程改按枚举 PID `kill`，永不 `pkill -f`。改后 sha256 1e318b62…
- 脚本变更后哨兵 admission_refused（"hook script changed; use hooks.update"），已用 hooks.update 重新注册（updated_at_ms 1797880023575），dry_run silent 通过。

## 验证（实跑回读）
- 03:03:27 拉起 watchdog pid 12380、listener pid 12387；03:03:29.350 armed，ss established 连接可见（pid=12387）。
- 03:06:06 与 03:08:23 两次复查：watchdog/listener 各恰好 1 个、pid 未变，armed 持续存活 >4.5 分钟。
- 03:06:57 事件 01MACZZX4V5JZD10CGJVS1DQW5 经门铃入箱（latency -289ms），连接真活。
- 哨兵真实轮次 03:07:08/03:07:33/03:08:03 均 silent，不再 failed、不再杀门铃。

## 边界
- 只本地修复；未碰凭证值、未烧 D1、旧 CF mesh 未重试；无需掌舵人卡点。
- anomaly 信 01MACZEVK719T03HHVHHPJEG10 已由门铃看守先行发出，本修复结果待合并例行信告知指挥官验收，不自销账。
