# 八维判定 · OpenAQ（意义引擎第五十一源，2026-12-25）

判定：**过**（源可达/结构真）/ **待补**（gw/阿拉丁送达、API v3 密钥取实时检索面、逐 provider licence 核验）。

- 三角：官方门实查（API v3 无密钥 HTTP 401 明记须 X-API-Key，密钥注册保留不擅办 × 官方 Open Data on AWS 归档门无凭证 HTTP 200）× 活源响应（S3 listing 20 个 2026-12 日文件，取最新 location-2178-20261220.csv.gz，174 行、8 参数）× 前五十源基线（官方门/目录卡/读回同制）。
- 真条目：Del Norte-2178（35.1353, -106.584702）2026-12-21T00:00:00-07:00 最新行五参数：pm25 15.0 µg/m³ / pm10 34.0 µg/m³ / no2 0.0344 ppm / o3 0.001 ppm / co 0.7 ppm。参数互异、与 raw csv.gz 逐条对版。
- 缺信号明记：单站点单日样本非全球代表样本，location 2178 为官方文档示例站；归档文件日终后约 72 小时才写出，非实时面，实时/检索面在 API v3 密钥门后；文件含 8 参数只取优先五参数（so2/nox/no 未入条目）；provider 与逐条 licence 不在归档 CSV 内，须经 API/Explorer 按 location 核验，OpenAQ 署名与 provider 条款 conditional；数值单位随参数不同（µg/m³ 与 ppm）不可直接横比，须带 units 与时区偏移保留。
- 定位：补全球数据地面空气质量实测面，与 WHO（健康统计面）、EPA Envirofacts（美国设施排放面）、USGS/NASA（地球观测面）互补；站点级物理量可作假数据照真的一路硬信号。
- 边界：未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账。
