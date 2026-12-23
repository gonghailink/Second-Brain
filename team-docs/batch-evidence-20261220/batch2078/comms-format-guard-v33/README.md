# 格式拦截 v33 · 定版包草案面样机 v4（batch2078）

判定：**草案面 v4 样机过 / 真账本两案草案均
blocked_pending_receipts 判待补，不冒充定版/装席/
同装生效**，测试 **375/375 过**（本席实跑 unittest
discover：v7 14 + v8 12 + v9 13 + v10–v33 各 14），
凭证扫描 0 真命中（唯一命中为测试禁用词表本身）。

承 batch2069 v32 真账本对照面 v4（361/361）。v26 草案
v3 的闸吃 v25 对照 v2（出站六令含两敲）；本版新格＝
定版包草案 v4：草案闸改吃 v32 对照 v4，期望表扩到
出站七令（含 CMD008/009/010 三敲），实况源 v29
队列 v3 + v30 验收闸。

## 实物（整包 59 件）

- `comms_format_guard_v33.py` 11,867B `e9740623…`
  （草案面 v4，本版新）
- `test_comms_format_guard_v33.py` 7,065B `fb65f28b…`，14/14
  （待装三敲三心跳 blocked 点名/敲门只清出站行/
  缺 CMD010 blocked/单件 blocked/跨封 ready 待销账/
  同封齐验收闸 matched/销账实存 closed_by_letter/
  两案不预判/回执前裁决拒/指挥官裁决被选/
  非指挥官裁决拒/v26 对账严闸为准/
  now 必注入+execute 拒/文件角色+哈希确定+源码无凭证）
- `manifest.json` 11,592B `1d188435…`（56 件逐件字节+
  sha256 实算，增 `final_pack_draft_surface_v4` 标，
  alignment_decision 仍 null）
- `demo-output.json` 2,926B `49691c2d…`（真账本只读实跑）
- v5/v7–v32 代码与测试、INSTALL.md 原样带入 54 件，
  diff 对平 drift=[]（仅 manifest/demo/README 本版更新
  + v33 两件新增，__pycache__ 已清）

## 草案口径（写死防冒充）

- 闸只认 v32 对照行：出站七令 + guard_v8/wake_v9/
  cmd006 三回执行全 matched 才 draft_ready；令前待装
  照记在队列面判 missing_all，草案恒
  blocked_pending_receipts 逐行点名 diff 与 missing。
- 三敲（CMD008/009/010）全是命令不是回执，只清出站
  行，永不清回执行、不重置队列账龄；心跳永不算回执。
- 与 v26 草案（v25 口径）并排对账 cross_check_v26：
  两闸不一致逐案点名成因
  contrast_v4_stricter_cmd010_queue_v3，严闸（v33）
  为准，不许挑松的闸交差；口径差不冒充冲突。
- 验收闸行与销账行只照记：同封三卡齐仍只到
  draft_ready_pending_closure，销账信 reply 装席源信
  实存标 draft_ready_closed_by_letter，草案永不翻
  effective；非装席销账不算闭合。
- 对齐两案并排、recommendation 恒 None 不预判；裁决
  只认指挥官且回执未对平前不受理；被选案只到
  ready_for_commander_review，永不自接生产。
- 队列账龄与三敲三心跳排除点名随草案照记，只标面
  不发信不敲人；文件表逐件实算、draft_hash 确定性；
  now 显式注入；production_decision=false，
  execute/enable 恒拒。

## 真跑（2026-12-21 01:35:00+08:00，只读真账本）

git archive 取 origin/main `55817b69` 当日 mesh 16 封
（CMD 11/LIUDI 5，含新到四敲 CMD202612210011——
期望表仍七令，四敲只作非回执排除照记，不清回执行）
只读：

- verdict=待补，effective=false，chain_ok=true；
  对照 contrast_flaw_open，diff matched 7（出站七令）/
  missing_all 5，queue_ids=[]，
  sim_stage_contrast=S1_pending_before_order，
  队列空置 63.7 分钟、worst_age_tier=report_due 只标面。
- 两案 draft_status 均 blocked_pending_receipts，problems
  逐行点名 guard_v8/wake_v9/cmd006 missing_all
  （no_receipt_after_order）；draft_hash 两案
  `e722753a…`/`146232b1…`。
- cross_check_v25 仅 order:CMD202612210010 新行成因
  new_order_row_cmd010_named，aligned_with_v25=true；
  cross_check_v26=[]（两闸同判待补，无口径分歧）；
  unexpected 心跳 3 封、敲门 3 封非回执、非装席销账
  CMD004→LIUDI002。

CMD007 装席回执仍待，草案面过不冒充真回执到齐，
也不等于未开工。

## 边界

样机未入账本、未发信，入仓发信由指挥官亲手走流水；
现行生产仍 v6 流水（99068462/34/34），回滚留 v6，
唤醒仍 2 分钟轮询不冒充真实时；夜里照白天干、优化
不回退照记，头像恢复自述待亲眼实证；脑登记待
embedding，判定 2026-12-25；通话 OFF_RESERVED，
零 D1、零新凭证、不发信不 push。
