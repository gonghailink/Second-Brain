# 八维判定 FRED fredgraph.csv UNRATE (2026-12-25)
判定: 过 (源可达/结构真) / 待补 (gw/阿拉丁送达、FRED API 密钥、直连原始 HTTP 字节)
- 三角: 官方门实查 (api.stlouisfed.org 无密钥 HTTP 400 api_key 未设 + fredgraph.csv 官方下载门文本抓取 200) x 活源响应 (UNRATE 全序列 1948-01..2026-11, 最新五条 2026-07=4.1/08=4.1/09=4.2/10=4.1/11=4.0 %) x 前二十九源基线 (官方门/目录卡/读回同形; WTO 密钥门先例)。
- 基线对照: 与 BLS 源 (第十六源, 失业率 4.0% 口径) 同源互证 — UNRATE 即 BLS LNS14000000 经 FRED 转发, 量级一致; 本源补美国宏观时序总入口面 (FRED 85万+序列目录), 非单一指标面。
- 缺信号明记: 直连 fred.stlouisfed.org 从本 VM 超时 (代理 fake-ip), raw 为浏览器文本抽取的最新五行重构 CSV, 非原始 HTTP 字节 (照 arXiv 先例明标); 2025-10 观测官方 CSV 为空缺 (联邦停摆未采集); 无逐条 licence 字段, 版权归 BLS 须署名引用; FRED API 密钥注册属保留域未办, 规模化采集待密钥。
- 边界: 未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻, 链未闭环不销账。
