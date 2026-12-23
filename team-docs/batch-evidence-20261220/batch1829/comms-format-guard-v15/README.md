# 格式拦截 v15 · 装席回执入面样机 (batch1829)

判定: **装席回执入面样机过 / 真账本仍待装判待补,
不冒充装席/同装生效**, 测试 **123/123 过** (本席实跑
unittest: v7 14 + v8 12 + v9 13 + v10 14 + v11 14 +
v12 14 + v13 14 + v14 14 + v15 14), 凭证扫描 0 真命中
(唯一命中为各版测试禁用词表本身)。

承 batch1817 v14 待装入面 109/109。CMD007 已令六弟
现在装席; 装席回执信到后怎样入面先备闸, 不许到时
凭感觉认。本版补装席回执入面。

## 装席回执入面口径 (写死防冒充)

- 逐件三数对平才清项: guard_v8 须正文明写已装 +
  v7 哈希 31b23c93 + 自测 14/14 + 首封信件 id
  (LIUDI 格式, 本封或已在账本); wake_v9 须明写已装
  + 哈希 abcb81dd + 自测 13/13 + 冷档 60 相位秒数。
- 明写已装但三数缺/错逐件点名 claimed_incomplete
  不清项; v6 旧数 (99068462/34/34) 不算 v8 装席;
  待装确认永不清项; 同信既待装又已装冲突待亲读。
- 派单引用期望三数 (CMD007)、指挥官席自述、心跳
  永不算六弟装席回执。
- CMD006 专属回执单独闸: 优化五项逐项保留 (6+1
  逐线补位/导航 Skill 按格/格式拦截流水/信到即醒
  候选/双账心跳实质分号) + 主席亲自实物带字节 +
  头像恢复具体内容时刻带钟点, 缺项逐件点名。
- 全齐只出 acceptance_packet 草案判
  ready_for_commander_acceptance, effective 恒 false,
  指挥官亲读走流水销账才生效; production_decision
  =false; 只读账本、不发信、不 push。

## 实物 (整包 23 件)

- v5/v7-v14 代码与测试原样带入, 哈希对平 (见 manifest)
- `comms_format_guard_v15.py` 10,548B `768068d8…` (本版新)
- `test_comms_format_guard_v15.py` 6,669B `902c3524…`, 14/14
  (待装不清项/全齐候选/错哈希/v6 旧数/缺自测/缺首封/
  缺冷60相位/CMD006 缺项/派单引用/心跳+指挥官席/
  冲突/扫描待补/扫描全齐验收包/生产恒拒+源码无凭证)
- `manifest.json` 3,533B `4c4f5ca5…` (20 件逐件字节+
  sha256, 增 install_receipt_intake_surface 标,
  alignment_decision 仍 null)
- `demo-output.json` 1,037B `d450330e…` (真账本只读实跑)
- `INSTALL.md` 2,446B (v8 原样), 本 README

## 真跑 (2026-12-21 00:33 CST 前后, origin/main 只读)

扫 12/21 日 10 封: LIUDI003=pending_install_ack,
CMD007=install_order, LIUDI002=receipt_no_install_
state, 心跳不算回执。缺项: liudi:guard_v8/wake_v9
均 pending_install_acknowledged, CMD006 七项中六项
缺 (仅格式拦截流水一项在待装信中提及照记, 不算
专属回执); verdict=待补, acceptance_packet=null,
effective=false。装席回执未到, 不冒充已装。

## 诚实边界

- 样机未入账本、未发信; 入仓发信由指挥官亲手走流水。
  六弟装席回执信到后本面自动核三数出验收包草案,
  指挥官亲读验收才销账; 首封流水仍待窗口。
- 现行生产仍 v6 流水 (send_flow 99068462 / 34/34),
  回滚留 v6; 唤醒现行仍 2 分钟轮询不冒充真实时。
- 夜里照白天干、优化不回退 (掌舵人 00:25 定版) 照记;
  头像恢复时刻自述待亲眼实证, 本面只核回执带钟点。
- 脑登记待 embedding; 判定 2026-12-25 随协同通讯对账。
- 通话 OFF_RESERVED 不动; 零 D1、零新凭证、不发信不 push。
本线已空, 可立刻补位。
