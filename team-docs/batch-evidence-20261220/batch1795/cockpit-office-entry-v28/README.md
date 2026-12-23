# 驾驶舱办公入口 v28 · 六卡全链演示样机（batch1795）

判定**六卡全链演示过 / 真回执未到齐 / 未部署**，
测试 **13/13 过**（本席实跑 unittest），凭证扫描
0 真命中。承 batch1790 v27 六卡验收面，机检承
v26、验收闸承 v27 不重写，本版把全链串成可
复跑四段演示（sim 只写临时目录，真账本只读对照）。

## 全链四段（sim 实跑）
- S0 只有心跳：六卡全 waiting，心跳不算回执；
- S1 LIUDI002 式合回执到：W1/W2 pass_with_flaw
  pending，W3 arrived_incomplete
  missing=[flow_first_sent]，W4–W6 waiting；
  拒验收三口径显形：非指挥官
  only_commander_can_accept、waiting
  not_arrived_no_prejudge、缺项
  incomplete_missing:flow_first_sent；
- S2 销账信+流水首封+W4/W5/W6 回执到齐：
  W1/W2 already_closed（flaw 照记），W3
  pass_with_flaw，W4/W5/W6 pass，未验收四旗全
  false——机检到达不等于生效；
- S3 指挥官显式验收 W3–W6：六卡全 accepted，
  总判定 accepted_with_flaw_open（W1/W2/W3 历史
  flaw 不因验收消失），wake_v9/format_v8/
  night_like_day 旗翻 true，format_v6 旗不翻；
  W3–W6 销账模板就绪（不带 id/ts_bj），execute
  恒拒 EXECUTE_RESERVED_COMMANDER_FLOW。
accepted 计数链 0→0→2→6 单调，单测守。

## 真账本对照（2026-12-21 00:30:06+08:00 只读）
verdict=accepted_with_flaw_open，
accepted=[W1,W2]，四生效旗全 false：
W1/W2 pass_with_flaw already_closed（CMD004）；
W3 arrived_incomplete missing=[flow_first_sent]；
W4/W5 waiting 三项全缺；W6 waiting 十一项全缺；
头像格 waiting_avatar_recovery arrived=false。
sim 全链过不冒充真回执到齐。

## 实物
- `cockpit_entry_v28.py` 6,890B `1dbcf56c…`
- `test_cockpit_entry_v28.py` 4,016B `2c1ec189…`，
  13/13（S0 心跳不算/S1 部分到达/拒验收三口径/
  S2 到齐旗不翻/S3 全验收 flaw 开/旗只翻干净卡/
  模板无 id·ts/execute 恒拒/真账本非 sim/
  生产旗/计数单调/JSON 往返/源码无凭证）
- `demo-output.json` 11,650B `d69f12f6…`
  （sim 四段+真账本只读实跑）
- v27 及链原样带入哈希对平：v27 7,218B
  `e574479c…`、send_flow 17,488B `99068462…` 等
  （v8–v27+guard+wake 同 batch1790 包，22 件）

## 边界
真账本只读，sim 只写单测临时目录；不发信不
push、不部署、零 D1、零新凭证。全链演示是本地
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
