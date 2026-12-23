# 格式拦截 v19 · 定版包草案面样机 (batch1856)

判定: **定版包草案面样机过 / 真账本仍待装两案草案
均 blocked 判待补, 不冒充定版/装席/同装生效**,
测试 **179/179 过** (本席实跑 unittest discover:
v7 14 + v8 12 + v9 13 + v10-v19 各 14), 凭证扫描
0 真命中 (命中仅拦截器凭证形态正则与各版测试
禁用词表本身)。

承 batch1851 v18 真账本对照面 165/165: v12 草案闸
只认 v10/v11 入面, 本版把 v18 对照面直喂定版包
草案闸——期望表对实况表的 diff 就是草案闸门。

## 草案闸口径 (写死防冒充)

- 只认 v18 对照行: guard_v8 / wake_v9 / cmd006
  三行全 matched 才 draft_ready; 待装照记
  pending_install、partial、missing_all、conflict
  任一在, 草案恒 blocked_pending_receipts 判待补,
  逐行点名 diff 与 missing, 不许拿草案冒充定版。
- 销账行 matched 只标 draft_ready_closed_by_letter
  照记, 草案仍不翻 effective; 销账未到标
  draft_ready_pending_closure。生效唯一凭据是账本
  里指挥官销账信实存。
- 对齐两案 (expand_hint_enum / heartbeat_exemption)
  并排草案, recommendation 恒 None 不预判; 裁决
  只认指挥官, 回执未对平前裁决不受理
  (ruling_before_receipts_not_accepted), 非指挥官
  裁决拒收; 被选案只到 ready_for_commander_review,
  草案永不自接生产。
- 文件表逐件 bytes+sha256+角色实算 (v5/v7-v19
  全面 28 件), draft_hash 确定性, 改一字节即变;
  验收数照记 guard 31b23c93/14-14、wake
  abcb81dd/13-13/冷60相位, 回滚留 v6
  (99068462/34-34)。
- production_decision=false, execute/enable 恒拒
  EXECUTE_RESERVED_COMMANDER_FLOW; 只读账本。

## 实物 (整包 31 件)

- v5/v7-v18 代码与测试、INSTALL.md 原样带入
  26 件, 逐件 cmp 对平 drift=[]
- `comms_format_guard_v19.py` 9,464B `0eb028c1…`
  (本版新)
- `test_comms_format_guard_v19.py` 6,320B
  `59c54eb0…`, 14/14 (待装 blocked 点名/全齐待
  销账/销账照记不生效/指挥官裁决被选/非指挥官
  拒/未对平裁决拒/未知案拒/两案不预判/文件表
  哈希对平/draft_hash 确定/改字节变哈希/心跳
  blocked/单件 partial 点名/execute+生产拒+
  源码无凭证)
- `manifest.json` 4,909B `b50ed9f5…` (28 件逐件
  字节+sha256 实算, 增 final_pack_draft_surface_v2
  标, alignment_decision 仍 null)
- `demo-output.json` 3,027B `fec42283…`
  (真账本只读实跑)
- `INSTALL.md` 2,446B (v8 原样), 本 README

## 真跑 (2026-12-21 00:37 CST 前后, origin/main 只读)

git archive 取 origin/main (f49a30d0) 当日 mesh
10 封: 对照 verdict=contrast_flaw_open,
diff matched 4 / pending_install 2 / partial 1 /
missing_all 1, sim 阶段 S1_pending_install_ack;
两案草案均 blocked_pending_receipts 判待补,
problems 逐行点名 guard_v8/wake_v9 待装 +
cmd006 六项缺 (6+1/导航/信到即醒/双账/主席
实物/头像时刻), draft_hash expand `fdd99ac2…` /
heartbeat `21d10c7c…`, selected/recommendation
均 None, effective=false。CMD007 装席令回执
仍待, 草案面过不冒充真回执到齐。

## 诚实边界

- 样机未入账本、未发信; 入仓发信由指挥官亲手
  走流水。六弟装席回执信到后对照三行转 matched,
  两案草案转 draft_ready, 指挥官裁 A/B 并定接线
  时点后才真装席; 首封流水仍待窗口。
- 现行生产仍 v6 流水 (send_flow 99068462 /
  34/34), 回滚留 v6; 唤醒现行仍 2 分钟轮询
  不冒充真实时。
- 夜里照白天干、优化不回退 (掌舵人 00:25
  定版) 照记; 头像恢复时刻自述待亲眼实证,
  本面只核回执带钟点。
- 脑登记待 embedding; 判定 2026-12-25 随
  协同通讯对账。
- 通话 OFF_RESERVED 不动; 零 D1、零新凭证、
  不发信不 push。本线已空, 可立刻补位。
