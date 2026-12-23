# 生产接通十一（2026-12-22 实跑）

**真数明数：本线按派单名「生产十一」施工，semantic 语义栏目骨架接注册表 89 源真语料检索，只读。已实证落地生产接通目录此前 12 件（health/collection/backup/data-sale/audit/collab/brain-article/chart/junshi/notification/guanshi/admin-superset），本件落地计 13/20；并行第十件目录未见落地，全部落地后计 14/20，现不冒充。已部署 0、生产 UI 0/20、可开卖 0 不变。**

## 接法
- semantic 骨架 `semantic-column-skeleton/semantic_skeleton.py` 不动骨，search 原样调用；
- 适配器只读注册表正本 `batch485/registry-v5-switch/source-registry-v5.json`（450,500B，sha256 `8db0c448…3158`），89 源逐件映射为语义文档（标题=机构+数据集，正文=领域/用途/覆盖/入口/许可，带新鲜度频率）；
- 合法门分类明标不硬凑：api/rss/archive 显式命中，含官方域名入口记 open_data，无具体入口（现有通道/各官方站原文）门=None 由骨架拒绝留痕；
- embedding DEGRADED 期间骨架 degraded_flag 如实带出、model_hops=0，关键词回退不冒充向量检索、不串模型链。

## 实跑结果（live-result.json）
- 注册表声明 counts 89/30/7 与实数 sources89/edges30/alchemy7 对平；文档 89 件；
- 门分布 official_api 32 / open_data 49 / rss 2 / archive 1 / 无门拒绝 5（adsb/scfi/eastmoney/coingecko/semantic-legal）；
- 真查询四件：债务 11 件（首位世界银行 IDS）、能源 7 件、粮食 9 件、世界银行 2 件，均带 degraded_flag；
- 负测：public 面拒 `PERMISSION_DENIED`（公共开关未开）、空查询拒 `EMPTY_QUERY`；
- test_adapter.py PASS 11/11，可复跑 `python3 semantic_production_adapter.py`。

## 口径与边界
- 接通 = 真生产注册表语料进骨架跑通检索/合法门拒绝/权限拒绝/降级明标（数据面）；不是部署、不是 UI 上线、不是向量检索恢复、不是整枝；
- 语料为注册表目录面（源登记文本），非各源原文全文，原文面待建不冒充；
- 未入仓对版（待主席串行窗）、未入 Skill 定版、未入脑（embedding 阻）。
