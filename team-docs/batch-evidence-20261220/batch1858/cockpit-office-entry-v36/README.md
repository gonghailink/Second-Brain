# 驾驶舱办公入口 v36 · 装席回执面样机（batch1858）

判定**装席回执面样机过 / 装席回执未到 flaw 未闭合 / 未部署**，
测试 **7/7 过**（本席实跑 unittest），凭证扫描 0 真命中
（唯一命中为带入的 guard 凭证形态正则本身）。
承 batch1845 v35 真账本对照面（diff matched 0 /
partial 0 / missing_all 5）；本面补回执到达之后的一格：
CMD007 后装席回执收件队列逐封分类 + 逐卡最优态汇总。

## 回执面口径（写死防冒充）
- 只认 CMD007（00:31:17）之后 LIUDI 回执/交付入队；
  LIUDI003 令前待装照记不入队，心跳永不入队。
- 逐封走 v32 classify_install；逐卡取最优态
  （complete > partial > still_pending > ambiguous >
  not_covered），哪封供的最优逐卡点名 from_letter。
- 不拼凑：三卡 complete 须同封才判
  install_receipt_complete_pending_commander_read；
  跨封拼齐单列 complete_across_receipts_pending_
  commander_read，不冒充同封齐。
- 对照面 diff 原样带入，回执面不改判不翻旗；
  三卡齐也只待指挥官亲读验收销账，生效旗不翻。
- 等待分级 waiting<10 / knock_due<40 / report_due
  只作面标，不发信不敲人。

## 真跑（2026-12-21 00:38:18+08:00，只读真账本）
verdict=waiting_install_receipt_flaw_open；CMD007 已等
7.0 分钟 waiting，receipt_queue=[]，三卡 best 均
no_receipt、缺项各四项全点名，same_letter_complete=[]
across_complete=false；对照 contrast_flaw_open，
diff matched 0 / partial 0 / missing_all 5，
closure_letter_id=null，四生效旗全 false。
回执未到不冒充已装席，也不等于未开工。

## 实物
- `cockpit_entry_v36.py` 4,858B `b3a3b683…`
- `test_cockpit_entry_v36.py` 4,052B `dd88e51a…`，7/7
  （空队等待/令前与心跳排除/同封齐/跨封拼齐单列/
  partial 缺项点名/真账本面/源码无凭证）
- `demo-output.json` 1,581B `465c2edf…`（真账本只读实跑）
- v35 及链原样带入哈希对平：v35 6,909B `2df5065f…`、
  send_flow 17,488B `99068462…` 等，本包共 35 件
  （含本 README；与 v35 包 diff 仅新增 v36 代码+测试、
  demo 刷新，其余逐件一致）

## 边界
真账本只读，不发信不 push、不部署、零 D1、零新凭证；
本地样机派生面不等于母舰驾驶舱生产接线。装席回执
三数实数、流水首封、CMD006 专属回执、头像恢复亲眼
实证未到前，不冒充两席同装生效/已恢复白天打法。
判定 2026-12-25；脑登记待 embedding。
通话 OFF_RESERVED，聊天 polling_2min，
realtime_claim=false。本线已空，可立刻补位。
