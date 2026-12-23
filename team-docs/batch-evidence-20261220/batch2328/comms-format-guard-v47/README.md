# 格式拦截 v47 · 真账本对照面样机 v6（batch2328）

判定：**真账本对照面 v6 样机过 / 十一令 matched、
回执五行 missing_all、七敲四心跳逐封排除点名永不
入队永不作验收源、两案草案仍
blocked_pending_receipts 判待补，不冒充装席/回执
对平/同装生效**。测试 **557/557 过**（本席实跑
unittest discover：v46 整包 543 + v47 新增 14/14；
/tmp 满改 TMPDIR 包外工作区实跑，TMPDIR 设包内会
令装席演练递归自复制、已避），凭证扫描 0 真命中
（命中仅守卫与各版测试禁用词表正则本身）。

承 batch2315 v46 全链演练 v5（543/543）。任务口径
真账本对照样机 v5 系列七敲扩围；对照面承 v39
对照 v5 续版为 v6，不与 v39 同名冒充：期望表扩到
十一令（CMD013 六敲、CMD014 七敲入行），实况源
升级 v44 队列 v5 + v45 验收闸，队列面排除点名到
六敲、第七敲单列 knock_beyond_queue_surface，
验收面七敲永不作验收源并排照记，不冒充队列面
已扩七敲。

## 实物（整包 85 件，承 v46 整包 diff 仅
manifest/demo/README 更新 + v47 两件新增，
__pycache__ 已清）

- `comms_format_guard_v47.py` 15,034B `0e3fe50f…`：
  期望表十一令（CMD003/005/006/007 + 七敲
  CMD008–014）+ guard_v8/wake_v9/cmd006 三回执
  行 + 销账行 + 验收闸行逐行 diff；七敲实存只清
  出站行，不清回执行、不重置账龄、不销敲门；
  心跳永不算回执、末次心跳在末敲之前只刷新
  存活；与 v39 并排对账 cross_check_v39，新增
  CMD013/014 两行单列成因、其余 diff 一致才
  aligned_with_v39；草案闸走 v41（闸行到
  CMD012、照记 draft_gate_reads_cmd013_cmd014_
  rows=false，严的 v47 对照为准）；v46 全链
  chain_ok 带入；now 必注入、只读、effective
  恒 false、production_decision=false、execute
  恒拒指挥官流水。
- `test_comms_format_guard_v47.py` 10,154B
  `fe42fa47…`，14/14（十一令 matched 回执缺/
  CMD013-014 新行对平 v39/七敲四心跳永不作
  回执+第七敲面外单列/待装 S1/账龄 report_due
  面标+心跳在末敲前/单件 S2/跨封 S3/同封 S4/
  销账 S5/外来销账不算装席/重复 id keep_both/
  now 必注入/真账本形草案 blocked/角色+执行拒
  +源码无凭证）。
- `manifest.json` 17,006B `48c4e37b…`（82 件逐件
  字节+sha256 实算，增 real_ledger_contrast_
  surface_v6 标，alignment_decision 仍 null）；
  `demo-output.json` 9,658B `715487de…`（真账本
  只读实跑）。

## 真跑（2026-12-21 02:22:46+08:00，git archive
取 origin/main `ea4c2cda` 当日 mesh 20 封只读）

verdict=contrast_flaw_open，diff matched 11/
missing_all 5（v39 对照 matched 9/missing_all 5，
cross_check_v39 仅 CMD013/014 新行、
aligned_with_v39=true）；队列空、空置 111.5 分钟、
worst_age_tier=report_due 只标面；七敲 CMD008–014
在场逐封点名（队列面排除六敲、CMD014 面外单列、
验收面七敲永不作源）、四心跳逐封排除，距末敲
CMD014 9.1 分钟，末次心跳 LIUDI006（01:41:24）
在末敲之前、heartbeat_after_last_knock=false；
decision accept 拒 incomplete_missing，missing
点名 guard_v8/wake_v9/cmd006 三项 no_receipt，
aligned_with_v37=true；sim_stage_contrast=
S1_pending_before_order；两案草案均
blocked_pending_receipts，problems 点名 guard_v8/
wake_v9/cmd006 missing_all（no_receipt_after_
order）；chain_ok=true、verified_counts
[0,0,1,3,3]。实质静默自 LIUDI003（00:30:47）至
02:22 约 112 分钟，已过 40 分钟上报线、偏差入
晨间包；心跳曾在推不冒充整席失联，CMD007 装席
回执仍待，对照面过不冒充真回执到齐，也不等于
未开工。

## 边界

样机未入账本、未发信，入仓发信由指挥官亲手走
流水；生产仍 v6 流水（99068462/34/34），回滚
留 v6，唤醒仍 2 分钟轮询不冒充真实时；夜里照
白天干、优化不回退照记，头像恢复自述待亲眼
实证；脑登记待 embedding，判定 2026-12-25；
通话 OFF_RESERVED，零 D1、零新凭证、不发信
不 push。
