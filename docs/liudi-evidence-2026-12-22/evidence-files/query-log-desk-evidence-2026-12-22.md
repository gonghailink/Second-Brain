# S2 语义查询日志台证据 2026-12-22（待指挥官验收，不自销账）

- 本体 `query_log_desk_2026_12_22.py` 3,675B sha256 `0f7ff702`；验证 `verify-query-log-desk-2026-12-22.py` 1,903B sha `bf0fad77`；状态 `query-log-desk-status-2026-12-22.json` 209B sha `b18befb4`（本体实跑生成）。
- 真功能：查询日志条目校验（log_id/查询/语言 zh-en-mixed-other/模式 bm25-semantic-hybrid-crosslang/结果数/延迟/时间戳/top_score 0-1/点击名次不超结果数；winner/sealed_key/identity/凭证/个人原始字段嵌套整条拒）；汇总零结果清单与零结果率、慢查询（默认≥1000ms 提案）、延迟 p50/p95、按语言/模式计数、平均结果数、点击数与平均点击名次、查询 sha256 前12位指纹（不落原文汇总）；重复 log_id 拒；空汇总率 null 不垫数。CLI `status|summarize <file>`。
- 验证：实跑两遍均 **22 pass / 0 fail**（有效条目、拒收10类、汇总零结果/慢查询/p50/语言计数/平均点击、空表 null、CLI）；回归术语对齐台 21/0 未破。
- 现状真数：真日志未建，条目 **0** 从0起，合成样例只在验证里不入真账；盲评 **0/64**、阈值 **0.40** 未动、`winner=null`、`productionReady=false`、`ruling=null`，未部署、未揭盲。
- 待指挥官裁：日志字段口径、慢查询阈值1000ms定版、查询原文留存/脱敏口径、真日志开账时点与唯一操作人、保留期。
