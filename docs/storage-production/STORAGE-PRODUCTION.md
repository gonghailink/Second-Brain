# 存储生产接通（真缺口线）

真数：存储 6 店生产接通 **0/6 → 3/6**（只读真证据进骨架，数据面半枝）。已部署 0、生产 UI 0/20、可开卖 0 不变。

## 已接通 3 店（今日真回读）
- **D1 索引生命线**：`d1_usage_check.py 2026-12-22` 实查写 5,664/100,000、读 884,504/5,000,000 OK（UTC 日口径，数随时间涨，live-result 为准）；骨架 d1_status warn/stop 均 False（骨架内 put 后 5,665，多 1 为骨架计数非生产写）。
- **R2 小热体**：接 backup 远端清单证据 5 包、sha 三方对平 5/5、keep 最新 2、待批删 3 只列不删（删除保留域）。
- **GitHub 代码货架**：仓 HEAD 实查、docs/production-connect 跟踪文件 81 件（80+MANIFEST）。

## 未接通 3 店（不冒充）
- **KV 鉴权索引**：只有设计，无今日 KV 回读证据。
- **TiDB 可重建副本**：实例 Active 自报、未接 gw、无回读；骨架 copy 探针 truth=False，非真相非命线。
- **Telegram 加密冷分片**：无冷分片证据；仅加密闸探针（未加密拒 MUST_ENCRYPT）。

## 闸实测
逐事件写 D1 拒 PER_EVENT_D1_FORBIDDEN；管理员读他人原始拒 OWNER_ISOLATION；删除拒 RESERVED_HELMSMAN_ONLY；未知 kind 拒 NO_TRUTH_STORE。测试 PASS 10/10，可复跑 `python3 test_adapter.py`（含 D1 实查，凭证进程内不输出）。

诚实边界：接通=真证据进骨架跑通路由/隔离/保留域闸，不是部署、不是 KV/TiDB/Telegram 已接、不是整枝；未入仓对版、未入 Skill 定版、未入脑（embedding 阻）。下一步真缺口：KV 回读、TiDB gw 只读回读（主席亲注钥匙）、Telegram 冷分片首件。
