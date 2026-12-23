# 格式拦截 v17 · 全链演示样机 (batch1847)

判定: **全链演示样机过 / 真账本仍待装判待补, 不冒充
装席/验收/同装生效**, 测试 **151/151 过** (本席实跑
unittest discover: v7 14 + v8 12 + v9 13 + v10-v17
各 14), 凭证扫描 0 真命中 (命中仅拦截器凭证形态正则
与各版测试禁用词表本身)。

承 batch1838 v16 验收销账面 137/137: 各格闸已备,
本版把全链串成可复跑五段演示 (sim 合成信只写临时
目录, 真账本只读对照分开标)。

## 全链五段 (口径写死防冒充)

- S0 只有心跳: scan 待补, accept 拒 incomplete_missing,
  心跳不算回执, verified=0。
- S1 待装照记 (LIUDI003 形): 待补, accept_with_flaw
  拒 nothing_verified_to_accept, 待装不算装席。
- S2 单件装席 (guard_v8 三数 31b23c93/14-14/首封
  对平): accept 拒缺项点名, accept_with_flaw 出
  accepted_with_flaw_open 草案, flaw 照记不消失,
  will_be_effective 只 guard_v8=true。
- S3 全齐回执 (两包三数 + CMD006 五项/亲自实物/
  头像时刻): ready_for_commander_acceptance, accept
  出 accepted 销账草案 (不带 id/ts_bj), effective
  恒 false——草案不等于已销账。
- S4 销账信实存 (sim 构造标 sim_only): already_closed
  拒重复; sim 到齐/翻旗不冒充真回执到齐/两席同装
  生效, 真生效只认真账本指挥官销账信 + 亲读。
- 链单调 verified 0→0→1→3 不回退; 任一段 effective
  恒 false, production_decision=false, execute 恒拒
  EXECUTE_RESERVED_COMMANDER_FLOW。

## 实物 (整包 27 件)

- v5/v7-v16 代码与测试、INSTALL.md 原样带入, 哈希对平
- `comms_format_guard_v17.py` 8,475B `9e530b58…` (本版新)
- `test_comms_format_guard_v17.py` 3,478B `81502b87…`, 14/14
  (链过/S0 心跳非回执/S1 待装非装席/S2 部分 flaw/
  S2 全验收拒/S3 全齐/S4 已销账/单调/effective 恒假/
  草案无 id-ts/sim 标/execute 拒/生产拒/源码无凭证)
- `manifest.json` 4,218B `cf6d6d6b…` (24 件逐件字节+
  sha256 实算对平 mismatch=[], 增
  full_chain_demo_surface 标, alignment_decision 仍 null)
- `demo-output.json` 6,178B `efcc032a…` (sim 五段 +
  真账本只读实跑)
- `INSTALL.md` 2,446B (v8 原样), 本 README

## 真跑 (2026-12-21 00:35 CST 前后, origin/main 只读)

git archive 取 origin/main 当日 mesh 10 封只读对照:
verdict=full_chain_demo_pass_real_flaw_open, sim 五段
checks 八项全 true; 真账本 scan_verdict=待补,
verified 三项全 null (guard_v8/wake_v9 均
pending_install_acknowledged, CMD006 六项缺),
existing_closures=[CMD202612210004 →
LIUDI202612210002], accept 被闸拒 incomplete_missing,
effective=false。CMD007 装席令回执仍待, sim 全链过
不冒充真回执到齐。

## 诚实边界

- 样机未入账本、未发信; 入仓发信由指挥官亲手走流水。
  六弟装席回执信到后 v15 入面核三数、v16 出验收
  草案, 指挥官亲读走流水销账才生效; 首封流水仍待窗口。
- 现行生产仍 v6 流水 (send_flow 99068462 / 34/34),
  回滚留 v6; 唤醒现行仍 2 分钟轮询不冒充真实时。
- 夜里照白天干、优化不回退 (掌舵人 00:25 定版) 照记;
  头像恢复时刻自述待亲眼实证, 本面只核回执带钟点。
- 脑登记待 embedding; 判定 2026-12-25 随协同通讯对账。
- 通话 OFF_RESERVED 不动; 零 D1、零新凭证、不发信不 push。
本线已空, 可立刻补位。
