# 八维判定 · Unpaywall（意义引擎第四十四源，2026-12-25）

判定：**过**（源可达/结构真）/ **待补**（gw/阿拉丁送达）。

- 三角：官方门实查（api.unpaywall.org/v2/{doi}，占位邮箱 HTTP 422 探针明记 × 真实联系邮箱 HTTP 200×5）× 活源响应（raw-response.json 46,196B，5 条 DOI 记录）× 前四十三源基线（官方门/目录卡/读回同制）。
- 真条目：5 条 DOI 开放获取状态全 is_oa=true，oa_status=green1/gold2/hybrid2；best_oa_location 逐条带 host_type/license/version/url，license=cc-by 4 条、null 1 条（green 仓储 acceptedVersion）。
- 缺信号明记：样本为 5 个已知 DOI 非代表样本；API 必须真实联系邮箱、占位邮箱 422，生产联系邮箱口径待定版；best_oa_location 只是最佳副本，oa_locations 全集在 raw 内；license null 不等于无版权，复用须逐副本核；OA 状态随 updated 字段变动须带时间戳。
- 定位：补全球数据学术开放获取面，与 Crossref（元数据）、OpenAlex（学术图谱）、Europe PMC/PubMed（生物医学）互补——给任意 DOI 判合法免费副本在哪，是意义引擎取全文前的合法门判定器。
- 边界：未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账。
