# S3 采集解锁集预备方案细化更新（停刷模板，待指挥官验收，不自销账）
- 更新：W1-W6 由只列规格回链干跑实物状态 prepBuilt（零后悔件实查存在、标题逐件对版、executed=false、networkRequests=0）；校验器新增拒 prepBuilt 缺失/冒称已执行/干跑发网络。
- 实物：sansuo-unlock-set-prep-detail-core.mjs 10622B sha b5ef5599；方案件 sansuo-unlock-set-prep-detail-2026-12-22.json 7495B sha 6df86442（核心实跑生成）；verify 3494B sha 625788ab。
- 验证：实跑两遍 30 pass/0 fail；回归零后悔 27/0 未破。解锁集 P2+P5+P4 首抓、+P7 验收，现状全 pending 未解锁，解锁≠放行 captureAllowed=false。
- 边界：ruling=null executed=false paid=false productionReady=false 完整三锁0/17 登记0/83，不首抓不付费不部署。
- 待指挥官裁：解锁集先裁与字段定版、W1-W6 干跑件验收与裁定值注入时点、过期天数、部分裁定登记落点；付费/商用停报 James。
