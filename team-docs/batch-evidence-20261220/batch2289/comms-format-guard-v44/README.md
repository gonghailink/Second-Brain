# 格式拦截 v44 · 装席回执队列面样机 v5（batch2289）

判定：**队列面 v5 样机过 / 真账本队列空、六敲四心跳
逐封排除点名永不入队、两案草案仍
blocked_pending_receipts 判待补，不冒充装席/回执
对平/同装生效**。测试 **515/515 过**（本席实跑
unittest discover：v43 整包 487 + v42 演练补入
14 + v44 新增 14/14），凭证扫描 0 真命中（命中仅
守卫与各版测试禁用词表正则本身）。

承 batch2273 v43 待装时间线 v5（487/487）；
batch2252 v42 装席演练 v5 并行件本版补入整包。
v36 队列 v4 只认四敲 CMD008-011；此后 CMD012
五敲、CMD013 六敲（02:03:48）到账，v39 对照
v5、v41 草案闸 v5、v43 时间线 v5 已备，本版
队列随闸扩到六敲。

## 实物（整包 79 件，承 v43 整包 diff 仅
manifest/demo/README 更新 + v42/v44 四件新增，
__pycache__ 已清）

- `comms_format_guard_v44.py` 9,174B `f6caa9e8…`：
  队列闸直喂 v36 入队判定扩六敲（CMD008-013）
  + 四心跳（LIUDI001/004/005/006）排除点名；
  敲门/心跳永不入队、不清回执行、不重置队列
  账龄、不销敲门；账龄档/敲门心跳计数直取
  v43 时间线 v5，末次心跳在末敲之前只刷新
  存活；cross_check_v36 队列对平、可见性差
  单列 knock_exclusion_visibility_v5_only；
  intake 直喂 v39 对照 v5 + v41 草案闸 v5；
  now 必注入、只读、effective 恒 false 除非
  销账信实存、production_decision=false、
  execute/enable 恒拒。
- `test_comms_format_guard_v44.py` 7,911B
  `bf13e122…`，14/14（六敲四心跳空队/敲门
  不清项不重置不销敲/令前待装排除/账龄
  report_due 面标/cross_check_v36 可见性差/
  同封全齐待验收/跨封拼齐 flaw/部分缺项/
  声称不全未核实/演练件拒收/重复 id keep_both/
  now 必注入/真账本形草案 blocked/角色+执行拒
  +源码无凭证）。
- `manifest.json` 15,758B `c304ac20…`（76 件
  逐件字节+sha256 实算，增
  `install_drill_surface_v5` 与
  `install_receipt_queue_surface_v5` 标，
  alignment_decision 仍 null）。
- `demo-output.json` 7,638B `affa58b0…`（真账本
  只读实跑）。

## 真跑（2026-12-21 02:11:55+08:00，git archive
取 origin/main `b675ff77` 当日 mesh 19 封只读）

verdict=待补，queue_ids=[]，队列空置 100.6 分钟
report_due 只标面；六敲 CMD008-013 逐封
knock_not_receipt_never_queued、四心跳逐封
heartbeat_never_queued；knock_count=6，
距末敲 CMD013 8.1 分钟，
heartbeat_after_last_knock=false（末次心跳
LIUDI006 01:41:24 在五/六敲之前，只刷新存活，
不冒充已回应）；cross_check_v36 仅可见性差
（renamed CMD012/013）、queue_aligned=true；
对照 contrast_flaw_open diff matched 9/
missing_all 5，两案草案均
blocked_pending_receipts；missing 三项
guard_v8/wake_v9 no_receipt + cmd006 专属
回执缺；effective=false，chain_ok=true。
对照面 v39 敲门表仍五敲口径（unexpected 照记
knock_beyond_queue_surface=CMD012），本队列面
已扩六敲，不冒充对照面已扩。实质静默自
LIUDI003（00:30:47）至 02:11 约 101 分钟，
已过 40 分钟上报线、偏差入晨间包；心跳曾在推
不冒充整席失联，CMD007 装席回执仍待。

## 边界

样机未入账本未发信不 push；生产仍 v6 流水
（send_flow `99068462`/34/34）、回滚留 v6，
唤醒仍 2 分钟轮询不冒充真实时，通话
OFF_RESERVED；头像恢复待亲眼实证；脑登记待
embedding，判定 2026-12-25；零 D1、零新凭证。
夜里照白天干、优化不回退。
