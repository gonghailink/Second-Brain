# 八维判定 Open Food Facts API v2 (2026-12-25)
判定: 过 (源可达/结构真) / 待补 (gw/阿拉丁送达)
- 三角: 官方门实查 (world.openfoodfacts.org/api/v2/search, 无密钥, 描述性 UA 守 OFF API 政策) x 活源响应 (HTTP 200, 类目 breakfast-cereals count=29,918, 按 unique_scans_n 取前 5) x 前二十六源基线 (官方门/无密钥/目录卡/读回同形)。
- 真条目 5: Quaker Cruesli 450g Nutri-Score b/NOVA 4; Bjorg Croustillant Chocolat 500g c/4; Bjorg Flocons d'avoine 500g a/1; Bjorg muesli raisin,datte,figue 375g a/3; Nestlé Chocapic 375g b/4。条码/品牌/规格/售卖国/last_modified 齐全。
- 基线对照: 本源补全球数据食品产品面 (条码级产品/营养分级/加工分级), 与 WHO 健康、UNICEF 儿童生存、FAO 类农业面互补; 燕麦片 a/1 与巧克力脆 c/4 的分级差与常识一致, 非矛盾。
- 缺信号明记: 众包数据, 逐条完整度/准确度不一 (本切片 5 条字段齐, 不代表全库); 无逐条 licence 字段 (库级 ODbL 署名+相同方式共享, 图片 CC BY-SA 本切片未抓); search 端点有速率限 (官方政策约 10 次/分), 规模采集须走官方数据导出/增量而非狂刷 search; product_name 为原产地语言 (法语为主) 未归一。
- 边界: 未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻, 链未闭环不销账。
