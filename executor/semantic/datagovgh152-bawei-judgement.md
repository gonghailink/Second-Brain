# 八维判定 · 第一百五十二源 data.gov.gh（2026-12-25，复探第76源）

判定：**过真抓 / 待补交付**（真条目已取，gw/阿拉丁送达待补；源登记≠检索能力；复探不双计）。

- 三角：官方门实查（package_list HTTP 200 JSON 13,171B total=272，raw sha 与第76源逐字节同 × package_show×5 HTTP 200 真条目 × package_search/status_show 回 HTML 非 JSON 明记，data.json 200/568,726B）× 对照（example.com 200/577B、statsghana.gov.gh 200/230,597B，www/opendata 子域断连明记）× 第76源基线（total 272、首5条 name/id/resources 全同，平台稳定无新增信号）。
- 真条目 5：agriculture-inputsoutputs / agriculture-financial-records-data / census-data-household-population / agriculture-mechanization-data / agriculture-prices-data，resources 5/3/13/4/4，license_title 全 ODbL 1.0 URL。
- 缺信号明记：样本 metadata_modified 全 2016 年，目录陈旧；licence 样本不外推全量，逐数据集 conditional；total 272 含历史包口径，不冒充现行数据集数；全量只取首5条。
- 本源补加纳政府数据集总索引面（西非/英语面，en 已在全语言网关）。
- 诚实边界：未送 gw 总线/阿拉丁、未部署、未推仓、price=null、sellable=0、真数未翻，链未闭环不销账。
