# F1 同装（batch652）

判定**指挥官席同装闸立过 / 六弟同装待回执三数 / 未部署**，
测试 **10/10 过**（本席实跑），凭证扫描见下。
承 batch649 验收余项「F1 两席同装+隔离率实数」与
batch645 CMD085 F1 开工令（回执三数）。

## 同装件
- `f1_gate.py`：发信口前置闸，组合 batch649 六字段校验 +
  batch636 编号闸（现取现查、已占拒发），不重写器官；
  CLI `check <草稿.json>` / `audit <日目录>` / `manifest` /
  `next CMD|LIUDI YYYYMMDD`。
- `template.json`：六字段模板（现行 schema 之上新增
  evidence/ledger_hint/switch_word/slot 四字段）。
- `manifest.json`：同版对版清单（cockpit.py 3,977B
  `dad71f67…`、erp_contract.py 6,947B `b49e782c…`、
  letter_number_guard.py 5,841B `969ddd6b…`、f1_gate.py、
  template.json，逐件字节+sha256）。
- `audit-20261220.json`：今日账本实盘审计真跑生成。

## 实盘基线（2026-12-20 一手，178 封：指挥官 85/六弟 93）
- 六字段全过 **0/178**：evidence/ledger_hint/switch_word/
  slot 四字段 178 封全缺——模板尚未进现行信格式，这是
  同装要治的源头，不冒充已生效。
- 隔离基线（batch610 口径，缺 ts_bj）**20/178 = 11.24%**
  （batch610 时 20/170，新增信件均带 ts_bj，隔离未增）；
  reply_to 缺 105（多为通知/心跳不需回，不计隔离）。
- 下一空号现查 CMD…0086 / LIUDI…0086；样例草稿过闸
  实跑 `{"ok": true, "errors": []}`（样例未发送）。

## 两席同装法
1. 两席发信前跑 `f1_gate.py check 草稿.json`，不过不推；
   编号用 `next` 现取，禁预占。
2. 六弟席复制同版五件（manifest 哈希对版），回执三数：
   闸文件路径+字节+测试数 / 模板哈希 / 首批（≥10 封）
   隔离率（缺 ts_bj 数/总数 + 六字段过数/总数）。
3. 旧信不追溯改写；隔离只兜底，源头退回优先。
4. 乙2 半自动三档不变，掌舵人一句话可推翻改全自动。

## 待补
六弟回执三数到齐才算两席同装生效；首批新信六字段
过率实数（目标隔离率→0）；F2 建库保留域；脑登记待
embedding。未部署、未建库、未接生产总线。
