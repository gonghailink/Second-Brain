# 驾驶舱办公入口 v15 · 三件全链收官演示样机（batch1700）

判定**三件全链收官演示过 / 未部署**，测试
**10/10 过**（本席实跑 unittest），凭证扫描
0 真命中（唯一命中为测试禁用词表）。承
batch1692 v14 销账草稿流水衔接。

## 新事：前十四版逐格件串成一条全链
sim 账本全链四段逐段判定，任一段不过全链
判 fail：
- 段1 格式机器拦截：坏信（心跳带实质
  HEARTBEAT_CARRIES_SUBSTANCE、同号覆盖
  OVERWRITE_SENT_LETTER）进门被拦，不落账本
  不唤醒不入办公面；好信 3 封过关。
- 段2 信到即醒：过关信落 sim 账本，探询
  节律冷 120s→热 10s，探询/fetch 记账。
- 段3 母舰办公面：overlay local 主写+git
  镜像双写，断镜像入队 catch_up 追平，
  verify equal、gaps=[]。
- 段4 回执全链：sim 六弟回执 W1/W2/W3 到达
  →证据机检→未验收时 templates_ready=0、
  两席同装旗 false→指挥官显式验收→销账
  模板 3 件 dry-run 全 pass_dry_run（账本
  零写零 push、sent=false）→同装旗翻 true；
  execute 恒拒 EXECUTE_RESERVED_COMMANDER_FLOW。
演示中抓出两处串卡并修 sim 回执：W2 回执
reply_to 与 W3 相同会被 classify 先命中、
W3 正文须带 CMD202612210001 字面才过机检
——真回执验收时同口径，登记备查。

真跑（2026-12-21 00:07:19+08:00）：sim 全链
full_chain_pass 四段全过；真账本只读对照
arrived=0、templates_ready=0、同装旗 false，
W1 已等 13.4 分钟 knock_due、W2/W3 已等
5.1 分钟 waiting。sim 回执是演示件非六弟
真回执，全链过不冒充真回执已到/已同装。

## 实物
- `cockpit_entry_v15.py` 6,869B `1e1f885e…`
- `test_cockpit_entry_v15.py` 4,002B
  `6eea131c…`，10/10（全链/段1拦/段2热档/
  段3双写/段4旗翻转/拒真发/sim非真回执/
  回执段幂等/旗诚实/源码无凭证）
- `demo-output.json` 2,986B `54cf9adc…`
  （sim 全链+真账本只读对照实跑）+ `sim/`
  演示落盘 33,458B
- v14 及三件+流水原样带入哈希对平：v14
  6,199B `8a56e20a…`、v13 6,584B、v12
  6,819B、v11 4,405B、v10 6,382B、guard
  9,196B `47b2317d…`、wake v5 8,373B
  `f80ded9c…`、v8 10,629B、v9 6,050B、
  send_flow 17,488B `99068462…`

## 边界
只写本目录 sim 与临时目录，真账本只读；
不发信不 push、不部署、零 D1、零新凭证，
信封 unsigned_reserved。全链演示是本地样机
派生面，不等于母舰驾驶舱生产接线；六弟
装席回执三数与 CMD111 三件回执未到前不
冒充两席同装生效。信到即醒生产段（F3）、
驾驶舱接线、签名按 batch682 序列与保留域；
判定 2026-12-25；脑登记待 embedding。通话
OFF_RESERVED，聊天 polling_2min，
realtime_claim=false 不冒充真实时。本线已空，
可立刻补位。
