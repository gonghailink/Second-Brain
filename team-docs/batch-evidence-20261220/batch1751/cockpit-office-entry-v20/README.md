# 驾驶舱办公入口 v20 · 四卡全链演示样机（batch1751）

判定**四卡全链演示过 / 未部署**，测试
**13/13 过**（本席实跑 unittest），凭证扫描
0 真命中（唯一命中为测试禁用词表）。承
batch1741 v19 W4 验收面——前版四卡各自成面，
本版串成一条全链并排演示，不改前版一字。

## 四卡与全链
- W1 CMD111 三件 / W2 格式拦截装席 / W3
  首封接上（v12–v14）+ W4 唤醒候选包装席
  （v18/v19）同面：每卡 state/机检 verdict/
  回执 id/模板 ready/flaw_open 一行对齐；
  心跳面并排，心跳永不算任一卡回执。
- sim 四段：①只有心跳 waiting_all（到达0/
  模板0/旗全 false）→②四回执到齐未验收
  arrived_all_pending_acceptance（模板0/旗
  全 false）→③指挥官显式验收 accepted_all
  （四模板 dry-run 全 pass_dry_run、严格同装
  旗+唤醒旗翻 true、sent 全 false）→④缺口
  变体（W2 待首封+W4 待装）
  accepted_all_with_flaw_open，严格旗/唤醒
  旗不翻。full_chain_pass=true，四段全过。
- 独占守卫：同一回执 id 被两卡以上认领标
  duplicate_receipt_ids、全链不判过，待指挥
  官亲读定归属；双旗分开（two_seat 沿 v13
  口径、guard_strict 只在 W2 pass 无缺口且
  accepted 翻、wake 沿 v19）。

## 真跑（2026-12-21 00:23 前后，只读真账本）
演示期间六弟实质回执 LIUDI202612210002
（00:21:32）到账：一封合回执同认三卡，
duplicate 守卫当场显形——W1 机检 pass、
W3 pass、W2 fail（缺「首封经流水信件 id
或待首封」：正文写流水首封待窗口、三次被
ORIGIN_AHEAD_PULL_FIRST 拦后旧手工发信，
偏差照记）；W4 未到 knock_due。指挥官已
发 CMD202612210004 销账该回执（already_
closed），本面 templates_ready=0、
guard_strict/wake 旗仍 false，不冒充严格
同装/唤醒同装。sim 回执是演示件，全链过
不冒充真回执四卡齐。

## 实物
- `cockpit_entry_v20.py` 13,239B `028af1fb…`
- `test_cockpit_entry_v20.py` 6,755B
  `04341902…`，13/13（四段全链/心跳等待/
  到齐未验收/验收四模板/缺口旗不翻/非指挥
  官拒/未到验收无模板/部分到达/mega 独占
  守卫/四卡异号/execute 恒拒/真账本只读/
  源码无凭证）
- `demo-output.json` 6,170B `fda7aa9f…`
  （sim 四段+真账本只读对照）+ `sim/` 落盘
- v19 及前版原样带入哈希对平：v19 9,848B
  `032d0b07…`、v18 7,966B、v14 6,199B、
  guard 9,196B `47b2317d…`、wake v5
  8,373B、send_flow 17,488B `99068462…`

## 边界
真账本只读，sim 只写本目录；不发信不 push、
不部署、零 D1、零新凭证，信封
unsigned_reserved。四卡全链是本地样机派生
面，不等于母舰驾驶舱生产接线；机检过不等
于验收，须指挥官亲读显式 accept；W2 首封
缺口与 W4 回执未闭合前不冒充严格同装/
唤醒同装。信到即醒生产段（F3）、驾驶舱
接线、签名按 batch682 序列与保留域；判定
2026-12-25；脑登记待 embedding。通话
OFF_RESERVED，聊天 polling_2min，
realtime_claim=false、production_decision=
false 不冒充真实时。本线已空，可立刻补位。
