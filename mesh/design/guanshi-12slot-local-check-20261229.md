# 观势12槽本地施工核查（S5真活，本地攒批交指挥官统一推）

判定：待补——接线缺口已补、测试亲跑全绿，12槽定义仍未裁、开关默认关未开、未合流。未推仓、未部署、未开开关、不自销账。

## 亲读现有核
- 槽定义核 guanshi-slot-definition-core.ts 9,846B：12槽具名、定义供给完整性、付费源拒、语义槽具名关闭、无裁定证据 finalized ids 恒空。
- 开关核 guanshi-switch-core.ts 9,521B：guanshi/junshi/strategist_api 三行注册判定、默认关、军师7器官默认关、strategist_api 永不卖永不开。
- 合流核 guanshi-confluence-core.ts 3,961B：吃 slots_finalized x/12、switch_table_hits x/3 等计数判定 ready_for_acceptance。

## 缺口（亲核发现）
合流核吃**自报计数**：调用方自称 12/12、3/3 即可喂过，无接线核把计数绑到定义核/开关核派生。另首跑测试抓到：开关核的开开关阻断（commander_not_finalized / james_open_approval_missing）若全量并入验收阻断，默认关状态永远验收不过——开开关与验收是两道闸。

## 补缺口施工
新接线核 push-stage-s5-guanshi-12slot/src/lib/guanshi-12slot-wiring-core.ts 5,407B md5 cd3ca9c1 + 测试 4,745B 97858357（目标主仓 src/lib/，与定义/开关/合流三核同批推、勿单推测试）：
- slots_finalized 只从定义核 slots_finalized_ids 派生（0或12），switch_table_hits/默认关只从开关核派生；自报计数字段作 unknown_field 拒。
- 开开关阻断只闸 may_present_opening，不闸验收；may_present_opening 另须12槽已定版。
- getter 具名拒不运行；语义关闭槽具名透传；sellable=0、charging=false、strategist_api_may_open=false 恒定。

## 测试亲跑
临时组装三核+接线核跑 vitest：首跑接线 7/8（抓到上缺口，修后）全组 **29/29 绿**（定义8+开关7+合流6+接线8）。临时副本已删。未跑全量 tsc 不冒充全绿；合成供给不冒充真裁定。

## 卡点
指挥官裁12槽定义+两参数（质变阈值分母10、cross_only_max_age_days）→ 定义供给喂核；未结四件原文、政商单判定落字、embedding 恢复、三锁 0/19；开关开启归掌舵人保留域，默认关维持。真数未翻：sellable=0、charging=false、price=null、purchasable=false、三锁0/19、真数0/118、facade_ready=false、观势槽 0/12 定版。
