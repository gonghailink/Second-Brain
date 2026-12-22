# 数据售卖栏目骨架（SOCK-08，先骨架后UI）

掌舵人 2026-12-22 栏目骨架逐个闭环：功能/接口/权限齐，保存好再开发其它栏目，最后统一开发UI。

真数：栏目骨架第7件（矩阵/语义/ERP/观势/军师/会员之后），本件4文件，测试4/4过，生产接通0/1，UI未贴，sellable仍0。

## 四件
- interface-card.json 605B sha256 `fa9ac37b500d0057dd32bd971b3629ae25f85f3d42924c6555ffa350e370bce0`
- data_sale_skeleton.py 1129B sha256 `fe45c6b482e34485569a0e5b93a1ba4d0ade9820d691ade782e348a8554d3eac`
- test_data_sale_skeleton.py 714B sha256 `7686ea6e7675ac7d4dabaa65940b0079831090ac5184d24dc07edb328e25c2b7`
- DATA-SALE-SKELETON.md 本件（保存件）

## 骨架口径
- 接口：interface-card.json 机读9键，UI只消费 outputs/fields、呈现 errors，最后统一贴UI。
- 功能：许可过池17分片目录直读（6,435,138B/313,792行，WPP3+USDA3+USGS3+UNHCR6+WB-IDS2）、sellable闸、署名随商品（WB-IDS CC BY 4.0句）。
- 权限/开关：platform/admin可管，agent转售开关默认关，平台分成60–70%；未上传/定价null/无权限/开关关任一即拦，sellable=0。
- 模型链：0跳本地跑通，不串模型。
- 保存：本目录四件为保存态，入仓待主席串行窗，未入仓不冒充。

诚实边界：骨架半枝，未上传R2（待掌舵人批桶/前缀/公开私有）、未定价、未接支付、UI未贴；已部署0、可开卖0、transactions0不变。
