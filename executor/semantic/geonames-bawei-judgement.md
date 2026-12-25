# 八维判定 · GeoNames（意义引擎第五十源，2026-12-25）

判定：**过**（源可达/结构真）/ **待补**（gw/阿拉丁送达、Web 服务账号取实时检索面）。

- 三角：官方门实查（dump 门 download.geonames.org/export/dump/countryInfo.txt 无账号 HTTP 200 真条目 5 条 × Web 服务门 secure.geonames.org 无 username HTTP 401「Please add a username…」明记，账号注册属保留域不擅办）× 活源响应（raw-response.txt 32,112B，252 国/地区行）× 前四十九源基线（官方门/目录卡/读回同制）。
- 真条目：CN China/Beijing 人口 1,406,585,000 geoname_id 1814991 / US United States/Washington 341,784,857 id 6252001 / DE Germany/Berlin 83,491,249 id 2921044 / JP Japan/Tokyo 123,366,734 id 1861060 / IN India/New Delhi 1,463,865,525 id 1269750。ISO 与 geoname_id 唯一，首都/币种/语言/邻国随条目保留。
- 缺信号明记：countryInfo 为国家级汇总面，非 GeoNames 千万级地名本体（cities/allCountries dump 未抓）；人口/面积为 dump 快照值、无逐行年份与来源，须带抓取时点、不可当官方普查实数；252 行含地区/属地口径非纯主权国家；Web 服务实时检索/时区/海拔面在 username 账号门后，未取。
- 定位：补全球数据地名/国家基础地理面，geoname_id 可作多源地点对齐硬键，与 OpenStreetMap（地图要素面）、World Bank/Eurostat（统计面）、GLEIF/ROR（机构面）互补；licence CC BY 4.0 署名复用。
- 边界：未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账。
