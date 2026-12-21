# S2 语义解锁集预备方案证据（2026-12-22，停刷模板，待指挥官验收，不自销账）

补的缺口：关键路径件只给三里程碑最小解锁集，未定每项裁定信须带字段、部分裁定解锁口径、裁前零后悔预备、解锁状态机。本件只备方案，不代裁、不点名、不打分、不揭盲、不合并删项、不部署。

## 实物
- 方案器 unlock_set_prep_scheme_2026_12_22.py 9,866B sha256 前缀 cd8dd878：实读关键路径+批次序更新+晨包三件，祖先闭包复算与关键路径最小解锁集逐项对版（错位报错），含 assess_unlock 状态机与提案校验器。
- 方案件 unlock-set-prep-scheme-2026-12-22.json 15,666B sha 1fcde4e7：方案器实跑生成。
- 验证 verify-unlock-set-prep-scheme-2026-12-22.py 2,766B sha c1b69338：实跑两遍 34 pass / 0 fail。

## 要点
- 三里程碑解锁集：正式重跑 P01 共10项、揭盲32 P08 共9项、68同轮 P11 共11项；现状三者全 locked。
- 裁定信通用8字段（含 ruling_letter_id/scope_covered/scope_not_covered）+逐项专属字段；无裁定信 id 恒 pending。
- 部分裁定：scope_not_covered 非空恒 partial，只解锁明确覆盖面。
- 解锁≠放行：全 ruled 只到 unlocked-pending-execution-ruling，execution_allowed 恒 false，执行须另有裁定信。
- 裁前零后悔预备 W1-W8 只列未执行（空表/骨架/清单，注入点+验收闸+停报逐件）。
- 校准链 P24/P27-P32 不在官方解锁集内，如实登记缺口待指挥官裁补依赖边，不擅自并入。
- 裁定过期重确认30天为提案，ruling=null。
- 校验器拒13类：自代裁/冒称已执行/生产就绪/已打分/winner/开密封键/降阈值/点名/删项/解锁当放行/解锁集缩水/缺裁定信字段/预备冒称已执行。

## 边界照实
ruling=null、executed=false、blind_scored=false（0/64）、阈值0.40、winner=null、密封键未打开、reviewers_named=false、items_deleted=0、productionReady=false。

待指挥官裁：解锁集先裁确认（P33/P34元波优先）、逐项裁定信字段定版、校准链依赖边补否、裁定过期天数、零后悔预备 W1-W8 开工确认、部分裁定登记落点。
