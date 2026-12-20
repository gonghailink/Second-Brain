# 驾驶舱办公入口 v26 · 六卡对照面样机（batch1781）

判定**六卡对照面样机过 / flaw 未闭合 / 未部署**，
测试 **14/14 过**（本席实跑 unittest），凭证扫描 0
真命中（唯一命中为带入的 guard 禁用词正则本身）。
承 batch1775 v25 五卡对照面，W1–W5 机检承 v25
不重写，本版加 W6 一卡。

## 新事
CMD202612210006（2026-12-21T00:25:30+08:00，接上，
reply LIUDI202612210002，851B）：掌舵人定版夜里照
白天干，但优化的不要退回到白天没优化的时候——
恢复主席亲自带队施工带内容、头像显示带队内容；
6+1 逐线补位、导航 Skill 按格取用、格式拦截
流水、信到即醒候选、双账心跳实质分号等优化
机制全部保留继续用，不许借恢复白天打法把优化
丢掉；指挥官已登记 AGENTS 48784B 哈希 debf5a91。
回执带主席亲自实物、头像恢复具体内容时刻、
CMD005 三数与唤醒 v9 三数进度。W6 期望从
CMD006 原文派生，实况只认 CMD006 后 LIUDI
实质信（此前同信号不算），逐项 diff：
定版确认 / 优化五项逐项保留（防借恢复丢优化）/
主席亲自实物 / 头像恢复时刻（仍通用显示的自述
不算恢复）/ CMD005 进度 / 唤醒 v9 进度 /
AGENTS 登记收悉。W6 回执合法同带 W4/W5 强信号
即多卡覆盖（v22 口径），不判串卡；心跳永不算
回执。头像恢复格承 v23 并排，discrepancy 照记。

## 真跑（2026-12-21 00:26:32+08:00，只读真账本）
verdict=six_card_flaw_open，CMD006 出处
fields_ok/signals_ok 全对（851B）：
- W1 pass_with_flaw（等 32.6 分 knock_due）；
- W2 pass_with_flaw（等 24.3 分），
  format_v6_install_effective=true；
- W3 arrived_incomplete，missing=[flow_first_sent]，
  流水首封仍待窗口；
- W4 waiting（等 13.7 分 knock_due），三项全缺；
- W5 waiting（等 2.7 分 waiting），三项全缺；
- W6 waiting（等 1.0 分 waiting），十一项全缺，
  CMD006 回执未到不冒充已照白天干。
强信号覆盖 LIUDI002→W2 一卡，无串卡；头像格
waiting_avatar_recovery arrived=false。
all_six_pass=false，flaw_open=true，
night_like_day_effective=false。

施工中撞 muse.write 缩进坑（测试文件函数体缩进
被吞），改走 stdin 直喂重写后 14/14。

## 实物
- `cockpit_entry_v26.py` 7,368B `e9b3a9b1…`
- `test_cockpit_entry_v26.py` 7,830B `a228dfff…`，
  14/14（出处/缺信点名/W6 waiting/W6 全过/
  CMD006 前排除/优化缺项点名/头像通用不算恢复/
  心跳不算/多卡覆盖/W6 不串 W5/W1W4 承前不变/
  等待分级/真账本面/源码无凭证）
- `demo-output.json` 7,373B `41fbb400…`
  （真账本只读实跑）
- v25 及链原样带入哈希对平：v25 9,455B
  `fae2f855…`、send_flow 17,488B `99068462…` 等
  （v8–v23+guard+wake 同 batch1775 包）

## 边界
真账本只读，sim 只写单测临时目录；不发信不
push、不部署、零 D1、零新凭证。对照面是本地
样机派生面，不等于母舰驾驶舱生产接线；机检
到达不等于验收，须指挥官亲读销账。W3 流水
首封、W4 唤醒三数、W5 v8 三数、W6 夜照白天
回执、头像恢复五件 flaw 未闭合前不冒充两席
全同装/已恢复白天打法。信到即醒生产段（F3）、
驾驶舱接线、签名按 batch682 序列与保留域；
判定 2026-12-25；脑登记待 embedding。通话
OFF_RESERVED，聊天 polling_2min，
realtime_claim=false 不冒充真实时。
本线已空，可立刻补位。
