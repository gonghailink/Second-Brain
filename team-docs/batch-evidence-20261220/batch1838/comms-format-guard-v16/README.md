# 格式拦截 v16 · 验收销账面样机 (batch1838)

判定: **验收销账面样机过 / 真账本仍待装, 验收被闸拒
判待补, 不冒充装席/验收/同装生效**, 测试 **137/137 过**
(本席实跑 unittest: v7 14 + v8 12 + v9 13 + v10 14 +
v11 14 + v12 14 + v13 14 + v14 14 + v15 14 + v16 14),
凭证扫描 0 真命中 (命中仅各版测试禁用词表本身)。

承 batch1829 v15 装席回执入面 123/123: 全齐只出
acceptance_packet 草案, effective 恒 false。本版补
到达之后最后一格——指挥官验收销账面。

## 验收销账面口径 (写死防冒充)

- 只有指挥官席能验收, 非指挥官拒
  only_commander_can_accept; 未知动作拒。
- scan 判待补时 accept 拒 incomplete_missing 逐项
  点名, 不许验收蒙混、不预判装席。
- accept_with_flaw 只认已核实项: 至少一项三数对平
  (guard_v8/wake_v9) 或 CMD006 专属回执齐, 才出
  accepted_with_flaw_open 销账草案, flaw 缺项逐件
  照记不消失; 一项未核实拒 nothing_verified_to_accept;
  待装确认/心跳永不算核实项、永不作验收源信。
- reject 出驳回草案 (接上), 缺项逐件点名回六弟补,
  不销账、逐项生效旗全 false。
- 账本已有指挥官销账信 reply 同一源信判
  already_closed 拒重复销账。
- 草案信不带 id/ts_bj (流水分配), evidence 必填,
  正文带核实三数与 flaw 照记; execute 恒拒
  EXECUTE_RESERVED_COMMANDER_FLOW, 本面不发信不
  push, 指挥官亲手走流水销账才生效; 草案阶段
  effective 恒 false, 逐项只标
  will_be_effective_after_closure_letter。
- production_decision=false; 只读账本。

## 实物 (整包 25 件)

- v5/v7-v15 代码与测试原样带入, 哈希对平 (见 manifest)
- `comms_format_guard_v16.py` 7,875B `2922111a…` (本版新)
- `test_comms_format_guard_v16.py` 6,537B `6dfde218…`, 14/14
  (非指挥官拒/待补验收拒点名/全齐草案/草案带三数/
  带flaw部分验收/无核实拒/心跳非源/驳回草案/
  已销账拒/未知动作/execute 恒拒/生产恒拒/
  扫描收集销账只读/源码无凭证)
- `manifest.json` 3,877B `5149626d…` (22 件逐件字节+
  sha256 实算对平 mismatch=[], 增
  acceptance_closure_surface 标, alignment_decision
  仍 null)
- `demo-output.json` 1,290B `b11decb8…` (真账本只读实跑)
- `INSTALL.md` 2,446B (v8 原样), 本 README

## 真跑 (2026-12-21 00:34 CST 前后, origin/main 只读)

git archive 取 origin/main 当日 mesh 10 封只读扫描:
scan_verdict=待补, verified 三项全 null (guard_v8/
wake_v9 均 pending_install_acknowledged, CMD006
六项缺), existing_closures=[CMD202612210004 →
LIUDI202612210002]。指挥官 accept 裁决被闸拒
incomplete_missing 逐项点名八项, effective=false。
装席回执未到, 验收面先备闸, 不冒充已验收。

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
