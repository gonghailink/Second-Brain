# 格式拦截 v40 · 定版包草案面样机 v5（batch2200）

判定：**草案面 v5 样机过 / 真账本两案草案均
blocked_pending_receipts 判待补，不冒充定版/装席/
同装生效**，测试 **473/473 过**（本席实跑 unittest
discover：v7 14 + v8 12 + v9 13 + v10–v40 各 14），
凭证扫描 0 真命中（命中仅各版测试禁用词表本身）。

承 batch2184 v39 真账本对照面 v5（459/459）。v33
草案 v4 的闸吃 v32 对照 v4（出站七令含三敲）；
此后 CMD011 四敲、自动心跳 LIUDI006、CMD012
五敲（01:52:52）到账，v39 对照 v5 已把期望表
扩到九令、实况源升级 v36 队列 v4 + v37 验收闸，
并照记草案闸仍走 v33、闸行不读 CMD011/012 行
（draft_gate_reads_cmd011_cmd012_rows=false）。
本版补上这道口径差：草案闸直喂 v39 对照。

## 实物（整包 73 件）

- `comms_format_guard_v40.py` 12,926B `63644e35…`
  （草案面 v5，本版新）
- `test_comms_format_guard_v40.py` 7,386B
  `903fd247…`，14/14（待装五敲四心跳 blocked
  点名/敲门只清出站行/缺 CMD011+012 blocked/
  单件 blocked/跨封 ready 待销账/同封齐验收闸
  matched/销账实存 closed_by_letter/两案不预判/
  回执前裁决拒/指挥官裁决被选/非指挥官裁决拒/
  v33 对账严闸为准/now 必注入+execute 拒/
  文件角色+哈希确定+源码无凭证）
- `manifest.json` 14,503B `3a38ad24…`（70 件逐件
  字节+sha256 实算，增
  `final_pack_draft_surface_v5` 标，
  alignment_decision 仍 null）
- `demo-output.json` 3,817B `5307dc8a…`（真账本
  只读实跑）
- v5/v7–v39 代码与测试、INSTALL.md 原样带入
  67 件，与 batch2184 整包 diff 对平 drift=[]
  （仅 manifest/demo/README 本版更新 + v40 两件
  新增，__pycache__ 已清）

## 草案口径（写死防冒充）

- 闸只认 v39 对照行：出站九令（含 CMD008/009/
  010/011/012 五敲）+ guard_v8/wake_v9/cmd006
  三回执行全 matched 才 draft_ready；五敲全是
  命令不是回执，只清出站行，永不清回执行、不
  重置队列账龄；心跳永不算回执；令前待装照记
  在队列面判 missing_all，草案恒
  blocked_pending_receipts 逐行点名 diff 与
  missing。
- v39 照记的 draft_gate_reads_cmd011_cmd012_
  rows=false 自本版起闭合：草案闸读 CMD011/012
  行（draft_gate_reads_cmd011_cmd012_rows=
  true），回执行未清前两案仍恒 blocked，不因
  闸行补齐就冒充回执对平。
- 与 v33 草案（v32 口径）并排对账
  cross_check_v33：两闸不一致逐案点名成因
  contrast_v5_stricter_cmd011_cmd012_queue_v4，
  严闸（v40）为准，不许挑松的闸交差；口径差
  不冒充冲突。
- 验收闸行与销账行只照记：同封三卡齐仍只到
  draft_ready_pending_closure，销账信 reply
  装席源信实存标 draft_ready_closed_by_letter，
  草案永不翻 effective；非装席销账不算闭合。
- 对齐两案并排、recommendation 恒 None 不预判；
  裁决只认指挥官且回执未对平前不受理；被选案
  只到 ready_for_commander_review，永不自接生产。
- 队列账龄与五敲四心跳排除点名随草案照记
  （队列面敲门表只到 CMD011，CMD012 以
  knock_beyond_queue_surface 点名，不冒充队列
  面已扩），只标面不发信不敲人；文件表逐件
  实算、draft_hash 确定性；now 显式注入；
  production_decision=false，execute/enable 恒拒。

## 真跑（2026-12-21 01:58:24+08:00，只读真账本）

git archive 取 origin/main `f689452b` 当日 mesh
18 封（CMD 12 / LIUDI 6＝心跳 4 + 实质 2；新到
CMD202612210012 五敲 ts 01:52:52、自动心跳
LIUDI202612210006 ts 01:41:24，均非实质回执、
不清项）只读：

- verdict=待补，effective=false，chain_ok=true；
  对照 contrast_flaw_open，diff matched 9（九令）
  /missing_all 5，queue_ids=[]，
  sim_stage_contrast=S1_pending_before_order，
  队列空置 87.1 分钟、worst_age_tier=report_due
  只标面、距末敲 CMD012 5.5 分钟。
- 两案 draft_status 均 blocked_pending_receipts，
  problems 逐行点名 guard_v8/wake_v9/cmd006
  missing_all（no_receipt_after_order）；
  draft_hash 两案 `f10c6c24…`/`204fc956…`；
  draft_gate_reads_cmd011_cmd012_rows=true
  （v39 intake 内 v33 闸照记 false，两口径并列
  不混）。
- cross_check_v32 仅新增两行成因
  new_order_row_cmd011/012_named，
  aligned_with_v32=true；cross_check_v33=[]
  （两闸同判待补，无口径分歧）；unexpected
  心跳 4 封、敲门 5 封非回执、knock_beyond_
  queue_surface=[CMD012]、非装席销账
  CMD004→LIUDI002。实质静默自 LIUDI003
  （00:30:47）至 01:58 约 87 分钟，已过
  40 分钟上报线、偏差入晨间包；心跳在推，
  不冒充整席失联。

CMD007 装席回执仍待，草案面过不冒充真回执
到齐，也不等于未开工。

## 边界

样机未入账本、未发信，入仓发信由指挥官亲手走
流水；现行生产仍 v6 流水（99068462/34/34），
回滚留 v6，唤醒仍 2 分钟轮询不冒充真实时；
夜里照白天干、优化不回退照记，头像恢复自述
待亲眼实证；脑登记待 embedding，判定
2026-12-25；通话 OFF_RESERVED，零 D1、零新
凭证、不发信不 push。
