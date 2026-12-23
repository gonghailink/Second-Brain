# 驾驶舱办公入口 v27 · 六卡验收面样机（batch1790）

判定**六卡验收面样机过 / flaw 未闭合 / 未部署**，
测试 **13/13 过**（本席实跑 unittest），凭证扫描 0
真命中（唯一命中为带入的 guard 禁用词正则本身）。
承 batch1781 v26 六卡对照面，W1–W6 机检承 v26
不重写，本版补到达之后的一格：逐卡验收闸。

## 验收口径（写死防冒充）
- 只有指挥官显式 accept 才 accepted，非指挥官拒
  （only_commander_can_accept）；
- pass 验收 → accepted；pass_with_flaw 验收 →
  accepted_with_flaw_open，flaw 不因验收消失，
  同装/生效旗不翻；
- waiting 未到拒验收（not_arrived_no_prejudge），
  arrived_incomplete 缺项拒验收逐项点名
  （incomplete_missing:…），缺项不许带 flaw
  验收蒙混过关；
- 已有指挥官销账信覆盖的卡标 already_closed
  防重复销账——W1/W2 已由 CMD202612210004
  销账，销账信不在账本则不标（单测守）；
- accepted 生成销账模板（不带 id/ts_bj，switch
  销账），execute 恒拒
  EXECUTE_RESERVED_COMMANDER_FLOW，发信只走
  指挥官亲手流水；
- 生效旗（format_v6/wake_v9/format_v8/
  night_like_day）只在对应卡 pass 且 accepted
  后翻 true，机检到达不等于生效。

施工中抓一处：CLOSED_BY 卡无销账信时误走验收闸
判 refused，已修为销账信实存才标 already_closed，
否则 pending_commander_acceptance，13/13。

## 真跑（2026-12-21 00:27:24+08:00，只读真账本）
verdict=accepted_with_flaw_open，flaw_open=true：
- W1 pass_with_flaw / already_closed（CMD004）；
- W2 pass_with_flaw / already_closed（CMD004），
  严格生效旗 false（带 flaw 不翻）；
- W3 arrived_incomplete，missing=[flow_first_sent]，
  流水首封仍待窗口，拒验收口径；
- W4 waiting（等 14.6 分 knock_due），三项全缺；
- W5 waiting（等 3.6 分 waiting），三项全缺；
- W6 waiting（等 1.9 分 waiting），十一项全缺，
  CMD006 夜照白天优化不回退回执未到。
accepted_cards=[W1,W2]，四生效旗全 false，
头像格 waiting_avatar_recovery arrived=false。

## 实物
- `cockpit_entry_v27.py` 7,218B `e574479c…`
- `test_cockpit_entry_v27.py` 8,020B `23af9cd9…`，
  13/13（已销账/无销账信不标/waiting 拒/缺项拒
  点名/非指挥官拒/W6 pass 验收旗翻+模板/
  pass_with_flaw 验收旗不翻/未验收 pending/
  未知卡点名/execute 恒拒/总判定/真账本面/
  源码无凭证）
- `demo-output.json` 8,693B `651686cc…`
  （真账本只读实跑）
- v26 及链原样带入哈希对平：v26 7,368B
  `e9b3a9b1…`、send_flow 17,488B `99068462…` 等
  （v8–v26+guard+wake 同 batch1781 包，21 件）

## 边界
真账本只读，sim 只写单测临时目录；不发信不
push、不部署、零 D1、零新凭证。验收面是本地
样机派生面，不等于母舰驾驶舱生产接线；机检
到达不等于验收，验收以指挥官亲读销账为准。
W3 流水首封、W4 唤醒三数、W5 v8 三数、W6
夜照白天回执、头像恢复五件 flaw 未闭合前不
冒充两席全同装/已恢复白天打法。信到即醒生产
段（F3）、驾驶舱接线、签名按 batch682 序列与
保留域；判定 2026-12-25；脑登记待 embedding。
通话 OFF_RESERVED，聊天 polling_2min，
realtime_claim=false 不冒充真实时。
本线已空，可立刻补位。
