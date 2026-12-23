# 生产接通十二（2026-12-22 实跑）

**真数明数：本线按派单名「生产十二」施工，notification SOCK-20 接今日真实协同账本信件只读分级入箱。已实证落地生产接通目录此前 8 件（health/collection/backup/data-sale/audit/collab/brain-article/chart），本件落地计 9/20；并行第九、十、十一件目录未见落地，全部落地后计 12/20，现不冒充。已部署 0、生产 UI 0/20、可开卖 0 不变。**

## 接法
- 骨架不动骨；适配器只读 `mesh/events/2026/12/22/*.json` 当日真信件，逐封按明标映射律分级：routine/心跳→静默，标题卡点/阻塞→blocker，保留域/待批→reserved，urgent→deviation，其余→milestone；evidence 以信件文件 sha256 为凭入箱，无 evidence 字段按骨架律拒绝。
- 不写账本、不外发；外部通道（email）只登记待批，保留域不直发。

## 实跑明数
- 信件 218 封全解析，parse_errors 空；分级 milestone 150 / deviation 30 / routine 38（blocker/reserved 本批标题命中 0，明标不凑数）。
- 结果 notified 174 / silent_level_no_notify 38 / evidence_required 6，三数和 = 218 对平。
- 入箱未读 commander 63 / liudi 111，合计 174 与 notified 对平；audit 224 条。
- 负测 6/6 拒绝正确：duplicate_suppressed / external_reserved_pending_approval / critical_cannot_mute / member_self_only / evidence_required / silent_level_no_notify。
- 测试 PASS 2/2（映射律 + 实跑对平），可复跑 `python3 notification_production_adapter.py`。

## 诚实边界
接通 = 真信件进骨架跑通分级/静默/去重/权限/外部待批（数据面半枝），不是部署、不是 UI 上线、不是真实推送、不是整枝；信件数随账本增长。未入仓对版（待主席串行窗）、未入 Skill 定版、未入脑（embedding 阻）。
