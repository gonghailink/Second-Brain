# 生产接通五（2026-12-22 实跑）

**真数明数：生产接通 4/20 → 5/20（audit 骨架接 mesh 真账本信件，只读）。五件 = health 接 D1 / collection 接注册表 / backup 接 R2 清单 / data-sale 接许可池 / audit 接账本。已部署 0、生产 UI 0/20、可开卖 0 不变。**

## 接法
- audit 骨架 `audit-skeleton/audit.py` 不动骨，record/verify_chain/query 原样调用；
- 适配器只读 second-brain 仓 `mesh/events/2026/12/22/*.json` 当日真信件，逐封以文件 sha256 为 evidence_ref 入哈希链；
- 不写账本、不删改（append-only，delete 保留域实测拒绝）。

## 实跑结果（live-result.json）
- 信件 217 封全解析（commander 124 / liudi 93），parse_errors 空；
- 哈希链 verify ok，entries 217，head `0c8951ed…d711b`；
- 负测：public query 拒 `PERMISSION_DENIED`、delete 拒 `APPEND_ONLY_DELETE_RESERVED`；
- test_adapter.py 6/6 PASS，可复跑 `python3 audit_production_adapter.py`。

## 口径与边界
- 接通 = 真生产账本数据进骨架跑通记录/验链/权限拒绝（数据面第五件）；不是部署、不是 UI 上线、不是整枝；
- 信件数随账本增长，head 随之变，复跑数以 live-result 为准；
- 未入仓对版（待主席串行窗）、未入 Skill 定版、未入脑（embedding 阻）。
