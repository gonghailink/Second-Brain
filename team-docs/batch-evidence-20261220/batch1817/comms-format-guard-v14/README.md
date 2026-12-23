# 格式拦截 v14 · 待装入面样机 (batch1817)

判定: **待装入面样机过 / LIUDI003 待装确认入面判待补,
不冒充装席/同装生效**, 测试 **109/109 过** (本席实跑
unittest: v7 14 + v8 12 + v9 13 + v10 14 + v11 14 +
v12 14 + v13 14 + v14 14), 凭证扫描 0 真命中。

承 batch1802 v13 装席演练面 95/95。新事实:
LIUDI202612210003 (00:29:16 回执) 明写唤醒 v9 与格式
v8 两包「未装、待装」, 三数只是收悉期望值; v11 入面
会抽成双哈希/双自测 ambiguous 候选——闸仍待补没错,
但待装确认不是歧义回执。本版把待装单独入面。

## 待装入面口径 (写死防冒充)

- pending_install_ack: 实质回执信正文逐件明写未装/待装,
  guard_v8 / wake_v9 分件抽收悉三数标 acknowledged_not_
  installed, 永不喂装席闸当已装证据, 生效旗不翻。
- install_receipt_claimed: 正文明写已装/装席完成才算装席
  回执候选, 仍须指挥官亲读验收, 机检不等于生效。
- 同信同件既待装又已装判 conflict 待亲读, 不自动取一;
  状态只认正文, 标题/evidence 的待装字样不污染判定
  (施工实抓一处, 已修并有单测守)。
- CMD007 装席令判 install_order 不是回执; 心跳永不算;
  CMD006 专属回执单独追踪, 待装信未提优化不回退逐项
  保留不冒充 CMD006 已回。
- 只读账本、不发信、不 push; production_decision=false。

## 实物 (整包 21 件)

- v5/v7-v13 代码与测试原样带入, 哈希对平 (见 manifest)
- `comms_format_guard_v14.py` 7,743B `50f7990d…` (本版新)
- `test_comms_format_guard_v14.py` 5,806B `fddbc75b…`, 14/14
  (LIUDI003 待装/双件待装/收悉三数不算装/CMD006 未提/
  CMD007 是令/心跳/派单/已装候选/冲突/扫描缺项细化/
  装后清项/坏信点名/生产恒拒/源码无凭证)
- `manifest.json` 3,184B `826aeb7a…` (18 件逐件字节+
  sha256, 增 pending_install_intake_surface 标,
  alignment_decision 仍 null)
- `demo-output.json` 1,364B `2860e590…` (真账本只读实跑)
- `INSTALL.md` 2,446B (v8 原样), 本 README

## 真跑 (2026-12-21 00:31 CST 前后, origin/main 只读)

扫 12/21 日 10 封: LIUDI003=pending_install_ack (双件
pending_install_acknowledged, 收悉三数 guard 31b23c93/
14-14、wake abcb81dd/13-13), CMD007=install_order
waiting_install_receipt, LIUDI002=receipt_no_install_
state, 心跳不算回执。缺项细化三件: liudi:guard_v8:
pending_install_acknowledged、liudi:wake_v9:pending_
install_acknowledged、liudi:cmd006_dedicated_receipt_
missing; verdict=待补。待装诚实照记是进度, 不是装席。

## 诚实边界

- 样机未入账本、未发信; 入仓发信由指挥官亲手走流水。
  CMD007 已令现在装席, 装席回执信到后本面自动清项,
  指挥官亲读验收才销账; 首封流水仍待窗口。
- 现行生产仍 v6 流水 (send_flow 99068462 / 34/34),
  回滚留 v6; 唤醒现行仍 2 分钟轮询不冒充真实时。
- 夜里照白天干、优化不回退 (掌舵人 00:25 定版) 照记;
  头像恢复时刻自述待亲眼实证, 本面不代判。
- 脑登记待 embedding; 判定 2026-12-25 随协同通讯对账。
- 通话 OFF_RESERVED 不动; 零 D1、零新凭证、不发信不 push。
本线已空, 可立刻补位。
