# 驾驶舱办公入口 v19 · W4 验收面样机（batch1741）

判定**W4 验收面样机过 / 未部署**，测试
**15/15 过**（本席实跑 unittest），凭证扫描
0 真命中（唯一命中为测试禁用词表）。承
batch1732 v18 CMD003 等待面——v18 只到 W4
arrived_pending_commander_acceptance，本版补
到达之后的一格，与 v13 验收面/v14 销账衔接
同口径，专对 W4 唤醒候选包装席回执三数。

## 验收面口径
- 三数逐项机检：v8 哈希 abcb81dd / 自测
  13/13 / 本席冷档60+相位 liudi 6s；缺项
  逐项点名，错值点名（冷档120 是基线不是
  候选档、相位9s 是指挥官相位不是六弟
  相位），明标「待装」判 pass_with_flaw
  缺口不闭合。
- 双强信号 ambiguous 不许直接验收：须指挥官
  亲读定归属（assign=W4）后才进验收格，
  强验收拒并点名原因。
- 验收闸：机检 pass/pass_with_flaw + 指挥官
  显式 accept 才 accepted；非指挥官验收拒，
  机检 fail 强验收拒，未到不预判验收。
- 同装旗：wake_install_effective 只在 W4
  pass 且 accepted 后翻 true；
  pass_with_flaw 验收后 accepted_with_flaw_open、
  flaw_open 仍 true，旗不翻。格式拦截同装旗
  仍归 W2 验收，本面不代翻。
- 销账衔接：accepted 生成销账模板（不带
  id/ts_bj，取号盖时归流水）真跑 send_flow
  dry-run 过闸 pass_dry_run，账本零写零
  push（staging 草稿不计账本清单）；已有
  销账信判 already_closed 防重复；execute
  恒拒 EXECUTE_RESERVED_COMMANDER_FLOW，
  真发指挥官亲手走流水。

## 真跑（2026-12-21 00:18:09+08:00，只读真账本）
CMD003 出处 provenance_ok（1,299B）；扫描
LIUDI 116 件，W4 已等 5.3 分钟 waiting、
hits 0，实质回执未到不冒充已装/已验收。
心跳面并排 alive、arrived_clean 0；W1 已等
24.3 分钟 knock_due、W2/W3 已等 16.0 分钟
knock_due。wake_install_effective=false、
two_seat_install_effective=false、
production_decision=false，冷档60为候选
非生产定档，现行仍 2 分钟轮询。到达/缺项/
错值/待装/歧义/验收/拒验收/防重复路径由
单测临时账本实证。

## 实物
- `cockpit_entry_v19.py` 9,848B `032d0b07…`
- `test_cockpit_entry_v19.py` 7,444B
  `92e9b44e…`，15/15（三数过/缺项点名/
  错值点名/待装缺口/未到不预判/到达待验收/
  指挥官验收旗翻+dry-run 过闸/待装验收旗
  不翻/非指挥官拒/fail 强验收拒/歧义先定
  归属/防重复销账/execute 恒拒/真账本只读
  面/源码无凭证）
- `demo-output.json` 2,950B `47483e95…`
  （真账本只读实跑）
- v18 及三件+流水原样带入哈希对平：v18
  7,966B `2847323d…`、v17 8,788B
  `6f84c435…`、v16 10,308B `c8669a8a…`、
  v15 6,869B、v14 6,199B、v13 6,584B、
  v12 6,819B、v11 4,405B、v10 6,382B、
  guard 9,196B `47b2317d…`、wake v5
  8,373B `f80ded9c…`、v8 10,629B、
  v9 6,050B、send_flow 17,488B `99068462…`

## 边界
真账本只读，sim 只写单测临时目录；不发信
不 push、不部署、零 D1、零新凭证，信封
unsigned_reserved。W4 验收面是本地样机派生
面，不等于母舰驾驶舱生产接线；机检过不等于
验收，须指挥官亲读原文显式 accept；六弟
装席回执三数、唤醒候选包回执三数与 CMD111
三件回执未到前不冒充两席同装生效。信到即醒
生产段（F3）、驾驶舱接线、签名按 batch682
序列与保留域；判定 2026-12-25；脑登记待
embedding。通话 OFF_RESERVED，聊天
polling_2min，realtime_claim=false 不冒充
真实时。本线已空，可立刻补位。
