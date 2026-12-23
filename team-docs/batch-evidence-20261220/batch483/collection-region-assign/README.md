# 82源地域归轮
2026-12-20。承 batch478 排期表「地域逐源归轮 pending」待补项销账；注册表正本 batch466 v4（82源，含 batch481 并入的 collection_schedule）。

## 归轮法
按**发布机构总部时区**归主轮（总部地为机构公开总部；具体发布时间逐源待实测校准，不冒充已验）：
- R1 10:00 CST 亚洲/大洋洲晨间后；R2 17:00 欧洲晨间后；R3 22:00 美东晨间后；R4 02:00 美西晨间后。
- 快道（sla≤2，15源）：主轮全量增量，其余轮只做变更检查——压每轮分钟，不再四轮全采。
- 慢道（67源）：不进每日轮，官方发布日于主轮采。
- 3轮兜底（掌舵人 2026-12-20 18:16 授权）：R3+R4 合并 02:00，R1/R2 不变，逐源 fallback 字段已落。

## 分布（本席实跑 assign_regions.py）
- 82源主轮：R1 亚洲 15 / R2 欧洲 37 / R3 美东 27 / R4 美西 1 / 全球·聚合 2（adsb 全球实时四轮全检；semantic-legal 聚合指针不挂载，子源 sem-* 各自归轮）。
- 快道15源主轮：R1 3（shfe-lme、eastmoney-coingecko-forbes、gov-policy-cn）/ R2 5（iaea-pris、wfp、ecb、frankfurter、ecmwf）/ R3 5（ust-fiscal、eia、fred、sec-edgar、usgs）/ R4 1（wayback）/ 全球1（adsb）。
- 快道已采可增量12源主轮 R1 3 / R2 3 / R3 4 / R4 1 / 全球1——四轮负载均衡，单轮主采≤4源+全球1，5标准等效分钟/轮预算有压分钟空间（实测待点火后11天数据）。
- 混合源分采标注：shfe-lme（SHFE→R1、LME→R2）、eastmoney-coingecko-forbes（东财/CoinGecko→R1、Forbes→R3）。
- 易错点实核：unesco-uis 与 iata 总部在蒙特利尔归 R3（非巴黎/欧洲）；irena 阿布扎比 UTC+4 归 R2；fred 圣路易斯按美东晨间发布归 R3。

## 实物
- assign_regions.py 6,218B：映射表+生成器，断言82源全覆盖无重。
- assignment.json 38,228B（sha256 3c040c1c…）：逐源 region/hq/主轮/模式/3轮兜底/依据。
- registry-region-patch.json 21,474B（sha256 f991b8f5…）：替换注册表 `sources[].collection_schedule.region_assignment` 的 pending 值，带 registry_sha256 乐观锁，合并待主会话（防并行漂移，本件未改正本）。
- test_assign_regions.py：6/6 过（本席实跑；覆盖/计数/抽查/兜底映射/快慢道模式）。

判定：82源地域归轮**过**。待补：patch 合并入注册表正本、逐源实际发布时间实测校准（点火后以变更检出时刻回填）、slim 逐件验与六弟回执（承 batch478）。
