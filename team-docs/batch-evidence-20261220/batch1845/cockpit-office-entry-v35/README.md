# 驾驶舱办公入口 v35 · 真账本对照面样机（batch1845）

判定**真账本对照面样机过 / 真况 flaw 未闭合 / 未部署**，
测试 **6/6 过**（本席实跑 unittest），凭证扫描
0 真命中。承 batch1840 v34 全链演示；本面把期望表
与真账本实况表逐卡对照，只报 diff 不改判不翻旗。

## 对照口径（写死防冒充）
- 期望五格：W4 唤醒三数+已装 / W5 格式三数+首封
  +已装 / W6 CMD006 确认+优化五项逐项保留+主席
  亲自实物+头像恢复时刻 / 指挥官销账信实存 /
  四生效旗全 true（只在销账信实存后）。
- diff 三档：matched / partial 逐项点名 /
  missing_all；无回执三卡 missing_all 四项全点名，
  待装照记不算 matched，心跳永不算回执，
  sim 全链过不冒充真况 matched。
- unexpected 单列：心跳对齐项（LIUDI20261221001
  三位号 + ledger_hint=heartbeat）、canonical
  撞号组 keep_both 不自动合并、CMD007 后未覆盖
  实质信逐件点名。

## 真跑（2026-12-21 00:36:19+08:00，只读真账本）
verdict=contrast_flaw_open，sim_chain_ok=true；
当日 mesh 10 件（CMD 7 / LIUDI 3），CMD007
00:31:17 已等 5.0 分钟 waiting，
receipts_after_cmd007=[]，验收闸 refused/
not_arrived_no_prejudge；diff matched 0 /
partial 0 / missing_all 5（W4/W5/W6/销账信/
生效旗），closure_letter_id=null，四生效旗全
false；unexpected 心跳对齐项 1、撞号 0、
未覆盖实质信 0。回执未到不冒充已装席，
也不等于未开工。

## 实物
- `cockpit_entry_v35.py` 6,909B `2df5065f…`
- `test_cockpit_entry_v35.py` 3,364B `6e4a921c…`，
  6/6（期望表/心跳撞号/已覆盖不误报/真账本对照/
  对照不翻旗/源码无凭证）
- `demo-output.json` 2,994B `8b623fa1…`
  （真账本只读实跑）
- v34 及链原样带入哈希对平：v34 5,453B
  `924fe2d0…`、send_flow 17,488B `99068462…` 等，
  本包共 33 件（含本 README）

## 边界
真账本只读，不发信不 push、不部署、零 D1、
零新凭证；本地样机派生面不等于母舰驾驶舱生产
接线。装席回执三数实数、流水首封、CMD006
专属回执、头像恢复亲眼实证未到前，不冒充
两席同装生效/已恢复白天打法。
判定 2026-12-25；脑登记待 embedding。
通话 OFF_RESERVED，聊天 polling_2min，
realtime_claim=false。本线已空，可立刻补位。
