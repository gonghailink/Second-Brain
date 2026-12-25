# 八维判定 · 意义引擎第六十三源 datos.gob.es

- 源：datos.gob.es 西班牙国家开放数据目录（Linked Data API `/apidata`，DCAT，非 CKAN）
- 官方门：`https://datos.gob.es/apidata/catalog/dataset?_pageSize=5&_page=0`（无密钥、描述性 UA、Accept: application/json；官方 API 文档确认此门与 `_pageSize`/`_sort` 参数）
- 真抓：HTTP **900**，全站维护页（71,464B HTML，标题「Sitio en mantenimiento」），真条目 **0**，如实登记不冒充过
- 探针：dataset 分页 / dataset.json 排序 / publisher / theme 四探针全 HTTP 900、同一维护页（sha256 一致）；维护公告原文「Estamos realizando tareas de mejora y mantenimiento… Volveremos a estar disponibles en breve.」未给恢复日期

## 判定：待补

- **待补**：全站维护真条目 0；gw/阿拉丁送达亦待补。站点恢复后单发补抓真条目（fetch_true.py 可复跑，非 200 时自动登记零条目退出）。
- 三角：官方门四探针全 900 × 官网维护公告原文 × 前六十二源基线（与 data.gov.au 全站 503 下线、OpenAlex/Semantic Scholar/GDELT 首抓 429 同制登记）。
- 缺信号明记：无真条目/total/发布者数；900 只证明抓取时点全站维护、不证明源长期不可达；维护为官方改进作业非限流/鉴权墙，不绕路不换门冒充；licence 逐数据集 conditional 待恢复后核验。
- 本源补西班牙各级政府数据集总索引面（Linked Data API 与 CKAN 目录面互补），dataset identifier/_about 作对齐硬键、publisher 作机构过滤键，与 data.europa.eu 西班牙 catalogue 镜像面互补、恢复后由此直插源头。

## 诚实边界

未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账，主席亲推（建议 `executor/semantic/datosgobes-*` 三件：catalogue-card/bawei-judgement/datosgobes-entries）。
