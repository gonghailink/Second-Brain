# S2 语义阈值台真功能证据 2026-12-22

待指挥官验收，不自销账。本地样机，未部署，不改定版。

## 做成的工具
- 本体 `semantic_threshold_desk_2026_12_22.py` 4,603B sha256 `6203b318`：阈值录入校验（[0,1]、拒 NaN/Inf/布尔/字符串）、通过数模拟（读 threshold-ruling-prep 32 题 semantic_top 真数）、与现行 0.40 对比（pass_delta/新失败/新通过逐名）、sweep 扫描、record 提案录入（必填操作人+理由，落 ledger jsonl，恒 adopted=false）。
- 硬闸：winner/sealed_key/identity/unblind/adopted/ruling 字段整条拒收；模拟恒 `threshold_changed=false`，采纳须指挥官裁定；不读密封键，盲评真表未碰。
- CLI：`status | simulate <t>... | sweep <lo> <hi> <step> | record <t> <操作人> <理由>`。
- 状态件 `semantic-threshold-desk-status-2026-12-22.json` 1,101B sha `9cd2a210`，本体实跑生成。

## 实算（语义路单判模拟，非 BM25+RRF 全判定）
- 现行 0.40 → 通过 23；候选 0.44 → 21；0.46 → 20；0.50 → 19；sweep 0.38–0.52 单调不增。
- 与方案件 simulation 六档（0.40–0.50）通过数与 pass_ids 逐档对版。
- 盲评仍 0/64，阈值定版 0.40 未动，候选 0.44/0.46 未采纳，winner=null。

## 验证
- `verify-semantic-threshold-desk-2026-12-22.py` 2,598B sha `5c50436a`：实跑两遍均 33 pass / 0 fail（六档对版、对比一致性、sweep 单调、边界 0/1、拒收 10 类、CLI 真跑、拒收不落账）。
- 源方案件施工前后 sha 一致 `4ec2813d`（快照 /tmp/s2-threshold-bak/）。

## 边界
`ruling=null`、`productionReady=false`、`threshold_changed=false`、`adopted=false`；record 台账未建（无假提案入账）。

待指挥官裁：阈值候选 0.44/0.46 采纳与否、模拟口径是否入晨包、record 提案录入开工时点。
