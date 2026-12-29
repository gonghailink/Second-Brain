# 驾驶舱双协议 Key 框核硬化 stage（2026-12-29，S1 真活）

判定：**待补**——合一契约核已本地施工亲测 5/5，UI 未换调核、未部署、真 Key 未测（保留域），`facade_ready=false` 不翻。本地攒批交指挥官统一推，不自销账。
硬闸不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118。

## 亲读缺口

- 承合一准备 `cockpit-dual-protocol-unify-prep-20261228.md` 与接线核 `cockpit-dual-protocol-ui-wiring-audit-20261228.md`：远端核 `src/lib/cockpit-model-key-core.ts` 1,941B 旧口径（<8 invalid 无上限、掩码 `••••`+尾 4 位露尾），Jarvis UI 内联 `setByoKey` 另一份（16–512、`\x21-\x7e`、固定四点），双份分叉；本地 sb434 无核件（滞后树亲核）。
- 合一契约要求核先改严再接 UI，此前无 stage 落地——本件补此缺口，不复刻供给描述符核（s2 件管供给完整性，与本核同批勿混）。

## stage 两件

`push-stage-s1-dual-protocol-key/src/lib/`，目标主仓 `src/lib/`，同批推勿单推测试，推前远端重对齐（远端旧核 1,941B 为取代对象，只推本版）：

- 核 `cockpit-model-key-core.ts` 2,443B `7a2d62db…`：单一判定点 `sk-ant-`→`claude-native`、余→`openai-compatible`；长度 16–512；字符闸 `^[\x21-\x7e]+$`（空格/全角/零宽/控制字符具名 `invalid_characters`，先于长度判）；空/过短/过长具名 verdict；掩码固定 `••••` 不露尾、verdict 不回显 Key 值；中英占位常量；`sessionOnly=true`、`sentToBus=false`、闸门五字段恒定；非字符串 throw TypeError（UI 边界先判类型）；`modelProtocolMismatch` 供 UI 具名拒。纯函数零 IO 无存储。
- 测试 `cockpit-model-key-core.test.ts` 2,981B `cfd3a7d8…`：合成形不用真 Key，双协议识别、掩码不含 Key 片段、空/15/513/空格/全角/零宽/控制字符具名拒、16/512 边界过、外层空白 trim、闸门恒定、非字符串 throw、占位与 mismatch。

## 验证

临时落 sb434 vitest **5/5 绿**，临时副本已删、触碰路径干净；未跑全量 tsc 不冒充全绿。具名不藏：临时副本在 sb434 曾出现 staged 状态（AD），已 unstage 并清净，stage 原件完好。

## 卡点/谁动

指挥官定版双协议核（与供给描述符裁定同轮）→ 推 stage 两件远端重对齐取代旧核 → UI `setByoKey` 删内联改调核、`claude`→`claude-native` 改名、placeholder 接核常量随语言切换、模型清单配置源另件 → 白天 12:00–20:00 指挥官部署回读（判定点恰一/掩码不露尾/占位/页面日志无 Key）→ 异席抽验。真 Key 双协议实测属凭证保留域，掌舵人给票/授权后另裁，本件未碰。
