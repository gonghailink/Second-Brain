# 生产接通十三（2026-12-22 实跑）

**真数明数：本线按派单名「生产十三」施工，guanshi 观势骨架接注册表 89 源供给面，只读。已实证落地生产接通目录此前 10 件（health/collection/backup/data-sale/audit/collab/brain-article/chart/junshi/notification），本件落地计 11/20；并行第十、十一件目录未见落地，全部落地后计 13/20，现不冒充。已部署 0、生产 UI 0/20、可开卖 0 不变。**

撞柱处理：本线首选 junshi 军师，实跑中发现并行第九件已落地 junshi，当场换柱观势并删本线军师稿，不重复计数。

## 接法
- 观势骨架不动骨；适配器只读注册表正本（450,500B，sha `8db0c448…3158`，counts 89/30/7 与实数对平）；
- 每源一信号：source=id、independence=institution（同机构不算独立路）、stance=neutral（注册表不给立场，不编 support/oppose）、freshness=probe_checked/last_checked_at 真日期、signal=guanshi_route（5 件无 route 以 domain 兜底，明标）；
- 不直连数据源、不另开钥匙、不写注册表。

## 实跑结果
- 信号喂入 **89**，独立机构 **73** 路，观势路线 14 类合计 89（金融市场 15 / 宏观债务 11 / 农业粮食 9 / 航运航空 8 / 原文检索·双路核验 8 / 能源·人口就业·气候气象·制裁法规各 6 / 贸易海关·工业科技各 4 / 健康 3 / 地矿 2 / 教育科研 1）；
- 新鲜度 89/89 为 2026-12-22（今日探活日期，探活≠复采，不证货架已更新）；
- 主问（供给面三角对账）判定 **待补/yellow**：独立路 73、缺信号 0、stale 0，唯一 reason=待席位判定（55B 只筛选不代判），helmsman_final=pending——不拿供给面冒充结论；
- 缺信号探针：期望不存在信号 → 待补并明标缺失（缺信号当证据）；单源探针：独立路 1 → 待补（三角未成），席位给「过」亦不放行；
- 拒绝实证 3：public 面拒「观势团队内部不公开」、55B 筛选带终判拒、无标签来源拒；audit 3 条；
- test_adapter.py **9/9 PASS**，可复跑 `python3 guanshi_production_adapter.py`。

## 诚实边界
接通=真注册表供给面进观势骨架跑通三角/缺信号/权限闸（数据面半枝），不是部署、不是 UI 上线、不是观势已出研判结论、不是整枝；stance 全 neutral 是注册表无立场字段的如实标，不是判定；未入仓对版（待主席串行窗）、未入 Skill 定版、未入脑（embedding 阻）。
