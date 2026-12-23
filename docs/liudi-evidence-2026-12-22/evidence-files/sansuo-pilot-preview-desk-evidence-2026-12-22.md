# S3 采集试点数据预览台证据（2026-12-22，真功能，待指挥官验收，不自销账）

真功能：WDI（NY.GDP.MKTP.CD）/Eurostat（une_rt_a）合成样本表预览台，
供试点首抓前核表结构与筛选口径。筛选（源/经济体/年份窗/只看缺失/值域/搜索）、
排序（缺失恒置末）、分页、统计（命中/缺失/min/max/mean/逐源计数）。
全部数值公式合成、逐行 synthetic=true/realData=false，禁止冒充真数据；
OECD 许可硬闸整源排除且校验器拒收。不首抓、不联网、不付费、不部署。

实算：样本50行（WDI 25 + Eurostat 25，5经济体×2019-2023），缺失4格演示；
筛选实测源25/经济体5/年份窗30/缺失4/搜索25；完整三锁0/17、登记0/83口径不变，
预览台不改锁态、不放行首抓。

校验器拒收实测：OECD混入、未标合成、冒充真数据、重复行、坏值、坏年份。

实物（comms-methods/）：
- sansuo-pilot-preview-desk-core.mjs 4834B sha256 605fd34a
- sansuo-pilot-preview-desk-plan.mjs 3222B（生成器实跑）
- sansuo-pilot-preview-desk-2026-12-22.json 14016B sha 9fb84caa
- sansuo-pilot-preview-desk-2026-12-22.html 11140B sha f7abe45c（独立预览台，真筛选按钮）
- verify-sansuo-pilot-preview-desk.mjs 2738B sha 86102644：生成器+验证两遍均 26 pass / 0 fail

边界：ruling=null executed=false captureAllowed=false firstCaptureDone=false paid=false
productionReady=false selfClosed=false networkRequests=0。
待指挥官裁：预览台表结构/筛选口径确认、试点经济体集与年份窗定版、首抓裁定；
付费/商用停报James。
