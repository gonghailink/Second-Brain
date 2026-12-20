# 格式拦截 v12 · 定版包草案面样机 (batch1793)

判定: **定版包草案面样机过 / 真账本回执未对平判待补, 不冒充
已定版/两席同装生效**, 测试 **81/81 过** (本席实跑 unittest:
v7 原样 14 + v8 包层 12 + v9 审计面 13 + v10 裁决面 14
+ v11 入面 14 + v12 草案面 14), 凭证扫描 0 真命中 (命中
仅拦截器凭证形态正则与测试禁用词表本身)。

承 batch1786 v11 回执入面 67/67。v11 把两席回执三数从真
账本抽入 v10 裁决闸; 闸对平之后定版包长什么样还没面。
本版补最后一格: 两案各出一份定版包草案清单, 闸门写死。

## 草案面口径 (写死防冒充)

- 两案草案各含: 文件表 (承 v8 候选包 manifest 逐件字节+
  sha256+角色标)、改动触点、消掉/剩余对齐项、不变量六条
  (撞号守卫/心跳带实质拦截/实质信严格/六字段与 ts 纪律/
  凭证形态拦截/心跳不算回执)、装席五步、验收三数模板、
  回滚口径 (留 v6 send_flow 99068462 / 34/34)、接线清单
  四件; 草案带确定性 draft_hash 供指挥官亲读引用, 同案
  同输入哈希恒定、两案哈希不同。
- 回执三数未对平判「待补」, 草案状态
  blocked_pending_receipts, 缺件逐件点名; 回执未对平前
  递来的裁决不受理 (ruling_before_receipts_not_accepted),
  不许先裁后补证据。
- 回执对平但指挥官未裁决: 两案草案并排
  draft_ready_pending_ruling, recommendation 恒 None,
  不预判不推荐。A 案只消 ledger_hint 一件、剩位宽与
  reply_to 两件; B 案三件全消——草案照实并排, 不替裁。
- 指挥官显式裁决 (ruled_by=commander) 后被选案只到
  ready_for_commander_review, 未选案标 not_selected_draft;
  非指挥官裁决、未知裁决案逐件点名拒收。草案就绪不等于
  定版: production_decision 恒 false, 启用恒拒, 接发信
  流水须指挥官另定接线时点, 草案永不自接生产。
- 只读: 草案内存生成, 不写账本、不发信、不 push。

## 实物 (整包 17 件)

- v5/v7/v8/v9/v10/v11 代码与测试原样带入, 哈希对平:
  `comms_format_guard.py` 9,196B `47b2317d…`,
  `_v7.py` 8,321B `31b23c93…`, `_v8.py` 4,363B
  `ed28914a…`, `_v9.py` 6,844B `f801ee95…`,
  `_v10.py` 9,527B `46f7cf4a…`, `_v11.py` 7,643B
  `26acf245…`
- `comms_format_guard_v12.py` 8,481B `b5109184…` (草案面, 本版新)
- `test_comms_format_guard_v12.py` 5,991B `2899d2f2…`, 14/14
  (未知案拒/待补点名/先裁不受理/双草案不预判/指挥官
  裁决选一/非指挥官拒/未知裁决点名/草案哈希恒定且分案/
  两案消项口径/文件表带 v7 哈希与角色/回滚与验收模板/
  真账本式入面只读零写/空账本待补/生产恒拒+源码无凭证)
- `INSTALL.md` 2,446B (v8 原样), `manifest.json` 2,497B
  `e9c0a781…` (14 件逐件字节+sha256, 增
  final_pack_draft_surface 标, alignment_decision 仍 null)
- `demo-output.json` 1,582B `747c66ab…` (真账本只读实跑)
- 本 README

## 真跑 (2026-12-21 00:27 CST, 只读真账本 12/21 日 8 封)

入面承 v11: 候选回执 0 封, 指挥官本地包核验回执
31b23c93 / 14/14 / 待首封; 裁决闸判定 **待补**, 缺件
两件: commander:first_letter_pending、liudi:receipt_missing。
两案草案均 blocked_pending_receipts, selected=None,
recommendation=None, pack_verify_ok=true; A 案 draft_hash
`5e063a86…`, B 案 `f2bb3584…`。不冒充已定版/同装生效。

## 诚实边界

- 样机未入账本、未发信; 入仓发信由指挥官亲手走流水
  (同 v8/v9/v10/v11 先例)。六弟 v8 装席回执信到 +
  指挥官首封闭合后, 草案自动转 draft_ready_pending_
  ruling; 指挥官裁定 A/B 后再发定版包接流水。
- 现行生产仍 v6 流水 (send_flow 99068462 / 34/34),
  回滚即留 v6; 心跳过对齐通道不算实质回执。
- 夜里照白天干、优化不回退 (掌舵人 00:25 定版,
  CMD202612210006): 本面是格式拦截流水优化的续件,
  恢复白天亲自带队不丢已优化的流水与拦截。
- 脑登记待 embedding; 判定 2026-12-25 随协同通讯对账。
- 通话 OFF_RESERVED 不动; 零 D1、零新凭证、不发信不 push。
本线已空, 可立刻补位。
