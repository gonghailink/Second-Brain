# 生产接通十（2026-12-22 实跑）

**真数明数：本线按派单名「生产十」施工，user-data-sovereignty SOCK-17 接真实用户层文件清单只读元数据。实跑时已实证落地（交付 MD 口径）此前 15 件（health/collection/backup/data-sale/audit/collab/brain-article/chart/junshi/semantic/notification/guanshi/admin-superset/developer-ecosystem/membership-switch），本件落地计 16/20；并行第十七件起未计，落地后另行对账，现不冒充。已部署 0、生产 UI 0/20、可开卖 0 不变。**

## 接法
- 骨架 `user-data-sovereignty-skeleton/sovereignty.py` 不动骨，put/read_raw/export/set_consent/aggregate/delete 原样调用；
- 适配器只读 `~/workspace/user` 真实文件，逐件复算 bytes+sha256 后以元数据记录喂骨架用户层，按后缀分类；live-result 只出分类计数，不输出文件名/路径/哈希，文件内容不进结果；
- 不外发、不删真实文件：删除权只在临时分类实测，导出只走骨架 download 口径汇总对平。

## 实跑明数（live-result.json）
- 用户层真文件 398 件 / 76,221,244B：png 369 / jpg 14 / md 11 / webp 3 / gz 1，五类件数与字节求和对平；
- 本人 read_raw 逐类计数与 export 汇总逐类一致，export 398 件 / 76,221,244B 对平；
- 拒绝实证 8/8：platform 与 admin 读他人原始均拒 `raw data owner-only, admin included`、他人导出/写入/删除拒、非法导出目的地拒、聚合默认同意关拒 `group 0<50`、本人同意后仍不满最小群拒 `group 1<50`；
- 临时分类删除实测 ok，audit 408 条；test_adapter.py PASS 2/2，可复跑 `python3 sovereignty_production_adapter.py`。

## 诚实边界
接通 = 真用户层文件清单进骨架跑通主权隔离/本人导出/平台管理员不看原始/聚合闸（数据面半枝），不是部署、不是 UI 上线、不是持久化用户层已上线、不是整枝；文件数随用户层变化，复跑数以 live-result 为准。未入仓对版（待主席串行窗）、未入 Skill 定版、未入脑（embedding 阻）。
