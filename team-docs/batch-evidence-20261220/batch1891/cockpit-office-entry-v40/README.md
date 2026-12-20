# 驾驶舱办公入口 v40 · 装席回执面 v2 样机（batch1891）

判定**装席回执面 v2 样机过 / 装席回执未到
flaw 未闭合 / 未部署**，测试 **7/7 过**
（本席实跑 unittest），凭证扫描 0 真命中。
承 batch1879 v39 真账本对照面 v2（diff
matched 0 / partial 0 / missing_all 5，CMD007
已等 13.1 分 knock_due，CMD008 敲门实存）；
本面把回执收件做成 v2 队列面，实况源接
对照面 v2，只报队列与排除，不改判不翻旗。

## 回执面 v2 口径（写死防冒充）
- 只认 CMD007（00:31:17）之后 LIUDI 回执/交付
  入队；排除逐封点名理由：心跳、令前信（不算
  装席回执）、指挥官令、CMD008 敲门信、非
  回执/交付开关词。排除不等于未开工。
- 入队逐封走 v32 classify_install，逐卡取
  最优态并点名 from_letter；不拼凑：三卡
  complete 须同封，跨封拼齐单列
  flaw=complete_across_receipts 照记。
- 声称已装但三数缺项判 partial 逐项点名，
  明写未装/待装判 still_pending_install，
  均不清项；心跳/敲门永不算回执。
- 对照面 v2 diff、验收闸、敲门实存原样带入；
  队列齐也只待指挥官亲读验收销账，生效旗
  只在真账本销账信实存后翻。

## 真跑（2026-12-21 00:48:03+08:00，只读真账本）
verdict=waiting_install_receipt_flaw_open；
当日 mesh 11 件，CMD007 已等 16.8 分钟
knock_due，receipt_queue=[]，排除 11 封逐封
点名（指挥官令 7、心跳 1、令前信 2、敲门
CMD008 1）；对照 diff matched 0 / partial 0 /
missing_all 5，验收闸 refused/
not_arrived_no_prejudge 三卡点名，
closure_letter_id=null，四生效旗全 false。
回执未到不冒充已装席，也不等于未开工。

## 实物
- `cockpit_entry_v40.py` 5,740B `9ef234ea…`
- `test_cockpit_entry_v40.py` 4,032B `21283a0f…`，7/7
  （空队排除点名/同封齐/partial 点名/令后待装
  不清项/跨封 flaw/真账本面/源码无凭证）
- `demo-output.json` 4,758B `c39ecad9…`
  （真账本只读实跑）
- v39 及链原样带入哈希对平：v39 5,488B
  `b8007d29…`、send_flow 17,488B `99068462…` 等，
  本包共 43 件（含本 README；与 v39 包 diff 仅
  新增 v40 代码+测试、demo 刷新、README 更新，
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
