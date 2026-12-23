# S2 语义归因台证据 2026-12-22（待指挥官验收，不自销账）

- 本体 `attribution_desk_2026_12_22.py` 4818B sha256 `e0f6afc6`
- 验证 `verify-attribution-desk-2026-12-22.py` 2674B sha `6c8b6b9e`，实跑两遍均 23 pass / 0 fail
- 状态 `attribution-desk-status-2026-12-22.json` 260B，本体实跑生成

真功能：逐文档信号贡献实算（bm25/semantic/fusion/rerank 加权归一）、总分对阈值0.40余量、主导/最弱信号、查询词命中/缺失与覆盖率、落选原因逐名（词缺失/低覆盖/语义低于阈值/bm25弱/跨语言/分块过长稀释/过短）、批量汇总命中率与原因计数；winner/sealed_key/identity/凭证等字段嵌套整条拒，永不揭盲。

现状真数：真归因条目 0 从0起，合成样例只在验证里不入真账；盲评 0/64、阈值0.40未动、winner=null、productionReady=false、ruling=null。未部署。

待指挥官裁：信号权重口径、原因阈值（bm25弱0.2/分块4000·80）定版、真归因条目入台时点与唯一操作人。
