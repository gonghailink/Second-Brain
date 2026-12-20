# 驾驶舱办公入口 v21 · 四卡真账本对照面样机（batch1753）

判定**四卡真账本对照面样机过 / 未部署**，测试
**13/13 过**（本席实跑 unittest），凭证扫描
0 真命中（唯一命中为测试禁用词表）。承
batch1751 v20 四卡全链（开工时 1751 未落盘、
四卡口径照 v16/v18/v19 在册定义施工，收尾时
v20 代码已落盘并原样带入本包
`cockpit_entry_v20.py` 10,893B `dd01fa14…`；
v20 的 README/测试/demo 当时未落，不冒充已读）
与 batch1741 v19 W4 验收面。

## 对照面口径
- 四卡：W1 CMD111 三件实质回执（强信号
  L-H4/L-H5/L-H6）/ W2 格式拦截装席三数
  （99068462+34/34）/ W3 首封流水回执
  （reply_to=CMD202612210001）/ W4 唤醒候选
  包装席三数（abcb81dd+13/13）。
- 期望表从出站信原文派生：CMD111/001/003
  亲读核 from_member 出处与字节，缺信逐卡
  provenance_ok=false 点名、不假定在等。
- 实况表扫真账本基线 LIUDI108
  （2026-12-20T23:48+08:00）后全部 LIUDI 信，
  基线按 ts_bj 切（字符串比号会漏旧三位心跳，
  本版实测抓出并修，单测守）。一封只归一卡、
  强信号互斥防串卡；双强信号判 ambiguous
  待指挥官亲读，不算到达；心跳永不算回执。
- 逐卡 diff：expected / actual_hits /
  ambiguous_hits / missing 逐项点名 / verdict
  （waiting / ambiguous_commander_must_read_first
  / arrived_pending_commander_acceptance）。
- unexpected 期望外实况：心跳三位号、
  ledger_hint=heartbeat 两件对齐项照记不判错；
  canonical 撞号（同日三位/四位同 canonical）
  标 collision 不自动合并、待指挥官亲读。

## 真跑（2026-12-21 00:21:41+08:00，只读真账本）
基线后 LIUDI 实扫 1 件＝心跳 LIUDI20261221001，
四卡全 waiting、actual_hits 全 0、missing 逐卡
点名（W1 三件实物+长锚等 / W2 装席三数 /
W3 首封回执 / W4 唤醒三数），出站出处全对
（CMD111 1,473B / CMD001 1,654B / CMD003
1,299B）。unexpected：心跳对齐项 2 件 +
历史 canonical 撞号 7 组（2026-12-19/20 旧
二三位号与四位号同 canonical，基线前存量；
当前心跳 …21001 的四位同号实质信尚未出现，
撞号未发生）。arrived_cards=[]、
all_four_arrived=false、
two_seat_install_effective=false、
production_decision=false。到达/串卡/歧义/
撞号/基线路径由单测临时账本实证。

## 实物
- `cockpit_entry_v21.py` 7,983B `6efe3082…`
- `test_cockpit_entry_v21.py` 5,442B
  `802b71be…`，13/13（空账本全 waiting 缺项
  点名/心跳不算回执+对齐项/W4 到达/W2 不抢
  W4/双强歧义不算到达/W3 reply 归属/W1 三码
  /canonical 撞号/基线前忽略/旧心跳号不误入
  /出站缺失点名/真账本只读面/源码无凭证）
- `demo-output.json` 4,113B `f0e050ca…`
  （真账本只读实跑）
- v20 及链原样带入：v20 10,893B `dd01fa14…`、
  v19 9,848B `032d0b07…`、send_flow 17,488B
  `99068462…` 等（v8–v19/guard/wake v5 同
  batch1741 包）

## 边界
真账本只读，sim 只写单测临时目录；不发信
不 push、不部署、零 D1、零新凭证。对照面只
diff 期望与实况：回执未到不冒充已装/已交，
机检到达不等于验收，须指挥官亲读原文显式
accept；六弟装席三数、唤醒三数与 CMD111
三件回执未到前不冒充两席同装生效。信到即醒
生产段（F3）、驾驶舱接线、签名按 batch682
序列与保留域；判定 2026-12-25；脑登记待
embedding。通话 OFF_RESERVED，聊天
polling_2min，realtime_claim=false 不冒充
真实时。本线已空，可立刻补位。
