# 格式拦截 v10 · 定版裁决面样机 (batch1778)

判定: **定版裁决面样机过 / 回执未对平判待补, 不预判、未换
生产流水**, 测试 **53/53 过** (本席实跑 unittest: v7 原样
14 + v8 包层 12 + v9 审计面 13 + v10 裁决面 14),
凭证扫描 0 真命中 (唯一命中为测试禁用词表本身)。

承 batch1771 v9 真账本审计面 39/39。v8 候选包已入账本
(提交 `1acf2270`), CMD202612210005 已发六弟, 装席回执
三数待到。剩最后一个定版问题 (v7/v8 登记、二选一):
对齐项三件 (心跳序号位宽 / ledger_hint=heartbeat /
心跳缺 reply_to) 定版走 A 扩 hint 枚举, 还是 B 心跳豁免
三项。v10 只做裁决面不裁决: 两案逐案模拟到真信/真账本,
证据账并排给指挥官亲读; 裁决闸写死——两席回执三数
(v7 哈希 31b23c93 / 自测 14/14 / 首封 id) 未对平,
ruling 恒 None、判定「待补」; 对平也只出草案,
production_decision=false, 接生产须指挥官显式裁定+
发信流水接线时点, 自启恒拒。

## 实物 (整包 13 件)

- v5/v7/v8/v9 代码与测试原样带入, 哈希对平:
  `comms_format_guard.py` 9,196B `47b2317d…`,
  `_v7.py` 8,321B `31b23c93…`, `_v8.py` 4,363B
  `ed28914a…`, `_v9.py` 6,844B `f801ee95…`
- `comms_format_guard_v10.py` 9,527B `46f7cf4a…` (裁决面, 本版新)
- `test_comms_format_guard_v10.py` 7,644B `487f0b71…`, 14/14
  (两案登记/未知案拒/A 只消 hint/B 消三件/实质 heartbeat
  hint 两案照拦/实质严格两案/心跳带实质两案照拦/闸缺回执
  待补/单席待补/错哈希+待首封点名/对平只出草案/整账本
  模拟计数/证据账无推荐/只读零写/生产恒拒+源码无凭证)
- `INSTALL.md` 2,446B (v8 原样), `manifest.json` 1,815B
  `cd386b92…` (10 件逐件字节+sha256, 增 ruling_surface 标,
  alignment_decision 仍 null 不预判)
- `demo-output.json` 3,069B `72005deb…` (真账本只读实跑)
- 本 README

## 真跑 (2026-12-21 00:25 CST 前后, 只读真账本)

2026-12-21 日 8 封: pass 6 / pass_with_alignment 1
(六弟心跳 LIUDI20261221001, 对齐项三件) / blocked 1
(CMD202612210002 无 switch_word, 实质严格照拦);
心跳 1、实质 7, 撞号组 0。两案模拟:

- **A expand_hint_enum**: 消对齐项 1 件 (ledger_hint),
  剩 2 件 (seq_width + reply_to_missing), 心跳仍
  pass_with_alignment, 干净心跳 0/1。只扩枚举消不掉
  真心跳的位宽与缺 reply_to, 单独定版不够用——证据账
  照实并排, 不替指挥官下结论。
- **B heartbeat_exemption**: 消对齐项 3 件全, 剩 0,
  心跳干净 pass 1/1, 全日 pass 6→7。
- 两案共同: 实质 blocked 1→1 不变, 严格口径 preserved;
  实质带 heartbeat hint、缺 reply_to、位宽不正两案照拦
  (单测实证); 撞号守卫、心跳带实质拦截不碰。
- 裁决闸实跑: 两席回执未入面, draft 判定「待补」,
  ruling=None, 缺件逐件点名 commander/liudi
  receipt_missing。不冒充已定版/两席同装生效。

## 诚实边界

- 样机未入账本、未发信通知六弟; 入仓发信由指挥官亲手
  走流水 (同 v8/v9 先例)。六弟 v8 装席回执三数到后,
  回执入面过闸, 指挥官裁定 A/B (或另裁混合案, 本面只
  登记已立二案, 未知案拒不擅自扩), 再发定版包接流水。
- 现行生产仍 v6 流水 (send_flow 99068462 / 34/34),
  回滚即留 v6; 心跳过对齐通道不算实质回执。
- 脑登记待 embedding; 判定 2026-12-25 随协同通讯对账。
- 通话 OFF_RESERVED 不动; 零 D1、零新凭证、不发信不 push。
本线已空, 可立刻补位。
