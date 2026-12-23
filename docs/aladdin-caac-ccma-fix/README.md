# caac/ccma 11月期解析修复（2026-12-24，未部署未点火，price=null）

引擎仓 aladdin-engine commit `efcee52`（本地仓无远端，patch 镜像入本仓同 caam 先例）。

## 定因（离线实抓复现，非猜测）
- **caac**：caac.gov.cn 改版，旧 was5 搜索接口回 404 `channelid not supported`、`/XXGK/XXGK/TJSJ/` 404，例行发现 0 期连续 skipped（11月期起，快照停 12-18）。PDF 解析器本身完好。
- **ccma**：官方快报一/指数快报 11月期解析完好（核心6值齐）；三源锁对百分比严格相等，镜像转载同比 1 位舍入（2.9 vs 官方 2.86）即判分歧整期熔断，连续 skipped 嫌疑环。cncma http 在部分出口被拦亦无回退。

## 修复
- caac：发现改走交通运输部官方镜像栏目（同一快报 PDF 直链、单页全量期次），`parseCAACList` 纯函数；PDF 解析/标题期守卫/算术守卫不变。
- ccma：三源锁抽 `ccmaLock` 纯函数，百分比/pp 键容差 0.051（1 位舍入最大差），台数键严格相等，真分歧照熔断；cncma fetch 失败自动 https 回退。

## 验证（离线假 env，不写生产）
- `node --test tests/` 22/22（新 7 测 + caam 6 + citation 9）。
- 整链实测 202611：caac 132 点（atks 136.2/-0.1/1582.3/5.3，ts 2026-11-30）、ccma 34 点（挖掘机总 20600 台同比 2.86%），均过守卫/锁。
- 点火生产属保留域，本轮未点火、未部署。
