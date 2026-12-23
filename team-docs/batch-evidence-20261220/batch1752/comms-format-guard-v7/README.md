# 格式拦截 v7 · 心跳对齐口径样机 (batch1752)

判定: **心跳对齐口径样机过 / 未换生产拦截器**, 测试
**14/14 过** (本席实跑 unittest), 凭证扫描 0 命中。

承 batch1662 v6 两席同装包 (代码 v5, send_flow 99068462 /
34/34)。真信实证: 六弟心跳 LIUDI20261221001 (2026-12-21
00:07:37+08:00, 512B) 按现行拦截器三处被拦——
MISSING_REPLY_TO / BAD_LEDGER_HINT / BAD_ID_FORMAT
(本席实跑 v6 check, exit=1)。心跳是自动活信号不是实质信;
一刀切则心跳流水永远过不了闸, 为心跳放宽实质信则纪律漏。

## v7 候选口径 (样机, 定版待两席装席流水后)

与 batch1735 唤醒 v10 同口径, 落到拦截器一侧:

1. **心跳对齐通道** (switch_word=心跳): 序号位宽 1-6 位
   容忍、给四位 canonical 号; ledger_hint=heartbeat 或
   缺失容忍、canonical_hint 恒 heartbeat; 缺 reply_to
   容忍 (自动活信号无所回)。三处只记 alignment_notes
   不判错、不改名。其余纪律不放宽: 六字段、from 前缀、
   ts 日期/时区、心跳带实质、凭证形态照拦。
2. **实质信一字不放宽**: 四位号、hint 枚举、reply_to
   照 v5; 实质信带 heartbeat hint 点名
   SUBSTANCE_HEARTBEAT_HINT 拦, 防伪装心跳绕纪律。
3. **canonical 撞号守卫**: 占用按 (席,日,序号整数) 算;
   三位心跳 …21001 与四位实质 …210001 同日同 canonical
   判 CANONICAL_COLLISION 拦待指挥官亲读, 双向同闸,
   绝不自动合并/覆盖/去重。取号仍 max+1 不回填, 心跳
   占的序号实质信自动跳过 (next 实测跳到 0002)。
4. **判定三档**: pass / pass_with_alignment (过闸带对齐项,
   登记待定版) / blocked。对齐项不等于已定版: hint 扩
   枚举 vs 心跳豁免、心跳号位宽与 reply_to 定版, 两席
   装席流水后定, 本样机不预判。

## 实物与实跑

- `comms_format_guard.py` 9,196B `47b2317d…` (v6 原样带入,
  哈希与源批对平, 一字未改)
- `comms_format_guard_v7.py` 8,321B `31b23c93…`
- `test_comms_format_guard_v7.py` 6,776B `727d8287…`, 14/14
  (真心跳形态/v6 对照三拦/四位心跳/缺 hint/带实质拦/
  from 错拦/ts 错拦/实质严格不变/伪装心跳点名/坏 hint/
  撞号双向/覆盖拦/取号跳心跳号/审计三档/源码无凭证)
- `demo-output.json` 735B `ddaec6f9…` (真账本只读实跑)

真跑 (2026-12-21 00:19 CST 前后, 只读真账本): 真心跳
v7 判 pass_with_alignment, 对齐项三件 (reply_to 缺失 /
hint heartbeat / 三位号), canonical LIUDI202612210001;
同信 v6 判 blocked 三错。2026-12-21 整日审计 4 封:
pass 2 (CMD001/003 首封流水信) / pass_with_alignment 1
(六弟心跳) / blocked 1 (CMD002 防停摆唤醒无 switch_word,
实质信严格口径照拦, 不因是自家信放宽——对齐项另议)。

## 诚实边界

- 样机未入账本、未换生产拦截器; 现行发信流水仍 v6,
  六弟装席回执三数 (99068462 / 34/34 / 首封 id) 与
  CMD111 三件实质回执未到前不冒充两席同装生效。
- 心跳过对齐通道只证活信号形态合口径, 不算实质回执,
  心跳实质分号照规矩; 带实质的心跳照拦。
- 脑登记待 embedding; 判定 2026-12-25 随协同通讯对账。
- 通话 OFF_RESERVED 不动; 零 D1、零新凭证、不发信不 push。
本线已空, 可立刻补位。
