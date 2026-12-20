# 驾驶舱办公入口 v29 · 六卡真账本对照面样机（batch1798）

判定**对照面样机过 / flaw 未闭合 / 未部署**，
测试 **7/7 过**（本席实跑 unittest），凭证扫描
0 真命中（唯一命中为测试禁用词正则本身）。
承 batch1790 v27 六卡验收面（机检承 v26）；
batch1795 v28 全链并行施工未落盘，本版不冒充
已读 v28，口径照 v26/v27 在册定义施工。

## 对照口径（写死防冒充）
- 期望表（出站信出处+逐卡期望项）对实况表
  （真账本命中/缺项/flaw/验收态）逐卡 diff：
  matched / matched_with_flaw（flaw 不消失）/
  partial（missing 逐项点名）/ missing_all；
- unexpected 单列：心跳对齐项、未覆盖任何卡的
  实质信、canonical 撞号组（keep_both 待亲读，
  不自动合并/覆盖/去重）；
- 头像恢复单列对照行，自述不算恢复，掌舵人
  亲眼具体内容为最终证据；
- 对照只报 diff 不改判：机检/验收/生效旗承
  v27，对照面不翻旗不销账不发信。

## 真跑（2026-12-21 00:28:22+08:00，只读真账本）
verdict=contrast_flaw_open，diff_counts=
matched_with_flaw 2 / partial 1 / missing_all 3：
- W1 matched_with_flaw 7/7，already_closed
  （CMD004 销账）；
- W2 matched_with_flaw 3/3，already_closed，
  覆盖信 LIUDI202612210002；
- W3 partial 3/4，missing=[flow_first_sent]，
  流水首封仍待窗口；
- W4 missing_all 0/3（等 15.5 分 knock_due），
  唤醒 v9 三数全缺；
- W5 missing_all 0/3（等 4.5 分 waiting），
  格式 v8 三数全缺；
- W6 missing_all 0/11（等 2.9 分 waiting），
  夜照白天优化不回退回执未到，十一项全缺；
- unexpected：历史 canonical 撞号 9 组
  （12-19/20 旧号存量）+ 心跳对齐项 1
  （LIUDI20261221001，心跳不算回执）；
- 头像行 missing_all，waiting_avatar_recovery
  arrived=false；四生效旗全 false。

## 实物
- `cockpit_entry_v29.py` 6,020B `a63ccdb1…`
- `test_cockpit_entry_v29.py` 3,039B
  `9695ca05…`，7/7（matched/带 flaw/partial
  点名/missing_all/canonical 化/真账本面
  六卡 diff 对平+unexpected 含心跳/源码无凭证）
- `demo-output.json` 7,031B `8c36f891…`
  （真账本只读实跑）
- v27 及链原样带入哈希对平：v27 7,218B
  `e574479c…`、send_flow 17,488B `99068462…`
  等（v8–v27+guard+wake，22 件；本包共 26 件）

## 边界
真账本只读，不发信不 push、不部署、零 D1、
零新凭证。对照面是本地样机派生面，不等于
母舰驾驶舱生产接线；diff 只报不改判，验收以
指挥官亲读销账为准。W3 流水首封、W4 唤醒
三数、W5 v8 三数、W6 夜照白天回执、头像
恢复五件 flaw 未闭合前不冒充两席全同装/
已恢复白天打法。信到即醒生产段（F3）、驾驶舱
接线、签名按 batch682 序列与保留域；判定
2026-12-25；脑登记待 embedding。通话
OFF_RESERVED，聊天 polling_2min，
realtime_claim=false 不冒充真实时。
本线已空，可立刻补位。
