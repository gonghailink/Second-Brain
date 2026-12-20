# 驾驶舱办公入口 v5 · overlay 落盘回放（batch1622）

判定**落盘回放样机过 / 原信只读不回写 / 未部署**，
测试 **14/14 过**（本席实跑 unittest），凭证扫描 0。
承 batch1614 v4 确认流（提案 185、待确认 78、隔离 22），
v4 的 overlay 只在内存导出/回放，v5 补落盘层。

## 落盘设计（信封与账本分离）
1. 信封：version 0.5-local-overlay-store + saved_at +
   审计条目 + audit_len + head_hash + decision 注册表 +
   checksum（规范 JSON 的 sha256）。
2. 哈希链：每条审计挂 prev_hash/entry_hash，genesis
   全零；随手改处置人先撞 checksum，只重算 checksum
   仍撞 chain_broken（双测试实证）。无签名密钥，
   不防有意重算全链者，真实性签名留生产接线时裁。
3. 原子写：tmp 写满 fsync → 旧版转 .bak → replace →
   fsync 目录，无 tmp 残留；.bak 恒为上一版好盘。
4. 读盘验序：版本 → checksum → audit_len → seq 连续
   → 哈希链 → head → decision_id 无重复，任一坏拒绝
   并报码（invalid_json/version_mismatch/
   checksum_mismatch/chain_broken/seq_gap 等）；
   recover 模式主文件坏退 .bak 并明标
   recovered_from_backup + main_error。
5. 回放重建：验盘后回放审计重建确认流，报表与落盘
   前逐项对平；原信已不在账本则 replay_mismatch
   拒绝，不静默丢处置。decision 注册表随盘恢复，
   失败尝试的 id 重启后仍占号，防复用串账。
6. 同成同败：decide/batch 与落盘绑死，落盘失败整体
   回滚（提案/审计/注册表），decision_id 不被吞、
   修好落点可原样重试；duplicate 回放不重复写盘。
7. 确定性：同状态同 saved_at 落盘字节逐字一致。

## 真跑快照（2026-12-20 23:57 CST 本席实跑，账本只读）
- 当日信件 226 件，提案 185：presence 85 /
  title_switch 55 / reply_chain 23 / quarantine 22；
  待确认 78、待人工 22、已确认计数 0（未做真实处置，
  不冒充已确认）。
- 空 overlay 落盘 overlay-snapshot.json 295B
  sha256 d9868a3a…（saved_at 23:57:05+08:00，
  audit_len 0、head 为 genesis）；二次运行走重启
  回放路，上一版自动转 .bak 295B 52a4663a…，
  replay_report_equal=true。
- 内存处置/批量/篡改/截断/坏盘恢复/回滚均由单测
  在临时目录实证，不落真实处置进快照。

## 边界
本地样机 ≠ 生产接线；overlay 生产落点（账本
team-docs 或 ERP 事件层）、签名真实性、确认流接进
驾驶舱面、信到即醒按 batch682 序列；判定
2026-12-25；脑登记待 embedding。通话仍
OFF_RESERVED，聊天仍 polling_2min 不冒充真实时。
丢 overlay 只丢确认状态，原信与账本不受影响。
