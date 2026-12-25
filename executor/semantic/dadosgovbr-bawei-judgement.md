# 八维判定 · 意义引擎第七十源 dados.gov.br

- 判定：**待补**（官方 API 须消费者密钥，真条目 0；gw/阿拉丁送达亦待补）——源登记不冒充检索能力。
- 官方门：`dados.gov.br/dados/api/publico/conjuntos-dados?pagina=1` HTTP **401**（空体）；organizacao/temas/旧 CKAN package_search 同 401。OpenAPI 文档 `dados.gov.br/v3/api-docs` 公开 HTTP 200（63,785B，20 paths 全带 Authorization apiKey，header 名 `chave-api-dados-abertos`，消费者密钥经「Minha Conta」消费者档案领取——注册属保留域，只登记不擅办）；门户首页 200（SPA 壳 9,632B，无目录数据）。
- 三角：官方门实查（数据面四探针全 401 × OpenAPI 文档 200 结构真 × 门户 200）×活源响应×前六十九源基线（与 data.gov.in 资源面 400、data.go.kr OpenAPI 401 同制：目录/文档面开、数据面须钥）。
- 缺信号：无真条目/total/组织数，401 只证明无钥此门未取到数、不证明源不可达；licence 逐数据集 conditional 未核（门户法源 Decreto 8.777/2016 仅见 OpenAPI info）；资源本体、检索面全待密钥到位后单发补抓（fetch_true.py 可复跑，200 时自动填条目）。
- 互补：补巴西联邦政府数据集总索引面（南美首源），与 data.gov/data.europa.eu 等目录面互补；密钥到位后 dataset id 作对齐硬键、organizacao 作机构过滤键。
- 诚实边界：未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账；本格只是源登记与门面实查，不是意义引擎检索能力已加强的证据。
