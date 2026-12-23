# S6 驾驶舱解锁集预备更新 v2 证据 2026-12-22
停刷模板真功能，待指挥官验收，不自销账。只备方案更新，不部署、不装机、不真跑全量、不代审、不定价。
缺口：v2 首版把 T2 实查 3830/差+24 写死，六线交付后实查漂移到 3835/差+29，verify 硬编码断言当场打红（27/1）；且零后悔更新件（逐件正式执行门）未回链进解锁集。本件修两处。
- calibreNote 改动态生成（生成时实查数+差额+漂移声明），verify 改差额自洽断言（diff=实查-3806 且>0、note 含实查数），不再硬编码漂移数；calibreResolved=false 待 G11 裁，不垫平不真跑
- 前置扩七件并入 cockpit-zero-regret-prep-update-2026-12-22.json；逐件执行门 prepExecutionGates 5 件与预备规格逐件对版（错位报错），owner G12 归 James 其余指挥官，injectFields 含 rulingLetterId，executed/executionAllowed 恒 false；校验器新增拒冒称执行放行/执行门缺信字段
- 界面节改耐久口径（数随漂移以方案件为准），守卫拒既有 id 重复追加 exit2 预期，原地同步节 1 处；深查重复元素 id 0、坏锚点 0、标签平衡
实物：core cockpit-unlock-set-prep-core.mjs 11487B sha 734bd369；方案件 cockpit-unlock-set-prep-2026-12-22.json 13354B sha c0c59385（生成器实跑重生成，version2、prepBuilt 5/5、T2 实查 3835 差+29 批次516）；verify 4171B sha de6b45f6 实跑两遍 31/0，记账后回读复跑见开关账；回归零后悔 verify 30/0 未破；界面节 1086B sha e2eaff71；驾驶舱并行增长报告时重数。
边界：ruling=null executed=false deployAllowed=false productionReady=false selfClosed=false installDone=false fullRunDone=false calibreResolved=false amount=null；五闸全 pending 未解锁，解锁/注入不等于放行。
待指挥官裁：五闸逐项字段定版、T2 口径（实查漂移数/3806）与分域分组、部分裁定登记落点、裁定过期天数、预备五件开工确认；G12 法律 verdict 与定价归 James。
