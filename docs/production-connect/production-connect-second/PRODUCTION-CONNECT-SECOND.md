# 生产接通二（2026-12-22 实跑）

**真数：生产接通 1/20 → 2/20（collection 骨架接注册表真数，只读不点火）。已部署 0、生产 UI 0/20、可开卖 0 不变。**

## 接法
- collection 骨架 `collection-skeleton/collection.py` 不动骨；
- 适配器只读注册表正本 `batch485/registry-v5-switch/source-registry-v5.json`（450,500B，sha256 `8db0c448…3158`，与既有登记对平），89 源逐件 register+check 进骨架，公共 catalogue 出 89 件；
- licence_pass 取注册表 license_gate.commercial_use===true（45 件），仅骨架内标记，**不等于可售池**（可开卖仍 0，许可池 17 分片口径不变）；
- 不点火实证：无指挥官令 collect 当场拒 `no_ignition_without_order`。

## 实跑结果（live-result.json）
- 注册表声明 counts 89/30/7 与实数 sources89/edges30/alchemy7 对平；
- 骨架 registered 89/89、register_fail 0、checked 89/89、catalogue 89、audit 179 条；
- test_adapter.py 5/5 PASS，可复跑 `python3 collection_production_adapter.py`。

## 口径与边界
- 接通 = 真生产注册表数据进骨架跑通登记/核查/目录/拒点火（数据面第二件，首件为 health 接 D1）；不是部署、不是 UI 上线、不是整枝；
- door 由 entry 文本粗分类（rss/sitemap/mcp/official_api），仅适配层映射，不改注册表真相；
- 未入仓对版（待主席串行窗）、未入 Skill 定版、未入脑（embedding 阻）；下一件候选 backup 接 R2 清单只读。
