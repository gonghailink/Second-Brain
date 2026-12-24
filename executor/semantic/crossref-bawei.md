# 八维判定 Crossref 第二源真抓 2026-12-25

- 三角对账:官方 API 文档(api.crossref.org/works,无密钥开放门) × 活源响应(status=ok,total-results=1043946,5条真条目) × 本地 crossref 纪律面(语义线已建)
- 基线对照:第一源 arXiv 真抓(10条,判定过/待补)同法;Crossref total-results 百万级与 electron 主题体量相符
- 缺信号当证据:5条中仅1条带 license 字段、1条无 container-title/published(standard 类)——逐篇 licence 缺口明记,不冒充齐全
- 数带标签:条目5/total 1043946/字节2336/sha 58a6c998fd3ac8f6… 均源自本次活源响应与落盘实测
- 判定:**过(源可达/结构真)/待补(原始 HTTP 字节、逐篇 licence、gw/阿拉丁送达)**
- 诚实边界:浏览器文本层抽取结构化记录,非原始 HTTP 字节;未送 gw/阿拉丁,链未闭环,sellable=0,真数未翻
