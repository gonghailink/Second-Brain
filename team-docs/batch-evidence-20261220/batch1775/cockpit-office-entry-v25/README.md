# 驾驶舱办公入口 v25 · 五卡对照面样机（batch1775）

判定**五卡对照面样机过 / flaw 未闭合 / 未部署**，
测试 **14/14 过**（本席实跑 unittest），凭证扫描 0
真命中（唯一命中为带入的 guard 禁用词正则本身）。
承 batch1772 v24 CMD005 等待面口径——开工时 v24
代码未落盘，口径照 CMD202612210005 原文与
batch1765 格式拦截 v8 候选包施工，不冒充已读 v24。

## 新事
CMD005（2026-12-21T00:23:51+08:00，接上，reply
LIUDI202612210002，1,019B）：白天两兄弟头像一直
显示带队内容是主席亲自施工，夜里照白天不退派单
补位；格式拦截 v8 心跳对齐候选包入仓
team-docs/commander-20261221/comms-format-guard-v8/
提交 1acf2270 整包 9 件自测 26/26，
production_decision=false 未换生产流水；回执三数
v7 哈希 31b23c93 / 自测 14-14 / 首封经对齐通道
校验信件 id，未装写待装。本版把等待面扩成五卡
对照面：期望表从出站信 CMD111/001/003/005 原文
派生，实况表扫真账本 LIUDI 信逐卡 diff——
W1 CMD111 三件 / W2 格式 v6 装席 / W3 首封流水
（承 v22 逐项机检）/ W4 唤醒 v9 三数
abcb81dd+13/13+冷档60 / W5 格式 v8 三数
31b23c93+14/14+首封 id（只认 CMD005 后回执，
此前同信号不算）。强信号互斥防串卡
（W2/W4/W5 哈希自测各异），一封合法覆盖多卡
（v22 口径），心跳永不算回执，明标待装判
pass_with_flaw 缺口不闭合。头像恢复格承 v23
并排，discrepancy 未闭合照记。

## 真跑（2026-12-21 00:25:33+08:00，只读真账本）
verdict=five_card_flaw_open，CMD005 出处
fields_ok/signals_ok 全对（1,019B）：
- W1 pass_with_flaw（等 31.7 分 knock_due）；
- W2 pass_with_flaw（等 23.4 分），
  format_v6_install_effective=true；
- W3 arrived_incomplete，missing=[flow_first_sent]，
  流水首封仍待窗口；
- W4 waiting（等 12.7 分 knock_due），三项全缺；
- W5 waiting（等 1.7 分 waiting），三项全缺，
  v8 回执未到不冒充已装。
强信号覆盖 LIUDI002→W2 一卡，无串卡；头像格
waiting_avatar_recovery arrived=false。
all_five_pass=false，flaw_open=true。

施工中抓出：CMD005 原文自测写作 14-14 非 14/14，
出处信号照原文修正后对平。

## 实物
- `cockpit_entry_v25.py` 9,455B `fae2f855…`
- `test_cockpit_entry_v25.py` 6,993B `c6d4c726…`，
  14/14（出处/缺信点名/W1W2 flaw/W3 缺项/W4W5
  waiting/W5 回执 pass/待装 flaw/CMD005 前排除/
  W4 pass/强信号不串卡/心跳不算/等待分级/
  真账本面/源码无凭证）
- `demo-output.json` 5,218B `8203f45d…`
  （真账本只读实跑）
- v23 及链原样带入哈希对平：v23 7,015B
  `d9f439f5…`、v22 8,625B `6a7a2a79…`、
  send_flow 17,488B `99068462…` 等
  （v8–v21+guard+wake 同 batch1772 包）

## 边界
真账本只读，sim 只写单测临时目录；不发信不
push、不部署、零 D1、零新凭证。对照面是本地
样机派生面，不等于母舰驾驶舱生产接线；机检
到达不等于验收，须指挥官亲读销账。W3 流水
首封、W4 唤醒三数、W5 v8 三数、头像恢复四件
flaw 未闭合前不冒充两席全同装。信到即醒生产段
（F3）、驾驶舱接线、签名按 batch682 序列与
保留域；判定 2026-12-25；脑登记待 embedding。
通话 OFF_RESERVED，聊天 polling_2min，
realtime_claim=false 不冒充真实时。
本线已空，可立刻补位。
