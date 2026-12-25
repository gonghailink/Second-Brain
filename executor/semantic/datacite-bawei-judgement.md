# 八维判定 · DataCite（意义引擎第四十一源，2026-12-25）

判定：**过**（源可达/结构真）/ **待补**（gw/阿拉丁送达）。

- 三角：官方门实查（DataCite REST API `api.datacite.org/dois` 无密钥 HTTP 200，query=climate、resource-type-id=dataset、registered=2024、page[size]=5）× 活源响应（raw-response.json 26,183B，meta.total=18,984，真条目 5 条）× 前四十源基线（官方门/目录卡/读回同制）。
- 真条目：5 条均为 Dataset、registered 均在 2024、DOI 唯一：10.57760/sciencedb.16812（土壤微生物与气候，CC BY 4.0）/ .09599（中国极端气候指数，CC BY-NC-SA 4.0）/ .16001（中国 1km 排水密度，CC BY-NC-ND 4.0）/ .16562（高海拔蜥蜴气候适应，CC0）/ .11436（哀牢山幼苗性状，CC BY-NC-ND 4.0）。逐条 rights 随条目保留。
- 缺信号明记：默认相关性排序样本 5 条全为 Science Data Bank，非跨出版方代表样本；publicationYear 有 2 条为 2025（registered=2024 与出版年口径不同，须分开保留）；首试 sort=created 回 HTTP 500，去排序后同过滤成功，排序面稳定性待补；元数据真不等于数据集本体已下载核验，本体在各 DOI 落地页之后。
- 定位：补全球数据研究数据集 DOI 元数据面，与 Crossref（文献 DOI）、OpenAlex（学术图谱）、arXiv（预印本）互补；是意义引擎“数据集在哪、什么许可”的目录层。
- 边界：未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账。
