# 格式拦截 v26 · 定版包草案面样机 v3（batch1935）

判定：**草案面 v3 样机过 / 真账本两案草案均
blocked_pending_receipts 判待补，不冒充定版/装席/
同装生效**，测试 **277/277 过**（本席实跑 unittest
discover：v7 14 + v8 12 + v9 13 + v10–v26 各 14），
凭证扫描 0 真命中（唯一命中为拦截器凭证形态正则本身）。

承 batch1918 v25 真账本对照面 v2（263/263）。v19 草案
v2 的闸吃 v18 全账本对照（令前待装判 pending_install）；
本版新格＝定版包草案 v3：草案闸改吃 v25 队列口径
对照，期望表扩到出站六令（含 CMD008/009 两敲）。

## 实物（整包 45 件）

- `comms_format_guard_v26.py` 11,177B `6de8e8cd…`（草案面 v3，本版新）
- `test_comms_format_guard_v26.py` 6,655B `0fa98d45…`，14/14
  （令前待装 blocked 点名/敲门只清出站行/缺令 blocked/
  单件 blocked/跨封 ready 待销账/同封齐验收闸 matched/
  销账实存 closed_by_letter/两案不预判/回执前裁决拒/
  指挥官裁决被选/非指挥官裁决拒/v19 对账严闸为准/
  now 必注入+execute 拒/文件角色+哈希确定+源码无凭证）
- `manifest.json` 7,342B `9e32ba82…`（42 件逐件字节+sha256
  实算，增 `final_pack_draft_surface_v3` 标，
  alignment_decision 仍 null）
- `demo-output.json` 2,539B `3d668888…`（真账本只读实跑）
- v5/v7–v25 代码与测试、INSTALL.md 原样带入 40 件，
  diff 对平 drift=[]（仅 manifest/demo/README 本版更新
  + v26 两件新增）

## 草案口径（写死防冒充）

- 闸只认 v25 队列口径行：出站六令 + guard_v8/wake_v9/
  cmd006 三回执行全 matched 才 draft_ready；令前待装
  照记在队列面判 missing_all，草案恒
  blocked_pending_receipts 逐行点名 diff 与 missing。
- 敲门信（CMD008/009）只清出站行，永不清回执行；
  心跳永不算回执。
- 与 v19 草案（v18 口径）并排对账 cross_check_v19：
  两闸不一致逐案点名成因
  queue_calibre_stricter_before_order，严闸（v26）为准，
  不许挑松的闸交差；口径差不冒充冲突。
- 验收闸行与销账行只照记：同封三卡齐仍只到
  draft_ready_pending_closure，销账信实存标
  draft_ready_closed_by_letter，草案永不翻 effective。
- 对齐两案并排、recommendation 恒 None 不预判；裁决
  只认指挥官且回执未对平前不受理；被选案只到
  ready_for_commander_review，永不自接生产。
- 文件表逐件实算、draft_hash 确定性；now 显式注入；
  production_decision=false，execute/enable 恒拒。

## 真跑（2026-12-21 01:00:30+08:00，只读真账本）

git archive 取 origin/main `fec2ec6f` 当日 mesh 13 封
（CMD 9/LIUDI 4，含新到心跳 LIUDI202612210004
00:43:22 自述 CMD006/CMD007 待办理）只读：

- verdict=待补，effective=false，chain_ok=true；
  对照 contrast_flaw_open，diff matched 6（出站六令）/
  missing_all 5，queue_ids=[]，
  sim_stage_contrast=S1_pending_before_order。
- 两案 draft_status 均 blocked_pending_receipts，problems
  逐行点名 guard_v8/wake_v9/cmd006 missing_all
  （no_receipt_after_order）；draft_hash 两案
  `3e3cd519…`/`0206bdd9…`。
- cross_check_v18 三行成因全
  before_install_order_excluded_in_queue；
  cross_check_v19=[]（两闸同判待补，无口径分歧）；
  unexpected 心跳 2 封、敲门 2 封非回执、非装席销账
  CMD004→LIUDI002。

CMD007 装席回执仍待，草案面过不冒充真回执到齐，
也不等于未开工。

## 边界

样机未入账本、未发信，入仓发信由指挥官亲手走流水；
现行生产仍 v6 流水（99068462/34/34），回滚留 v6，
唤醒仍 2 分钟轮询不冒充真实时；夜里照白天干、优化
不回退照记，头像恢复自述待亲眼实证；脑登记待
embedding，判定 2026-12-25；通话 OFF_RESERVED，
零 D1、零新凭证、不发信不 push。本线已空，可立刻补位。
