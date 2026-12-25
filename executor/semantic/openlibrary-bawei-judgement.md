# 八维判定 · Open Library（意义引擎第四十五源，2026-12-25）

判定：**过**（源可达/结构真）/ **待补**（gw/阿拉丁送达、逐条权利与全量目录面）。

- 三角：官方门实查（Open Library Search API 无密钥 HTTP 200，真条目 5 条）× 活源响应（raw-response.json 4,578B，numFound=23211）× 前四十四源基线（官方门/目录卡/读回同制）。
- 真条目（query=`artificial intelligence`，limit=5）：
- /works/OL2896994W · Artificial Intelligence · Stuart J. Russell, Peter Norvig · first_publish_year=1994 · edition_count=39
- /works/OL2024373W · Artificial intelligence · Patrick Henry Winston · first_publish_year=1977 · edition_count=7
- /works/OL4453349W · Artificial intelligence · Elaine A. Rich · first_publish_year=1983 · edition_count=3
- /works/OL19717530W · Life 3.0 · Max Tegmark · first_publish_year=2017 · edition_count=8
- /works/OL5878924W · Artificial Intelligence and Intelligent Systems · N. P. Padhy · first_publish_year=2005 · edition_count=1
- 缺信号明记：搜索结果是相关性排序样本，不是全量目录或代表样本；author_name/language/isbn/subject 为多值字段，条目档只保留 ISBN 前 5、subject 前 8 并明标 sample；first_publish_year/edition_count 是 Open Library 聚合元数据，不等同单一版本出版事实；响应无逐条 licence，复用前须按 Open Library/Internet Archive 条款与逐条权利核验。
- 定位：补全球数据图书书目面，与 Crossref/OpenAlex/PubMed（学术面）、Internet Archive（馆藏面）互补，可作书目实体消歧与版本谱系一路。
- 边界：未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账。
