# 驾驶舱办公入口 v30 · 六卡全链演示样机（batch1805）

判定**全链演示样机过 / 真况 flaw 未闭合 / 未部署**，
测试 **8/8 过**（本席实跑 unittest），凭证扫描
0 真命中（唯一命中为测试禁用词正则本身）。
承 batch1798 v29 六卡真账本对照面（机检承
v26/v27 六卡：W1 CMD111 三件 / W2 格式 v6 装席 /
W3 首封流水 / W4 唤醒 v9 三数 / W5 格式 v8 三数 /
W6 夜照白天优化不回退）。

## 全链口径（写死防冒充）
期望项取自真账本 v27 在册定义，sim 四段逐段
过 v29 diff 口径，与真账本对照面分开标：
- 段1 只有心跳：六卡 missing_all，心跳不算回执；
- 段2 部分到达：W1/W2 matched_with_flaw、
  W3 partial 点名 flow_first_sent、W4/W5/W6
  missing_all，与真况同形，sim 不冒充真回执；
- 段3 六卡到齐未验收：全 matched、模板 ready 6、
  sent=false、四生效旗全 false，机检到齐≠验收；
- 段4 指挥官显式验收：全 matched 无 flaw 才翻
  四生效旗；带 flaw 变体验收拒
  （not_all_matched_accept_refused）旗不翻；
  非指挥官验收拒（non_commander_accept_refused）。

## 真跑（2026-12-21 00:30:35+08:00，只读真账本）
verdict=full_chain_demo_pass_real_flaw_open：
- sim 六段（s1/s2/s3/s4/s4b/s4c）diff 与旗
  逐段对平，s4 四旗翻 true、其余段全 false；
- 真账本对照 contrast_flaw_open，diff=
  matched_with_flaw 2 / partial 1 / missing_all 3，
  与 v29 真跑同形：W3 流水首封、W4 唤醒三数、
  W5 v8 三数、W6 夜照白天回执仍缺；
- 头像行 missing_all，恢复未到；四生效旗全
  false；unexpected 含历史 canonical 撞号 9 组
  + 心跳对齐项 1（keep_both 待亲读）。

## 实物
- `cockpit_entry_v30.py` 5,465B `c11c1c14…`
- `test_cockpit_entry_v30.py` 3,023B
  `5f5504a1…`，8/8（段1 心跳/段2 partial 点名/
  段3 未验收旗 false/段4 验收翻旗/带 flaw 拒/
  非指挥官拒/真账本对照分开标/源码无凭证）
- `demo-output.json` 20,119B `8e020213…`
  （sim 四段+真账本只读实跑）
- v29 及链原样带入哈希对平：v29 6,020B
  `a63ccdb1…`、send_flow 17,488B `99068462…`
  等（v8–v29+guard+wake，23 件；本包共 27 件）

## 边界
真账本只读，sim 只在内存构造卡面，不发信不
push、不部署、零 D1、零新凭证。全链演示是
本地样机派生面，不等于母舰驾驶舱生产接线；
sim 到齐/翻旗不冒充真回执到齐/两席同装生效，
验收以指挥官亲读销账为准。W3 流水首封、W4
唤醒三数、W5 v8 三数、W6 夜照白天回执、头像
恢复五件 flaw 未闭合前不冒充已恢复白天打法。
信到即醒生产段（F3）、驾驶舱接线、签名按
batch682 序列与保留域；判定 2026-12-25；脑登记
待 embedding。通话 OFF_RESERVED，聊天
polling_2min，realtime_claim=false 不冒充真实时。
本线已空，可立刻补位。
