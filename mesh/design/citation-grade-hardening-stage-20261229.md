# citation 分级核硬化 stage（2026-12-29 S2 真活，本地攒批交指挥官统一推）

判定：待补——分级核+刻度描述符核缺口已补并亲测，未推仓、未部署、未给任一卡定级。分级尺承 R48 提案（A 官方一手咬合/B 官方二手/C 第三方/D 自述），未编造新尺、未自定版，定版仍待指挥官裁；ready 仍 0/214、appliedToCards 恒 0。

## 亲读五核与缺口
亲读分级核（原 3,703B）、干跑核、四面供给核、批次核、刻度供给描述符核。后三核已硬化（敌意 getter/未知字段/供给 0/4），分级核是最旧最弱一环，亲核出真缺口：
- `claimedGrade="toString"/"constructor"` 经原型链 `in GRADE_RANK` 绕过未知等级检查，静默不具名；描述符核同形：amend 映射 `third_party="toString"` 可混过行校验、纪律比较对函数恒假，映射可带非等级值呈报。
- 分级核直接读属性，敌意 getter 会被触发（后三核均不触发）。
- `gradedAt` 只靠 Date.parse，`"2026"`、`"Dec 29 2026"` 非 ISO 也放行；未来时刻无判定面。
- `biteVerified="true"` 字符串静默当未咬合；二手/第三方 bite=true 静默忽略（自述却具名，不一致）。
- 缺面早退时未知 claimedGrade 不具名；未知输入字段静默吞；数组输入不具名 invalid。

## 施工（两 stage，同批推勿单推测试）
- `push-stage-s3-citation-grade/src/lib/citation-grade-core.ts` 6,698B `db50ce70`：只读自有数据属性（getter 具名 `hostile_accessor:*` 不触发、grade=null）；未知字段具名 `unknown_input_fields:*` 整拒；claimedGrade 自有属性判定，原型链名具名 `unknown_claimed_grade` 且缺面时也具名；gradedAt 只认 ISO（`graded_at_not_iso`），可选第二参 asOf 注入判 `graded_at_future`/`as_of_not_iso` 待补（不供给不判未来，不编造时钟）；bite 非布尔具名 `bite_verified_not_boolean`、非一手咬合具名 `bite_ignored_non_primary`；数组输入 `invalid_input`。原 A/封顶 B/B/C/D、overclaim、硬闸回显口径不变，API 向后兼容。
- `push-stage-s3-citation-grade/src/lib/citation-grade-core.test.ts` 4,851B `bf3b658e`：原 5 例 + 硬化 6 例。
- `push-stage-s2-citation-descriptor/src/lib/citation-scale-supply-descriptor-core.ts` 10,808B `8f0bb59e`：映射行等级改自有属性判定一行修复；测试 5,650B `005a8475` 加原型链映射 1 例。

## 验证亲跑
临时落 sb434 `src/lib/` 跑 vitest：分级核 11/11 + 描述符核 8/8 = **19/19 绿**，临时副本已删无残留（sb434 其余脏文件为既有、非本件）；未跑全量 tsc 不冒充全绿。指挥官推前远端重对齐，sb434 滞后树勿整件覆盖。

## 卡点
指挥官裁刻度（照 R48 或改版全表）+批次上限/单位+供给/抽验席位 → 推分级/干跑/供给/批次/描述符五核同批 → 远端 127 源重跑 → 四面供给逐批覆盖回读 → 逐卡算级、异席抽卡复算 → 生产回读，部署白天 12:00–20:00 指挥官操作。定级前 grade 恒 null。

硬闸不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118、facade_ready=false。未推仓、未部署、不自销账。
