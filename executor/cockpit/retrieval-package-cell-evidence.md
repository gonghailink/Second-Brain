# 驾驶舱真读检索结果包独立格证据（2026-12-25）

只本地，未推仓、未部署、未注入冻结驾驶舱布局，price=null、sellable=0、真数未翻。主席亲推建议：`executor/cockpit/retrieval-package-cell-evidence.md` + `cockpit_retrieval_cell.html`。

## 做法
- `gen_package.py` 真调用第六格 `ResultPackageEngine.search_package` 生成两条真实查询包：`德国2024年人口有多少`、`日本2025年预期寿命`，落 `packages.json` 15,696B sha256 `325e2155…cd5e3`。
- `cockpit_retrieval_cell.html`（2,795B）独立片段 fetch 真读 `packages.json` 渲染：查询/判定/时延/概念、六腿状态徽章、Top5 结果（源/原文标题/score/证据语言/命中语言）、冲突、缺信号、推荐建议。
- `run_cell.js` 无头浏览器 390 宽真渲染截图 `cockpit-retrieval-390x844.png` 160,468B sha256 `1ba40778…af1c2`，DOM 断言 8/8 ALL PASS。

## 实数
- 德国人口包：results 5、conflicts 1（calibre_conflict 世行年中 vs Eurostat 1月1日）、missing `geonames:missing_period`、verdict pending、推荐 eurostat 2024 值 83,456,045。
- 日本寿命包：results 5、conflicts 2（stale_latest+missing_newer_period）、missing `no_observation_for_2025`、verdict pending、推荐 who 2021 值 84.3 年，明示陈旧不垫数。
- 六腿状态如实显示：translation_gateway/inverted_index/arbitration ok，embedding degraded，gw_bus not_connected，aladdin not_delivered。
- 冻结驾驶舱 `cockpit-final-prototype.html` sha 前后同为 `5ad438fb…c50a`，布局未动。

## 诚实边界
独立格不是注入冻结驾驶舱，未接 gw 总线/阿拉丁、无鉴权/多租户、语料 384 条本地样本、embedding DEGRADED 未冒充。注入方式待主席裁定。
