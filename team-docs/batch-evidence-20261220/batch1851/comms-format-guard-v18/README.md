# 格式拦截 v18 · 真账本对照面样机 (batch1851)

判定: **真账本对照面样机过 / 真账本仍待装判
contrast_flaw_open, 不冒充装席/验收/同装生效**,
测试 **165/165 过** (本席实跑 unittest discover:
v7 14 + v8 12 + v9 13 + v10-v18 各 14), 凭证扫描
0 真命中 (命中仅拦截器凭证形态正则与各版测试
禁用词表本身)。

承 batch1847 v17 全链演示 151/151: sim 五段已串,
本版补真账本对照面——期望表对实况表逐行 diff。

## 对照口径 (写死防冒充)

- 期望表派生自已发令: 出站 CMD003 唤醒 v9 /
  CMD005 格式 v8 / CMD006 优化不回退 / CMD007
  现在装席四行; 回执期望 guard_v8 三数
  (31b23c93/14-14/首封 id)、wake_v9 三数
  (abcb81dd/13-13/冷60相位)、CMD006 七项
  (优化五项+主席亲自实物字节+头像恢复时刻)、
  指挥官销账信 reply 装席回执源信一行。
- 实况只认 v15/v16 入面核实: 待装照记判
  pending_install 不算 matched, 心跳永不算回执,
  派单引用期望三数不算回执, 同信待装+已装判
  conflict 待亲读, 缺项逐件点名; 已有销账信
  reply 的不是装席源信 (CMD004→LIUDI002)
  不算装席闭合, 单列 unexpected。
- 真账本映射 v17 sim 阶段只作对照标
  (S0 心跳/S1 待装/S2 单件/S3 全齐待验收/
  S4 销账实存), sim 不冒充真况、真况不因
  映射改判。
- unexpected 单列: 心跳对齐项、不可解析件、
  同 id 重复件 keep_both 不自动合并、非装席
  销账信、未覆盖实质信。
- 对照只报 diff: 不验收、不销账、不翻
  effective, production_decision=false, execute
  恒拒 EXECUTE_RESERVED_COMMANDER_FLOW。

## 实物 (整包 29 件)

- v5/v7-v17 代码与测试、INSTALL.md 原样带入
  24 件, 哈希逐件对平 drift=[]
- `comms_format_guard_v18.py` 8,786B `ed472155…`
  (本版新)
- `test_comms_format_guard_v18.py` 5,665B
  `5d769ec9…`, 14/14 (待装真形/出站齐/出站缺
  点名/全齐待销账/销账 S4/非装席销账不算/
  单件 partial/冲突/心跳 unexpected/CMD006
  partial/不可解析/重复 id keep_both/execute+
  生产拒/源码无凭证)
- `manifest.json` 4,564B `7d066f5b…` (26 件逐件
  字节+sha256 实算对平 mismatch=[], 增
  real_ledger_contrast_surface 标,
  alignment_decision 仍 null)
- `demo-output.json` 3,360B `23dbe9af…`
  (真账本只读实跑)
- `INSTALL.md` 2,446B (v8 原样), 本 README

## 真跑 (2026-12-21 00:36 CST 前后, origin/main 只读)

git archive 取 origin/main (72dd0b00) 当日 mesh
10 封只读对照: verdict=contrast_flaw_open,
chain_ok=true; diff_counts matched 4 (出站四令
全在) / pending_install 2 (guard_v8、wake_v9
均 LIUDI003 待装照记) / partial 1 (CMD006
七项中 1 项命中、六项缺) / missing_all 1
(装席销账信缺); sim_stage_contrast=
S1_pending_install_ack; unexpected 心跳对齐
LIUDI20261221001、非装席销账 CMD004→
LIUDI002、未覆盖实质 LIUDI002; verified 三项
全 null, effective=false。CMD007 装席令回执
仍待, 对照面过不冒充真回执到齐。

## 诚实边界

- 样机未入账本、未发信; 入仓发信由指挥官亲手
  走流水。六弟装席回执信到后本面逐行转
  matched, v16 出验收草案, 指挥官亲读走流水
  销账才生效; 首封流水仍待窗口。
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
