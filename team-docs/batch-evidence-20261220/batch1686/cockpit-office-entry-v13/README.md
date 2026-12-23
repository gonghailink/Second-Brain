# 驾驶舱办公入口 v13 · 回执验收面样机（batch1686）

判定**回执验收面样机过 / 未部署**，测试 **11/11 过**
（本席实跑 unittest），凭证扫描 0 真命中（唯一命中
为测试禁用词表）。承 batch1680 v12 等待面。

## 新事：到达之后机检证据，不自销账
v12 只标 arrived；v13 对三件待回执逐件按证据
清单机检正文：
- W1 CMD111 三件：实物路径/字节/测试数/长锚
  种类路径字节/亲自实物件数/头像无内容分钟；
- W2 装席三数：哈希 99068462/自测 34/34/首封
  LIUDI 号（明标「待首封」判 pass_with_flaw，
  缺口不闭合不冒充齐）；
- W3 首封接上：reply_to 须真等
  CMD202612210001（正文提及不算）+长锚三数。
判定四档：not_arrived 不预判 / pass /
pass_with_flaw / fail 逐项点名缺什么。机检过
只是 arrived_pending_commander_acceptance，须
指挥官亲读原文显式 accept 才 accepted 并生成
销账信草稿（只生成不发送，发信走流水）；非
指挥官验收、机检 fail 强验收均拒。
`two_seat_install_effective` 只在 W2 accepted
后翻 true，机检全过未验收仍 false。

真跑（2026-12-21 00:04:46+08:00，只读真账本）：
扫描 LIUDI 115 件、新候选 0；W1 已等 10.9 分钟
knock_due、W2/W3 已等 2.6 分钟 waiting；三件
not_arrived，不冒充已回/已验收/已同装。到达/
缺证据/缺口/验收/拒验收路径由单测临时账本实证。

## 实物
- `cockpit_entry_v13.py` 6,584B `f7fcb7e2…`
- `test_cockpit_entry_v13.py` 5,704B `034eec17…`，
  11/11（未到不预判/W1 过待验收/缺证据点名/
  待首封缺口/验收生成草稿不发送/非指挥官拒/
  fail 拒验收/W3 reply_to 真核/心跳不算/旗诚实/
  源码无凭证）
- `demo-output.json` 2,862B `0801fe4a…`（真账本实跑）
- v12 及三件原样带入哈希对平：v12 6,819B
  `825fbbde…`、v11 4,405B `b61523ef…`、v10
  6,382B `b71e80eb…`、guard 9,196B
  `47b2317d…`、wake v5 8,373B `f80ded9c…`、
  v8 10,629B `ee4bfafd…`、v9 6,050B `d6f257f7…`

## 边界
真账本只读，不发信不 push、不部署、零 D1、
零新凭证；验收面是本地样机派生面，不等于母舰
驾驶舱生产接线，机检不代指挥官亲读验收。六弟
装席回执三数与 CMD111 三件回执未到前不冒充
两席同装生效。信到即醒生产段（F3）、驾驶舱
接线、签名按 batch682 序列与保留域；判定
2026-12-25；脑登记待 embedding。通话
OFF_RESERVED，聊天 polling_2min，
realtime_claim=false 不冒充真实时。
