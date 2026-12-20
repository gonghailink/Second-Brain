# 审计落账本样机 (batch27 第2线, 2026-12-20)

统一审计落账器官: 开关族/矩阵社交/客服/算力/封号申诉等各器官审计事件
统一落一本 append-only 哈希链账本, 收口多批样机共同的「审计落账本待补」。

- 只追加不改删: seq 单调递增 + prev_hash 串链 + sha256 规范 JSON;
  verify 检断号/断链/篡改, 重开自动校验, 坏账拒绝打开。
- event_id 幂等: 同 id 同内容回既有不重复落, 同 id 异内容冲突拒绝。
- 隐私: summary 只存 summary_hash 原文不落账; secret-like 键/值拒绝入账,
  钥匙只存指纹引用 (key_fingerprint 放行)。
- human_final 闸: 终裁动作必须 actor_type=human, AI/系统冒充拒绝落账
  (钱/退款/封号终裁不降格)。
- checkpoint (seq+hash) 外存对账: 账本截尾/改写 verify_checkpoint 报警。
- query 按 actor/action/target/outcome/时间窗过滤; JSONL 落盘 fsync,
  重开恢复索引。生产换 D1/账本仓只换 Store, 接口不变。
- 测试 20/20 过 (`python3 test_audit_ledger.py`)。

判定: 样机过。待补: 各器官审计事件接线改走本账本、真鉴权 actor 来源、
D1 化前读写预算 (审计写量计入 D1 写闸)、checkpoint 外存节律与夜巡对账、
保留期/归档策略 (删除属保留域)。未部署未接生产总线。
