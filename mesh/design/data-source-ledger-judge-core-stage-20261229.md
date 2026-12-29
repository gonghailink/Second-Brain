# 数据源账判定器核 stage（S2真活，本地攒批交指挥官统一推）

时点：2026-12-29 11:42 CST。亲读现有核 sb434/src/lib/data-source-ledger-core.ts 14,791B：只有导入/分类/冲突具名，**无四判定函数**（collectable/supplyable/sellable/researchable 全缺），sellable 硬 0、三锁 unverified、freshness_at null。

施工：push-stage-s2-source-ledger-judge/src/lib/data-source-ledger-judge-core.ts 6,260B md5 0e5216be + test/unit/data-source-ledger-judge.test.ts 4,402B md5 c21cc1c5（目标主仓 src/lib/ + test/unit/，同批推勿单推测试，推前远端重对齐）。

四判定口径（建议形，待指挥官定版）：
- collectable：official+api 双门齐、licence ∈ conditional/open_attribution/public_domain、category 已分类；缺一具名 fail-closed。
- supplyable：collectable + 三锁全 verified + licence ∈ open_attribution/public_domain + tier_mapping 已映射（INTERNAL_ONLY/HOLD 不供）+ freshness 在指挥官供给窗口内（窗口未供给即 fail-closed，不编造默认）。
- sellable：硬闸恒 false、sellable=0、price=null，首收归掌舵人，行内容/配置都翻不了。
- researchable：source_id+category 齐即可内部研判，licence 未清具名 research_only，不冒充可采/可供/可售。
- own-face 读法承源账核：继承字段读 absent、getter 不触发。

验证亲跑：临时落 sb434 vitest 判定器 8/8 + 源账原测试 7/7（含真卡复算 214卡→127源）共 15/15 绿，临时副本已删无残留，未跑全量 tsc 不冒充全绿。

判定：待补——判定器核已施工亲测，口径待指挥官定版（尤其 freshness 窗口、conditional 是否可供、researchable 边界）；当前真行 supplyable 全 false 属实（三锁 0/19）。未推仓未部署未点火未首抓。真数未翻：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118、facade_ready=false。
