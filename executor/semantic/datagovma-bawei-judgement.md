# 八维判定 · 第八十八源 data.gov.ma（摩洛哥）

判定：**过（官方门真条目）/ 待补（gw·阿拉丁送达）**

## 三角
1. 一手真抓：官方门 `https://data.gov.ma/data/api/3/action/package_search?rows=5` HTTP200，count=760，真条目 5（AMMC OPCVM 周统计 resources 49、Tensift 水坝日况、MATNUHPV 三地区开工单位），license_id 全 odc-odbl、isopen=true，metadata_modified 至 2026-12-22，平台活。status_show 对版：site_title「Portail Open Data - Données ouvertes du Maroc」、ckan_version 2.9.11。
2. 门形实查：根路径 /api 404（Drupal 门面），CKAN 在 /data 前缀下；opendata.gov.ma 断连不冒充。摸清门形本身即接线知识。
3. 基线：前八十七源非洲面多断连（za/eg/ng/ke/tz/bw/zm/ao/mz/et/ug/tn），真抓过 gh/rw/mu/na；本源补摩洛哥总索引面（北非法语-阿拉伯语面），且为北非首个真条目过。

## 缺信号明记
- licence 逐数据集 conditional，样本 odc-odbl 不外推全量 760。
- 只取首 5 条，全量组织面未测。
- 未送 gw 总线/阿拉丁，链未闭环不销账；源登记≠检索能力，不冒充检索已强。

## 诚实边界
未部署、未推仓、price=null、sellable=0、真数未翻。主席亲推建议 `executor/semantic/datagovma-*` 三件：catalogue-card/bawei-judgement/datagovma-entries。
