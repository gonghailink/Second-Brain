# 生产接通四（2026-12-22 15:45 CST 实跑）

**真数明数：已实证生产接通 3/20（health 接 D1、collection 接注册表、本件 data-sale 接许可池真分片）。本线按派单名「生产四」施工；并行第三件（backup 候选）目录未见落地，落地后计 4/20，现不冒充。已部署 0、生产 UI 0/20、可开卖 0 不变。**

## 接法
- data-sale 骨架 `data-sale-skeleton/data_sale_skeleton.py` 不动骨，catalogue/sellable_gate 原样调用；
- 适配器只读许可池 `licence-pool-17.json` 17 分片，逐件打开真文件复算 bytes+sha256 与池登记对版；
- 不上传 R2（保留域待掌舵人批）、不定价、不开卖：sellable_gate 实测 blocked=[NOT_UPLOADED, PRICING_NULL]，sellable=0。

## 实跑结果（live-result.json）
- 17/17 分片真文件存在，bytes 17/17、sha256 17/17 对平，missing/mismatch 均空；
- 总量声明与逐件求和对平：6,435,138B / 313,792 行；catalogue 出 17 件；
- test_adapter.py PASS 6/6，可复跑 `python3 data_sale_production_adapter.py`。

## 口径与边界
- 接通 = 真生产分片进骨架目录+闸判定跑通（数据面）；不是部署、不是 UI 上线、不是开卖、不是整枝；
- 未入仓对版（待主席串行窗）、未入 Skill 定版、未入脑（embedding 阻）。
