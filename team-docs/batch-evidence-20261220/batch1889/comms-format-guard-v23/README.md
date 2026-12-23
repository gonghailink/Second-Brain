# 格式拦截 v23 · 验收销账面样机 v2 (batch1889)

判定: **验收销账面样机过 / 真账本装席令后回执队列
为空、指挥官 accept 被闸拒判待补, 不冒充装席/
验收/同装生效**, 测试 **235/235 过** (本席实跑
unittest discover: v7 14 + v8 12 + v9 13 +
v10-v23 各 14), 凭证扫描 0 真命中 (命中仅拦截器
凭证形态正则与各版测试禁用词表本身)。

承 batch1878 v22 装席回执入面 v2 221/221:
v16 验收销账面闸接 v15 全账本扫描, 本版改接
v22 队列面——只认装席令 (CMD007) 后回执逐卡
最优, 同封/跨封分开判, 验收不再被令前信垫场。

## 验收销账口径 (写死防冒充)

- 只有指挥官席能验收, 非指挥官拒
  only_commander_can_accept; 未知动作拒。
- accept 只认同封三卡齐
  ready_for_commander_acceptance; 队列待补或
  跨封拼齐时拒 incomplete_missing 逐项点名
  (跨封 flaw=complete_across_receipts 照记),
  不许蒙混、不预判装席。
- accept_with_flaw 只认已核实项: 至少一项三数
  对平 (guard_v8/wake_v9) 或 CMD006 齐, 才出
  accepted_with_flaw_open 草案, flaw 缺项逐件
  照记不消失; 一项未核实拒
  nothing_verified_to_accept, 待装确认/心跳/
  敲门信永不算核实项、永不作验收源信。
- reject 出驳回草案缺项点名回六弟补, 不销账;
  已有销账信 reply 同一源信判 already_closed
  拒重复 (reject 除外)。
- 草案信不带 id/ts_bj (流水分配), evidence
  必填、正文带核实三数与 flaw 照记, execute
  恒拒 EXECUTE_RESERVED_COMMANDER_FLOW,
  草案阶段 effective 恒 false、逐项只标
  will_be_effective_after_closure_letter。
- 与 v22 队列 / v21 时间线 / v18 对照 / v19
  草案闸并排; now 显式注入不读系统钟。只读
  账本, 不发信不 push。

## 实物 (整包 39 件)

- v5/v7-v22 代码与测试、INSTALL.md 原样带入
  34 件, diff 对平 drift=[] (仅 manifest/demo/
  README 本版更新 + v23 两件新增)
- `comms_format_guard_v23.py` 9,659B `e8d787a3…`
  (验收销账面 v2, 本版新)
- `test_comms_format_guard_v23.py` 5,742B
  `9f90bab8…`, 14/14 (非指挥官拒/未知动作/
  空队 accept 拒点名/同封齐草案不带 id-ts/
  跨封 accept 拒/跨封带 flaw 草案/partial
  带 flaw/无核实拒/心跳非源/驳回草案/
  已销账拒/now 必注入/真形闸拒/execute+
  生产拒+源码无凭证)
- `manifest.json` 6,301B `2df1e06c…` (36 件
  逐件字节+sha256 实算对平, 增
  acceptance_closure_surface_v2 标,
  alignment_decision 仍 null)
- `demo-output.json` 1,357B `c705dd60…`
  (真账本只读实跑)
- `INSTALL.md` 2,446B (v8 原样), 本 README

## 真跑 (2026-12-21 00:47 CST, origin/main 只读)

git archive 取 origin/main (d118ec28) 当日 mesh
11 封, now 显式注入 00:47:30: 装席令
CMD202612210007 后回执队列为空 (LIUDI002/003
令前排除, 心跳排除, CMD001-008 指挥官信不
入队, CMD008 敲门信不算回执); 指挥官 accept
被闸拒 incomplete_missing 点名三项
(guard_v8/wake_v9 no_receipt + CMD006 专属
回执缺), verified 三项全 null; 已有销账信
CMD004→LIUDI002 照记不算装席闭合; 对照
contrast_flaw_open, diff matched 4 /
pending_install 2 / partial 1 / missing_all 1;
草案闸判待补, 两案均 blocked_pending_receipts,
effective=false。CMD007 装席回执仍待, 验收
被拒不冒充已装, 也不等于未开工。

## 诚实边界

- 样机未入账本、未发信; 入仓发信由指挥官
  亲手走流水。六弟装席回执同封齐后本面出
  销账草案, 指挥官亲读走流水销账后才
  effective。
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
