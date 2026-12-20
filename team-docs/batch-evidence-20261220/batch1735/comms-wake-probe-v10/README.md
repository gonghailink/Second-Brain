# 信到即醒 v10 · 心跳对齐口径样机 (batch1735)

判定: **心跳对齐口径样机过 / 未接生产, 不冒充真实时**,
测试 **14/14 过** (本席实跑 unittest), 凭证扫描 0 命中。

承 batch1719 v9 冷档60两席候选包口径 (冷60/热10/温30,
相位 commander 9s / liudi 6s)。六弟心跳 LIUDI20261221001
(2026-12-21 00:07:37+08:00) 到达后暴露两处对齐项, 本版
只补心跳对齐一格, 不改候选包、不改拦截器、不接生产。

## 对齐口径 (候选, 定版待两席装席流水后)

1. **编号位宽**: 流水号正形四位 (LIUDI202612210001);
   心跳三位号 (LIUDI20261221001) 与旧六位号解析时保留
   原号, 另给四位 canonical 号, 位宽不正只标
   `seq_width_N_alignment_needed`, 不判错、不改名、不覆盖。
   两原号映射同一 canonical 号 (三位心跳 001 与四位实质
   0001 同日并存即此情形) 标 `canonical_collision`,
   不自动合并, 待指挥官亲读——这是本版抓出的真风险:
   若按 canonical 号去重/覆盖, 心跳会吞掉同号实质信。
2. **ledger_hint**: 拦截器枚举 {seat, quota, asset,
   quality, fund} 不含 heartbeat。候选口径: 心跳信
   canonical_hint 恒为 heartbeat (缺失/枚举外只标对齐项);
   实质信带 heartbeat hint 标 misaligned; 实质信 hint
   缺失/枚举外 (如 mesh) 标对齐项。枚举扩 heartbeat 或
   心跳豁免, 二选一定版不在本样机内。
3. **心跳唤醒档位**: 实质信到 -> 热档 10s; 心跳到 ->
   只到温档 30s, 活信号不把探询打热, 防心跳节律
   (10 分钟一封) 长期占热档烧探询预算; 自家信不收紧
   (冷档60); 心跳带强实质信号标 carries_substance
   待指挥官亲读, 档位仍温档, 不自动算回执 (心跳实质
   分号照规矩)。活信号分级双信号: 心跳 <15 分钟 alive,
   心跳旧但实质新 alive_by_substance, 15-40 stale_watch,
   >=40 dual_signal_check_due, 单信号不判停摆。

## 实物

- `comms_wake_probe_v10.py` 8,398B `d643a5bd…`
- `test_comms_wake_probe_v10.py` 5,650B `47191ded…`, 14/14
  (三位号 canonical/四位实质热档/心跳只温档/hint 缺失/
  实质 heartbeat hint 错位/枚举外/带实质标记/同号碰撞
  不合并/自家信不收紧/坏号温档/双信号分级/两席配置/
  解析/源码无凭证材料)
- `demo-output.json` 2,021B `05d746f0…` (合成四信演示:
  三位心跳+四位实质同 canonical 碰撞显形、心跳 1/
  实质 3、liveness alive)

## 诚实边界

- 合成演示, 未读真账本逐封对齐 (真账本心跳位宽/hint
  全量审计在驾驶舱心跳面线); 本版只定口径与机检形。
- `production_decision=false`、`realtime_claim=false`
  写死; 现行仍信即门铃 2 分钟轮询, 冷60只是后备链
  候选档位, 真实时需 webhook/门铃 F3。
- 六弟装席回执三数与 CMD111 三件实质回执未到前,
  不冒充两席同装生效; 心跳到只证在跑, 不算回执。
- 脑登记待 embedding; 判定 2026-12-25 随协同通讯对账。
- 通话 OFF_RESERVED 不动; 零 D1、零新凭证、不发信不 push。
本线已空, 可立刻补位。
