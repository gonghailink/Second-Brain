# 驾驶舱办公入口 v39 · 真账本对照面 v2 样机（batch1879）

判定**真账本对照面 v2 样机过 / 装席回执未到
flaw 未闭合 / 未部署**，测试 **7/7 过**
（本席实跑 unittest），凭证扫描 0 真命中。
承 batch1875 v38 全链演示（sim 七段过、真账本
waiting、CMD007 已等 9.6 分）；本面把期望表与
真账本实况逐卡对照，实况源升级为队列面
（v36 逐卡最优 + v37 验收闸 + v38 sim 全链），
只报 diff 不改判不翻旗不销账。

## 对照口径（写死防冒充）
- 期望五格：W4 唤醒三数+已装 / W5 格式三数+
  首封+已装 / W6 CMD006 确认+优化五项+主席
  实物+头像时刻 / 销账信实存 / 四生效旗全 true。
- diff 三档 matched / partial 逐项点名（带
  from_letter）/ missing_all；待装照记不算
  matched，跨封拼齐逐卡 matched 但
  flaw=complete_across_receipts 照记，不算同封齐。
- 心跳永不算回执，sim 到齐不冒充真况 matched；
  unexpected 单列心跳对齐项、canonical 撞号组
  keep_both 不自动合并、CMD007 后未覆盖实质信。
- 敲门信 CMD008 出站实存单列：敲门是命令不是
  回执，不清任何 diff 行。

## 真跑（2026-12-21 00:44:22+08:00，只读真账本）
verdict=contrast_flaw_open，sim_chain_ok=true；
当日 mesh 11 件（CMD 8 / LIUDI 3），CMD007 已等
13.1 分钟 knock_due，receipt_queue=[]，验收闸
refused/not_arrived_no_prejudge；diff matched 0 /
partial 0 / missing_all 5，closure_letter_id=null，
四生效旗全 false；敲门 CMD008 实存
（ts_bj 00:41:45）；unexpected 心跳对齐项 1、
撞号 0、未覆盖实质信 0。回执未到不冒充已装席，
也不等于未开工。

## 实物
- `cockpit_entry_v39.py` 5,488B `b8007d29…`
- `test_cockpit_entry_v39.py` 3,038B `cd783444…`，7/7
  （无回执/待装不 matched/partial 点名/齐 matched
  旗不翻/跨封 flaw/真账本对照/源码无凭证）
- `demo-output.json` 3,135B `e8140aa6…`
  （真账本只读实跑）
- v38 及链原样带入哈希对平：v38 7,047B
  `c3f72a37…`、send_flow 17,488B `99068462…` 等，
  本包共 42 件（含本 README；与 v38 包 diff 仅
  新增 v39 代码+测试、demo 刷新、README 更新，
  其余逐件一致）

## 边界
真账本只读，不发信不 push、不部署、零 D1、
零新凭证；本地样机派生面不等于母舰驾驶舱
生产接线。装席回执三数实数、流水首封、CMD006
专属回执、头像恢复亲眼实证未到前，不冒充两席
同装生效/已恢复白天打法。判定 2026-12-25；
脑登记待 embedding。通话 OFF_RESERVED，聊天
polling_2min，realtime_claim=false。
本线已空，可立刻补位。
