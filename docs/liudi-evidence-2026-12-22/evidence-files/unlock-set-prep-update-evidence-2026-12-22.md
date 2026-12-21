# S2 语义解锁集预备方案细化更新证据（2026-12-22，停刷模板，待指挥官验收，不自销账）

补的缺口：解锁集件 W1-W8 只列未执行，零后悔件已真建干跑空表/校验器。本件逐件回链：prepBuilt 8/8、标题对版、dryRunOk 全真、syntheticOnly、executed=false；逐件挂裁定依赖（W1←P01，W2←P02+P12，W3←P16，W4←P09，W5←P08，W6←P07，W7←P05，W8←P11，均在所属里程碑解锁集内实查）；现状可注入 0/8，注入序提案 W2→W3→W1→W6→W4→W5→W7→W8。零后悔源登记新鲜度实查对版（unlock 件字节/全值哈希一致）。

解锁状态机复跑：三里程碑解锁集 10/9/11 现状全 locked；无 ruling_letter_id 恒 pending，部分裁定恒 partial，全 ruled 只到 unlocked-pending-execution-ruling，execution_allowed 恒 false，解锁/注入不等于放行。校准链缺口保持登记未擅自并入。

实物（semantic-prototype/）：
- 生成器 unlock_set_prep_update_2026_12_22.py 6,253B sha256 e044c4e4
- 方案件 unlock-set-prep-update-2026-12-22.json 10,521B sha 39e47dfb（生成器实跑生成）
- 验证 verify-unlock-set-prep-update-2026-12-22.py 2,806B sha e83e5ab8：实跑两遍 31 pass / 0 fail；回归解锁集 34/0、零后悔 18/0 未破
- 校验器拒：自代裁/冒称已执行/已打分 winner/开密封键/点名/删项/降阈值/冒称生产/解锁当放行/prep 缺失/prep 冒称已执行/无裁定可注入

边界照实：ruling=null、executed=false、blind_scored=false（0/64）、阈值 0.40、winner=null、密封键未打开、reviewers_named=false、items_deleted=0、productionReady=false、self_closed=false。未部署、未打分、未揭盲、未点名、未合并删项。

待指挥官裁：解锁集先裁确认（P33/P34 元波优先）、逐项裁定信字段定版、校准链依赖边补否、裁定过期天数（30 天提案）、W1-W8 注入序与开工确认、部分裁定登记落点。
