# 八维判定 · Semantic Scholar（意义引擎第四十八源，2026-12-25）

判定：**待补**（官方门首抓 HTTP 429 限流，真条目 0；gw/阿拉丁送达亦待补）。不冒充过。

- 三角：官方门实查（Graph API paper/search 无密钥、描述性 UA，HTTP 429 Too Many Requests，raw 174B 落盘）× 活源响应（限流体明记 apply for a key for higher rate limits）× 前四十七源基线（OpenAlex 首抓 429 同制：硬停不重试、不绕路，密钥注册属保留域）。
- 缺信号明记：无真条目、无 total、无 citationCount 实数；无密钥共享限流池当前饱和，单次 429 不证明源不可达，只证明此门此速下未取到数；x-api-key 可提限但注册属保留域，只登记不擅办；下次取数须密钥或限流窗重置后单发，不连打。
- 定位：补全球数据学术引用图谱面（paperId/引用数/影响力引用/OA 状态），与 Crossref（DOI 元数据）、OpenAlex（学术图谱）、Europe PMC（生物医学文献）、Unpaywall（OA 合法门）互补；取到后可作引用硬信号一路。
- 边界：未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账。
