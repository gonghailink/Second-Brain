# 驾驶舱办公入口 v14 · 销账草稿流水衔接样机（batch1692）

判定**销账草稿流水衔接样机过 / 未部署**，测试
**11/11 过**（本席实跑 unittest），凭证扫描 0 真
命中（唯一命中为拦截器正则定义）。承 batch1686
v13 验收面。

## 新事：草稿补齐成流水模板，dry-run 过闸不代发
v13 销账草稿只有 switch_word/reply_to/title/
body/sent 五格，直接喂发信流水会被拦截器拦
（缺 from_member/to/evidence，ledger_hint/slot
无口径）。v14 把 accepted 卡草稿补齐成流水
模板：from_member=commander、to=liudi、
switch_word=销账、reply_to=回执 id、
ledger_hint=asset、slot=D、evidence 带回执 id+
机检判定+证据齐清单；模板不带 id/ts_bj，取号
max+1 与盖北京时归流水，防手填撞号。模板真跑
send_flow dry-run 过闸（pass_dry_run、账本零写
零 push、would_be_id 只预告不占号）；篡改
ledger_hint=mesh 实测被 BAD_LEDGER_HINT 拦下。
已有销账信的回执判 already_closed 防重复销账；
pass_with_flaw 缺口随 evidence 明标未闭合；
未验收/未到一律不生成模板。execute 恒拒
EXECUTE_RESERVED_COMMANDER_FLOW：真发是指挥官
亲手走流水，样机不代发、不自销账。
`two_seat_install_effective` 仍只在 W2 accepted
后翻 true。

真跑（2026-12-21 00:05:42+08:00，只读真账本）：
扫描 LIUDI 115 件、新候选 0；W1 已等 11.8 分钟
knock_due、W2/W3 已等 3.5 分钟 waiting；三件
not_arrived、templates_ready=0，不冒充已回/
已验收/已同装。模板/dry-run/防重复/缺口/
拒真发路径由单测临时账本实证。

## 实物
- `cockpit_entry_v14.py` 6,199B `8a56e20a…`
- `test_cockpit_entry_v14.py` 6,794B `f3177cbc…`，
  11/11（未到无模板/待验收无模板/模板字段齐/
  dry-run 过闸账本不变/篡改被拦/已销账防重复/
  缺口明标/拒真发/W2 旗/旗诚实/源码无凭证）
- `demo-output.json` 3,439B `93566820…`（真账本实跑）
- v13 及三件+流水原样带入哈希对平：v13 6,584B
  `f7fcb7e2…`、v12 6,819B `825fbbde…`、v11
  4,405B `b61523ef…`、v10 6,382B `b71e80eb…`、
  guard 9,196B `47b2317d…`、wake v5 8,373B
  `f80ded9c…`、v8 10,629B `ee4bfafd…`、v9
  6,050B `d6f257f7…`、send_flow 17,488B
  `99068462…`（batch1662 v6 同装包原样）

## 边界
真账本只读，不发信不 push、不部署、零 D1、
零新凭证；衔接面是本地样机派生面，不等于母舰
驾驶舱生产接线，dry-run 过闸不等于已销账。
六弟装席回执三数与 CMD111 三件回执未到前不
冒充两席同装生效。信到即醒生产段（F3）、
驾驶舱接线、签名按 batch682 序列与保留域；
判定 2026-12-25；脑登记待 embedding。通话
OFF_RESERVED，聊天 polling_2min，
realtime_claim=false 不冒充真实时。
