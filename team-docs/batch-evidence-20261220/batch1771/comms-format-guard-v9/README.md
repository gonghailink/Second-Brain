# 格式拦截 v9 · 真账本审计面样机 (batch1771)

判定: **真账本审计面样机过 / 未换生产流水**,
测试 **39/39 过** (本席实跑 unittest: v7 原样 14 + v8 包层 12
+ v9 审计面 13), 凭证扫描 0 命中。

承 batch1765 v8 心跳对齐两席候选包 26/26 (已入账本提交
`1acf2270`, CMD202612210005 已发六弟, 装席回执三数待到)。
v9 不改拦截口径, 只加只读审计面 `comms_format_guard_v9.py`:
把 v7 对齐口径跑到真账本 mesh/events 全量或指定日, 三档计数
pass / pass_with_alignment / blocked 逐封点名, 分席/分
switch_word/分错误码/分对齐项, 心跳与实质分开计, canonical
撞号组全量枚举只标 keep_both 待指挥官亲读, 文件名与信内 id
不一致、不可解析件逐件点名。审计只读不写账本、不发信、
不 push, production_decision=false 写死, 启用生产恒拒。

## 实物 (整包 11 件)

- `comms_format_guard.py` 9,196B `47b2317d…` (v5 本体原样)
- `comms_format_guard_v7.py` 8,321B `31b23c93…` (v7 原样)
- `comms_format_guard_v8.py` 4,363B `ed28914a…` (v8 同装层原样)
- `comms_format_guard_v9.py` 6,844B `f801ee95…` (审计面, 本版新)
- `test_comms_format_guard_v7.py` 6,776B / `_v8.py` 3,840B (原样)
- `test_comms_format_guard_v9.py` 6,512B `752cf6c1…`, 13/13
  (三档计数/心跳实质分账/分席分开关/对齐点名/blocked 点名/
  撞号组 keep_both/无撞号/不可解析+名实不符/坏日拒/只读零写/
  生产恒拒/摘要行/源码无凭证)
- `INSTALL.md` 2,446B (v8 原样), `manifest.json` 1,483B
  (8 件逐件字节+sha256, pack 名仍 v8 口径, 增 audit_surface 标)
- `demo-output.json` 2,608B `840a6ee5…` (真账本只读实跑)
- 本 README

## 真跑 (2026-12-21 00:25 CST 前后, 只读真账本)

- 2026-12-21 日审计 7 封: pass 5 / pass_with_alignment 1
  (六弟心跳 LIUDI20261221001, 对齐项三件) / blocked 1
  (CMD202612210002 防停摆唤醒无 switch_word, 实质严格照拦)。
  分席 CMD 5 (pass4/blocked1), LIUDI 2 (pass1/alignment1);
  心跳 1、实质 6; 撞号组 0、名实不符 0、不可解析 0。
- 全量历史审计 551 封: pass 18 / pass_with_alignment 1 /
  blocked 532。旧存量按现行口径必然大面积 blocked, 主因
  BAD_SWITCH_WORD 504、MISSING_REPLY_TO 271、
  TITLE_SWITCH_MISMATCH 116、BAD_ID_FORMAT 113——这是格式
  纪律立规前的存量形态, 审计面只报实数, 不判旧账对错、
  不回改已发信。UNKNOWN 席 100 封为 DUALRUN 旧双跑件,
  非 CMD/LIUDI 前缀, 照实单列不并入两席。
- 全量 canonical 撞号组 9 组 (LIUDI202612190059 +
  LIUDI202612200036/37/41/42/43/44/45/46), 均为旧号变体
  存量, 标 keep_both 待亲读, 不自动合并/覆盖/去重。

## 诚实边界

- 样机未入账本、未发信通知六弟; v8 包装席回执三数
  (31b23c93 / 14/14 / 首封 id) 仍待, 不冒充两席同装生效。
  入仓发信由指挥官亲手走流水。
- 对齐项定版二选一不预判 (hint 扩枚举 vs 心跳豁免三项);
  现行生产仍 v6 流水 (send_flow 99068462 / 34/34),
  回滚即留 v6。
- 心跳过对齐通道不算实质回执; 审计 blocked 数不等于
  当时发信违规, 历史口径不同照记。
- 脑登记待 embedding; 判定 2026-12-25 随协同通讯对账。
- 通话 OFF_RESERVED 不动; 零 D1、零新凭证、不发信不 push。
本线已空, 可立刻补位。
