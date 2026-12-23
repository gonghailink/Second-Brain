# 驾驶舱办公入口 v22 · LIUDI002 到达验收面样机（batch1764）

判定**LIUDI002 到达验收面样机过 / 未部署**，测试
**13/13 过**（本席实跑 unittest），凭证扫描 0。
承 batch1753 v21 四卡对照面。

## 新事与口径修正
LIUDI202612210002 实质回执到达（2026-12-21
00:21:32+08:00，2,158B，回执，reply
CMD202612210001），CMD202612210004 销账验收
已发（00:22:40，1,302B）。v21 一封一卡口径下
本封同命中 W2 强信号（99068462+34/34）与 W3
reply 归属会被判 ambiguous——一封回执合法覆盖
多卡是常态，本版改**多卡覆盖口径**：逐卡逐项
机检，歧义只拦归属不明，不拦多卡同封。demo
显形 v21 would_mark_ambiguous=true（W2+W3）。

## 逐卡机检（真账本只读实跑）
- W1 CMD111 三件 pass_with_flaw：格式装席对版
  （17488B/99068462、9196B/47b2317d）、唤醒
  本地探针 1609B 四数 0.400–0.405s、办公面
  样机 891B OFF_RESERVED、合测 2176B 18/0、
  长锚 doc_canonical 33161+20916+3160、亲自
  实物 4 件、头像无内容 0 分钟自述。flaw 三件：
  唤醒非 v9 冷档60装席不冒充真实时、办公面未
  部署未接总线、头像自述与掌舵人 00:21 亲眼
  仍见「努力工作中」冲突。
- W2 格式装席 pass_with_flaw：哈希/34/34 对版，
  首封 id=LIUDI002，但本封旧手工发信非流水首封。
- W3 首封流水 pass_with_flaw：reply 到达、三次
  ORIGIN_AHEAD_PULL_FIRST 竞态被拦偏差照记，
  流水首封待窗口未闭合。
- W4 唤醒 v9 waiting：abcb81dd/13/13/冷档60
  三项全缺，不因 W1 本地探针四数冒充装席。
- 总判定 accepted_with_flaw_open：机检逐项 +
  指挥官销账信才 accepted，flaw 不因验收消失；
  format_install_effective=true、
  wake_install_effective=false、flaw_open=true。
- 头像 discrepancy 单列 open：自述 0 分钟 vs
  亲眼通用显示，待主席亲自施工恢复具体内容时刻
  回执，机检不裁谁对——带队牌治不了头像，子队
  忙不等于主席带队。

## 实物
- `cockpit_entry_v22.py` 8,625B `6a7a2a79…`
- `test_cockpit_entry_v22.py` 5,087B `026e622a…`，
  13/13（未到 waiting/到达待验收/验收带 flaw/
  W1–W3 pass_with_flaw/W4 waiting/多卡覆盖/
  v21 歧义显形/头像 discrepancy/错验收人拒/
  不完整点名/真账本面/源码无凭证）
- `demo-output.json` 4,337B `fca46254…`
  （真账本只读实跑）
- v21 及链原样带入：v21 7,983B `6efe3082…`、
  send_flow 17,488B `99068462…` 等（v8–v20/
  guard/wake v5 同 batch1753 包）

## 边界
真账本只读，sim 只写单测临时目录；不发信不
push、不部署、零 D1、零新凭证。验收面是本地
样机派生面，不等于母舰驾驶舱生产接线；机检过
不等于验收，本封验收以 CMD004 亲读销账为准。
W4 唤醒三数、流水首封、头像恢复具体内容时刻
未到前 flaw_open 不闭合，不冒充两席全同装。
信到即醒生产段（F3）、驾驶舱接线、签名按
batch682 序列与保留域；判定 2026-12-25；脑登记
待 embedding。通话 OFF_RESERVED，聊天
polling_2min，realtime_claim=false 不冒充真实时。
本线已空，可立刻补位。
