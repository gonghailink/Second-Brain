# 驾驶舱办公入口 v11 · 首封流水信入办公面演示（batch1677）

判定**首封流水信入办公面演示过 / 未部署**，测试 **10/10 过**
（本席实跑 unittest），凭证扫描 0 真命中。承 batch1669
v10 三件整合（拦截/唤醒/办公面）。

## 新事：真首封信走完整流水
指挥官首封经发信流水真发出的信 `CMD202612210001`
（2026-12-21 00:02:12+08:00，switch 接上，slot D，
ledger_hint asset，reply LIUDI202612200108，账本提交
8b5293a0）此前只在账本里；本版从真账本**只读**读入
（1,654B，sha256 `39f73b1f…`，演示前后哈希一致、
真账本零触碰），出处七字段核对后喂进 v10
OfficePipeline 的 sim 流水：
1. 格式机器拦截 validate 零错放行（坏 ledger_hint 曾在
   真发信时被流水拦下两次，本信为修正后过关版）；
2. 落 sim 账本 + 唤醒节律冷 120s → 热 10s，探询/fetch
   各记 1；
3. 办公面 overlay 双写 dual_ok（seq 1，local/镜像
   sha256 一致 `b4aab6c1…`，verify equal、gaps=[]），
   生成办公卡：聊天未读 liudi 1 封（polling_2min）、
   工单 in_progress（下一步证据=LIUDI 装席回执三数+
   CMD111 三件实物）、五灯 human/data 绿、model/money
   灰不冒充、system 黄（样机未部署）。
同信重放演练：第二遍被 OVERWRITE_SENT_LETTER 拦下，
审计仍 1 条不重复——已发不覆盖在办公面入口同样成立。

## 实物
- `cockpit_entry_v11.py` 4,405B `b61523ef…`（新件：
  load_first_flow 出处核对 / office_card / 演示编排）
- `test_cockpit_entry_v11.py` 4,881B `c88d7141…`，10/10
  （出处/缺件诚实报错/出处不符拒/全流水/办公卡/重放
  拦审计不重复/源信零触碰/疑似凭证篡改拦/verify/
  源码无凭证材料）
- `demo-output.json` 2,980B `36e6bd5f…`（真首封信实跑）
- 三件+v10 原样带入哈希对平：guard 9,196B `47b2317d…`、
  wake v5 8,373B `f80ded9c…`、v8 10,629B `ee4bfafd…`、
  v9 6,050B `d6f257f7…`、v10 6,382B `b71e80eb…`
- `sim/` 演示落盘（sim 账本首封信 + overlay 双写）

## 边界
只读真账本、只写本目录 sim 与临时目录；不 push、
不部署、零 D1 写、零新凭证，信封 unsigned_reserved。
办公卡是本地样机派生面，不等于母舰驾驶舱生产接线；
六弟装席回执三数与 CMD111 三件回执未到前，不冒充
两席同装生效。信到即醒生产段（webhook/门铃 F3）、
驾驶舱面接线、签名按 batch682 序列与保留域；判定
2026-12-25；脑登记待 embedding。通话 OFF_RESERVED，
聊天 polling_2min，realtime_claim=false 不冒充真实时。
