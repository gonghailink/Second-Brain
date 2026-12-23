# 格式拦截 v24 · 全链演示样机 v2 (batch1903)

判定: **全链演示样机过 / 真账本装席令后回执队列
为空判待补, sim 全链过不冒充真回执到齐/装席/
同装生效**, 测试 **249/249 过** (本席实跑
unittest discover: v7 14 + v8 12 + v9 13 +
v10-v24 各 14), 凭证扫描 0 真命中 (命中仅拦截器
凭证形态正则与各版测试禁用词表本身)。

承 batch1889 v23 验收销账面 v2 235/235:
v17 全链演示串 v16 闸 (接 v15 全账本扫描),
本版改串队列面全链——v22 装席回执队列 +
v23 验收闸, sim 七段只在内存构造, 真账本
只读对照单列。

## 全链七段 (口径写死防冒充)

- S0 只有心跳 (装席令后): 队列空, accept 拒
  incomplete_missing 三项点名, 心跳不算回执。
- S1 待装照记在令前 (LIUDI003 形): 令前排除
  不入队, accept_with_flaw 拒
  nothing_verified_to_accept, 待装不算装席。
- S2 单件装席 (guard_v8 三数对平): accept 拒
  缺项点名, accept_with_flaw 出带 flaw 草案,
  flaw 照记不消失。
- S3 跨封拼齐: 队列判
  complete_across_receipts_pending_commander_read,
  accept 拒、flaw=complete_across_receipts 点名,
  accept_with_flaw 草案带 flaw; 跨封齐不冒充同封齐。
- S4 同封三卡齐: ready_for_commander_acceptance,
  accept 出销账草案 (不带 id/ts_bj), effective
  恒 false, 草案不等于已销账。
- S5 销账信实存 (sim 构造标 sim_only):
  already_closed 拒重复; sim 到齐/拒重复不冒充
  真回执到齐/两席同装生效, 真生效只认真账本
  指挥官销账信实存 + 亲读。
- S6 驳回路: partial 时 reject 出驳回草案缺项
  点名, 不销账、will_be_effective 全 false。
- 链单调: verified 件数 S0-S4 为 0→0→1→3→3
  不回退; 任一段 effective 恒 false、
  production_decision=false、execute 恒拒
  EXECUTE_RESERVED_COMMANDER_FLOW, now 显式
  注入不读系统钟。只读账本, 不发信不 push。

## 实物 (整包 41 件)

- v5/v7-v23 代码与测试、INSTALL.md 原样带入
  36 件, diff 对平 drift=[] (仅 manifest/demo/
  README 本版更新 + v24 两件新增)
- `comms_format_guard_v24.py` 10,071B `8fa97156…`
  (全链演示 v2, 本版新)
- `test_comms_format_guard_v24.py` 5,349B
  `0cb98429…`, 14/14 (七段全链/心跳非回执/
  令前排除/partial flaw/跨封非同封/同封草案
  不带 id-ts/销账已闭 sim/驳回不生效/单调/
  effective 恒假/now 必注入/真形对照/确定性/
  execute+生产拒+源码无凭证)
- `manifest.json` 6,646B `6f4b4236…` (38 件
  逐件字节+sha256 实算对平, 增
  full_chain_demo_surface_v2 标,
  alignment_decision 仍 null)
- `demo-output.json` 3,753B `a2dfe6fd…`
  (sim 七段 + 真账本只读实跑)
- `INSTALL.md` 2,446B (v8 原样), 本 README

## 真跑 (2026-12-21 00:51 CST, origin/main 只读)

git archive 取 origin/main (7389effa) 当日 mesh
11 封, now 显式注入 00:51:18: verdict=
full_chain_demo_pass_real_flaw_open, sim 七段
checks 十项全 true; 真账本装席令
CMD202612210007 后回执队列为空 (LIUDI002/003
令前排除, 心跳排除, CMD001-008 指挥官信不
入队, CMD008 敲门信不算回执), 指挥官 accept
被闸拒 incomplete_missing 点名三项
(guard_v8/wake_v9 no_receipt + CMD006 专属
回执缺), verified 三项全 null; 已有销账信
CMD004→LIUDI002 照记不算装席闭合; 对照
contrast_flaw_open, diff matched 4 /
pending_install 2 / partial 1 / missing_all 1;
草案闸判待补, 两案均 blocked_pending_receipts,
effective=false。CMD007 装席回执仍待, sim
全链过不冒充已装, 也不等于未开工。

## 诚实边界

- 样机未入账本、未发信; 入仓发信由指挥官
  亲手走流水。六弟装席回执同封齐后 v23 面
  出销账草案, 指挥官亲读走流水销账后才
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
