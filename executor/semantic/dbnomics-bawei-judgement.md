# 八维判定 · DBnomics API v22（第三十一源，2026-12-25）
判定: 过 (源可达/结构真) / 待补 (gw/阿拉丁送达、逐 provider licence 复核)
- 三角: 官方 API 形态 (api.db.nomics.world/v22, WEO:latest 302 钉 vintage WEO:2025-04) x 活源响应 (HTTP 200, raw 16,347B, 5 series docs num_found=5, 每条 51 obs 1980-2030) x 前三十源基线 (官方门/无密钥/目录卡/读回同形)。
- 真条目 5: IMF WEO NGDP_RPCH 实质 GDP 增速 2024 (% change) — IND 6.46 / CHN 5.003 / USA 2.796 / JPN 0.084 / DEU -0.232; 附 2025 WEO 估计值同档。
- 本源定位: 聚合门而非单源门 — 一扇 DBnomics API 前置数百 provider (IMF/Eurostat/ECB/BIS/WB 等), 是意义引擎扩源的倍增器; 与第十八源 IMF DataMapper 直门互补 (直门新、聚合门广)。
- 缺信号明记: WEO:latest 实际钉 2025-04 vintage (indexed_at 2025-05-15), 聚合门有 vintage 滞后, 数值与 IMF 直门最新 WEO 可能不一致, 用时须钉 vintage; 2025 为 WEO 估计、2026-2030 为预测, 响应无逐 obs 状态字段区分实绩/估计/预测; 无逐条 licence, 底层数据归 provider 条款 (IMF terms_of_use 随响应带回); 多序列掩码语法为维度内 + 连接 (USA+CHN...NGDP_RPCH), 全串 + 连接回 404 已实测。
- 边界: 未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻, 链未闭环不销账。
