# 格式拦截 v41 · 定版包草案面样机 v5（batch2244）

判定：**草案面 v5 样机过 / 真账本两案草案仍
blocked_pending_receipts 判待补、五敲四心跳逐封
排除点名，不冒充装席/回执对平/同装生效**，测试
**473/473 过**（本席实跑 unittest discover：v39
整包 459 + v41 新增 14），凭证扫描 0 真命中
（命中仅守卫与各版测试禁用词表正则本身）。

承 batch2184 v39 真账本对照面 v5（459/459）。
v33 草案闸 v4 只读 v32 对照七令（到 CMD010
三敲）；此后 CMD011 四敲、自动心跳 LIUDI006、
CMD012 五敲到账，v39 对照已扩九令。本版定版包
草案闸直喂 v39 对照，五敲点名扩围随草案照记。
v40（batch2200）并行未定稿，本包承 v39 整包
不含 v40 件，不冒充已合并，下版合并。

## 实物（整包 73 件）

- `comms_format_guard_v41.py` 12,894B `ecfa5c4f…`
  （定版包草案面 v5，本版新）
- `test_comms_format_guard_v41.py` 7,448B
  `267d530d…`，14/14（待装五敲四心跳 blocked
  点名/敲门只清出站行/缺 CMD012 blocked/
  单件/跨封/同封/销账四态/两案无推荐/裁决
  三闸/cross_check_v33 严闸/now 必注入+
  execute 拒/包角色+draft_hash 确定+源码无凭证）
- `manifest.json` 14,503B `e923c925…`（70 件
  逐件字节+sha256 实算，增
  `final_pack_draft_surface_v5` 标，
  alignment_decision 仍 null）
- `demo-output.json` 3,146B `61adbd70…`（真账本
  只读实跑）
- v5/v7–v39 代码与测试、INSTALL.md 原样带入
  67 件，与 batch2184 整包 diff 对平 drift=[]
  （仅 manifest/demo/README 本版更新 + v41
  两件新增，__pycache__ 已清）

## 口径（写死防冒充）

- 草案闸只认 v39 对照行：出站九令（CMD003/005/
  006/007 + 五敲 CMD008/009/010/011/012）+
  guard_v8 / wake_v9 / cmd006 三回执行全 matched
  才 draft_ready；五敲全是命令不是回执，只清
  出站行，永不清回执行、不重置队列账龄；心跳
  永不算回执；令前待装判 missing_all，草案恒
  blocked_pending_receipts 逐行点名。
- 五敲点名扩围：knock_not_receipt 五敲逐封、
  knock_beyond_queue_surface 点名 CMD012（队列面
  v36 敲门表只到 CMD011，不冒充队列面已扩）、
  距末敲分钟按五敲实存 ts 实算；草案闸本版起读
  CMD011/012 行，照记
  draft_gate_reads_cmd011_cmd012_rows=true。
- 与 v33 草案（v32 七令口径）并排对账
  cross_check_v33：结论不一致逐案点名成因
  contrast_v5_stricter_cmd011_cmd012_queue_v4，
  v41 严闸为准，不挑松闸；口径差不冒充冲突。
- 验收闸/销账行只照记：同封三卡齐仍只到
  draft_ready_pending_closure；销账信 reply 装席
  源信实存标 draft_ready_closed_by_letter，仍不
  翻 effective；非装席销账（如 CMD004）不算闭合。
- 对齐两案并排，recommendation 恒 None；裁决
  只认指挥官且回执未对平前不受理；被选案只到
  ready_for_commander_review，永不自接生产。
- production_decision=false、effective 恒 false、
  execute/enable 恒拒；now 显式注入，只读账本
  不发信不 push、零 D1、零新凭证。

## 真跑（2026-12-21 02:03+08:00，git archive 取
origin/main `c17d013a` 当日 mesh 18 封只读）

当日 mesh 18 件（CMD 12 / LIUDI 6＝心跳 4 +
实质 2；末敲 CMD202612210012 五敲 ts 01:52:52、
末心跳 LIUDI202612210006 ts 01:41:24，均非实质
回执、不清项）。verdict=待补，两案草案均
blocked_pending_receipts，problems 逐行点名
guard_v8/wake_v9/cmd006 missing_all
（no_receipt_after_order）；对照 diff matched 9
（九令）/missing_all 5，sim_stage_contrast=
S1_pending_before_order；队列空，空置 91.7 分钟
worst_age_tier=report_due 只标面，距末敲
CMD012 10.1 分钟；knock_not_receipt 五敲逐封、
knock_beyond_queue_surface=[CMD012]、四心跳
逐封排除；cross_check_v33=[]（两闸同判待补）、
aligned_with_v32=true、chain_ok=true。实质静默
自 LIUDI003（00:30:47）至 02:03 约 92 分钟，
已过 40 分钟上报线、偏差入晨间包；心跳在推，
不冒充整席失联。CMD007 装席回执仍待，草案面
过不冒充真回执到齐，也不等于未开工。

## 边界

样机未入账本、未发信，入仓发信由指挥官亲手走
流水；生产仍 v6 流水（99068462/34/34），回滚
留 v6，唤醒仍 2 分钟轮询不冒充真实时；夜里照
白天干、优化不回退照记，头像恢复自述待亲眼
实证；脑登记待 embedding，判定 2026-12-25；
通话 OFF_RESERVED，零 D1、零新凭证、不发信
不 push。
