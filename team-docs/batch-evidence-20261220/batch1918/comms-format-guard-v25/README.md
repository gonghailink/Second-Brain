# 格式拦截 v25 · 真账本对照面样机 v2（batch1918）

判定：**对照面 v2 样机过 / 真账本装席令后回执队列为空判
contrast_flaw_open，不冒充装席/回执对平/同装生效**，
测试 **263/263 过**（本席实跑 unittest discover：
v7 14 + v8 12 + v9 13 + v10–v25 各 14），凭证扫描
0 真命中（命中仅各版测试禁用词表本身）。

承 batch1903 v24 全链演示 v2（249/249）。v18 对照面接
v16 全账本扫描、期望表只到 CMD007；本版新格＝真账本
对照面 v2：期望表扩到已发令六封（CMD003/005/006/007/
008 敲门/009 二敲），实况源升级 v22 队列面（只认装席令
后六弟实质信、逐卡最优态点名 from_letter），与 v18
全账本面并排对账。

## 实物（整包 43 件）

- `comms_format_guard_v25.py` 12,351B `7c356fe0…`（对照面 v2，本版新）
- `test_comms_format_guard_v25.py` 6,935B `4960949f…`，14/14
  （六令 matched 两敲非回执/待装令前 S1/心跳 unexpected/
  单件 S2/跨封 S3 闸拒/同封 S4/销账 S5/非装席销账不算/
  声称缺数 partial 点名/v18 对账成因/重复 id keep_both/
  now 必注入/execute+生产拒/源码无凭证）
- `manifest.json` 6,996B `ff62fcbc…`（40 件逐件字节+sha256
  实算，增 `real_ledger_contrast_surface_v2` 标，
  alignment_decision 仍 null）
- `demo-output.json` 5,195B `674b3429…`（真账本只读实跑）
- v5/v7–v24 代码与测试、INSTALL.md 原样带入 38 件，
  diff 对平 drift=[]（仅 manifest/demo/README 本版更新
  + v25 两件新增）

## 对照口径（写死防冒充）

- 期望行 11 行：出站六令 + guard_v8 三数
  （31b23c93/14-14/首封 id）+ wake_v9 三数
  （abcb81dd/13-13/冷60相位）+ CMD006 七项
  （优化五项+主席亲自实物字节+头像恢复时刻）+
  销账信 reply 装席源信 + 验收闸行。
- 敲门信（CMD008/CMD009）是命令不是回执：实存只清
  出站行，单列 knock_not_receipt，不清任何回执行。
- 令前待装照记在队列面判 no_receipt/missing_all、
  在 v18 全账本面判 pending_install/partial，
  cross_check_v18 逐行点名差异与成因
  before_install_order_excluded_in_queue——口径差
  不冒充冲突，待装不冒充装席。
- 心跳永不算回执；声称已装三数缺/错判 partial 逐项
  点名；冲突判 conflict 待亲读；重复 id keep_both；
  已有销账信 reply 非装席源信（CMD004→LIUDI002）
  不算装席闭合，单列 unexpected。
- 真账本映射 v24 sim 阶段（S0 心跳/S1 待装令前/
  S2 单件/S3 跨封/S4 同封齐/S5 销账实存）只作对照标，
  sim 不冒充真况、真况不因映射改判。
- 对照只报 diff：不验收、不销账、不翻 effective、
  production_decision=false、execute 恒拒
  EXECUTE_RESERVED_COMMANDER_FLOW，now 显式注入。

## 真跑（2026-12-21 00:55:58+08:00，只读真账本）

git archive 取 origin/main `4469b40c` 当日 mesh 12 封
（CMD 9/LIUDI 3）只读，now 显式注入：

- verdict=contrast_flaw_open，chain_ok=true（v24 全链）；
  diff matched 6（出站六令全在）/ missing_all 5
  （guard_v8、wake_v9、cmd006、销账信、验收闸），
  queue_ids=[]，sim_stage_contrast=S1_pending_before_order。
- cross_check_v18 三行：guard_v8/wake_v9
  pending_install→missing_all、cmd006
  partial→missing_all，成因均为
  before_install_order_excluded_in_queue。
- unexpected：心跳 LIUDI20261221001、敲门 CMD008/009
  非回执、非装席销账 CMD004→LIUDI002、重复 id 0。
- v18 面并排：contrast_flaw_open，diff matched 4 /
  pending_install 2 / partial 1 / missing_all 1，
  S1_pending_install_ack；草案闸判待补，两案均
  blocked_pending_receipts，effective=false。

CMD007 装席回执仍待，对照面过不冒充真回执到齐，
也不等于未开工。

## 边界

样机未入账本、未发信，入仓发信由指挥官亲手走流水；
现行生产仍 v6 流水（99068462/34/34），回滚留 v6，
唤醒仍 2 分钟轮询不冒充真实时；夜里照白天干、优化
不回退照记，头像恢复自述待亲眼实证；脑登记待
embedding，判定 2026-12-25；通话 OFF_RESERVED，
零 D1、零新凭证、不发信不 push。本线已空，可立刻补位。
