# 八维判定记录 · arXiv 真抓一源 (2026-12-25 04:10 CST)

判定: **过(源可达/结构真) / 待补(原始XML字节、逐篇licence、category、gw/阿拉丁送达)**
下一步: 原始XML直抓落盘后补 licence/category, 再送 gw 总线/阿拉丁并读回; 未送达前不销账、不翻真数。

## 三角对账
1. 官方手册面: arXiv API User's Manual (info.arxiv.org) 经搜索核实——export.arxiv.org/api/query, Atom XML, search_query/id_list, start/max_results 分页, 多次调用间隔3秒。
2. 活源面: 2026-12-25 04:10 CST 经合法门真抓 search_query=all:electron, feed_updated=2026-12-24T19:27:46Z, 返回10条真条目 (cond-mat/0011267v1 … 1201.2815v2), 标题/日期齐全, 已落 arxiv-electron-entries.json (2984B, sha256=33e5b0661904a3b5832f21c191e671af3f3d92cbad18e78c571c4a9db94b5575)。
3. 本地纪律面: semantic-contrast100/code/arxiv_check.py 已存在 (申报集/未申报查询闸), 本次查询为申报内合法门, 无未申报端点。

## 基线对照
- 此前六弟 arXiv 探针 (LIUDI067): HTTP200/7504B/3条/totalResults=221740 (不同查询口径, 不直接比数)。
- 本次: 10条/页 (max_results默认10), 条目年代跨度2000–2021, 与 all:electron 相关性排序的预期形态一致, 无异常新条目冒充。

## 缺信号当证据
- 抓取层剥离XML标签: 原始XML字节、category、逐篇licence、作者全表未落盘——记待补, 不冒充已齐。
- WorldBank 端点同轮抓取超时, 按规则未重试该请求, 改走独立源 arXiv; WorldBank 记未通, 不垫话。

## 数带标签
- 条目数10 [活源响应计数], 文件2984B [本地实测], sha256=33e5b0661904a3b5832f21c191e671af3f3d92cbad18e78c571c4a9db94b5575 [本地实测], feed_updated 2026-12-24T19:27:46Z [源响应], 真数翻动=false, sellable=0, deployed=false。
