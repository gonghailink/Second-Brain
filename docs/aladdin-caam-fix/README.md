# caam 两段式施工（2026-12-24，未部署未点火，price=null）

引擎仓 aladdin-engine 提交 4ba17fd：ingestCAAM 两段式（列表筛「YYYY年M月…产销」最新标题→详情剥标签解析），
产销双指标 caam.production_monthly/caam.sales_monthly，累计段守卫，https优先http回退，
status/content-type/title_sample 留痕，gbk 解码；Wayback 线共用 parseCAAMList/Detail。
测试 tests/caam.test.mjs 6/6（node --check 过）。本目录存 patch+测试镜像入仓对账。
点火保留域：实抓确认标题/编码→部署引擎→单源试跑→落点>0+快照回读才算 caam 腿过，现不冒充已修。
