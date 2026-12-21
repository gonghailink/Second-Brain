# 语义许可台证据 2026-12-22（S2，待指挥官验收，不自销账）

## 真功能
逐源登记许可，按许可矩阵推导五用途准入（internal-index / excerpt-display / commercial / redistribution / derivative）：
- 矩阵 12 类：public-domain、cc0-1.0、cc-by-4.0、cc-by-sa-4.0（衍生 conditional-share-alike）、cc-by-nc-4.0（商用 deny）、cc-by-nd-4.0（衍生 deny）、cc-by-nc-nd-4.0、mit、apache-2.0、proprietary（全 deny）、custom-permission（conditional，须 permission_ref）、unknown（全 blocked-unverified）。
- 归因要求逐源标记（CC-BY/SA/NC/ND、MIT、Apache 须归因）。
- 校验拒收：非 unknown 缺 https 证据链接/核查人/核查日、核查日未来、矩阵外许可、custom 缺 permission_ref、自报 allowed/verdict/admitted/commercial_allowed、密封/身份/凭证/个人原始字段（嵌套也拒）、坏用途、重复 source_id。
- CLI：`status`（种子真现状）、`check <entries.json>`（批量审计）。

## 现状真数
承来源台种子 9 源，许可全 unknown 未逐源核：任一用途准入 **0/9**、商用准入 **0/9**、未核挡下 **9/9**，不垫绿。
盲评 0/64、阈值 0.40、winner=null、密封键未开。

## 实物（semantic-prototype/）
- 本体 licence_desk_2026_12_22.py 5,667B sha256 `94c803b2`
- 验证 verify-licence-desk-2026-12-22.py 3,527B sha `bea4f010`：实跑两遍均 **27 pass / 0 fail**（种子真数、矩阵六类判定、拒收 9 类、重复、审计计数、CLI）
- 状态 licence-desk-status-2026-12-22.json 4,552B sha `58633f5f`，本体实跑生成回读对版
- 回归来源台 verify 32/0 未破

## 边界
`productionReady=false`、`ruling=null`、`self_closed=false`；本地样机未部署，合成条目只在验证里不入真账。

## 待指挥官裁
许可矩阵口径定版、种子 9 源逐源许可核查时点与唯一操作人、商用/再分发开闸条件（涉钱报 James）。
