# 八维判定 · ROR（意义引擎第四十三源，2026-12-25）

判定：**过**（源可达/结构真）/ **待补**（gw/阿拉丁送达）。

- 三角：官方门实查（api.ror.org/v2/organizations 无密钥、描述性 UA，五次查询全 HTTP 200）× 活源响应（五份 raw JSON 落盘，sha256 逐档登记目录卡）× 前四十二源基线（官方门/目录卡/读回同制）。
- 真条目 5 条，ror_display 精确匹配：Harvard University（ror.org/03vek6s52，US Cambridge，1636）/ University of Oxford（052gg0110，GB Oxford，1096）/ Tsinghua University（03cve4549，CN Beijing，1911）/ Kyoto University（02kpeqv85，JP Kyoto，1897）/ Max Planck Society（01hhn8329，DE Munich，1948）。全 status=active，类型 education/funder 或 funder/nonprofit。
- 缺信号明记：query 为全文检索，number_of_results 为相关结果总数（3,802–38,280）非机构总数，取条靠 ror_display 精确匹配钉死、非首条盲取（实证 University of Tokyo 首条为 Tokyo College 子机构，故换 Kyoto 并全程精确匹配）；Kyoto domains 为空数组如实保留；established 为机构自报建年口径；坐标为 GeoNames 城市级非机构精确址；无逐条 licence 字段，CC0 为 ROR 数据集级声明。
- 定位：补全球数据科研机构标识面，与 ORCID（个人）、OpenAlex/Crossref（文献）、GLEIF/Companies House（公司）互补，机构 ID 可作多源实体对齐键。
- 边界：未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账。
