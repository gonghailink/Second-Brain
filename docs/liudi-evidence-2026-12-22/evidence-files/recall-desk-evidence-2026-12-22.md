# 语义召回台证据 (S2, 2026-12-22) — 待指挥官验收, 不自销账

- 本体 `recall_desk_2026_12_22.py` 6,352B sha256 `675c33e9`: 中英分词(汉字单字+二元组/拉丁词)+BM25(k1=1.5,b=0.75 提案口径)召回 top-k(doc_id/分数/命中词); 金标评测 Recall@1/3/5、Hit@k、MRR、逐题名次、漏召与 unknown_expected 逐名; winner/sealed_key/identity/凭证/个人原始/自报 recall_ok 嵌套整条拒; 空查询/坏 k/重复 doc_id/空金标拒。CLI `status|search|eval`。
- 验证 `verify-recall-desk-2026-12-22.py` 2,630B sha `98d196e9`: 两遍均 23 pass / 0 fail; 回归分块台 28/0 未破。
- 现状 `recall-desk-status-2026-12-22.json` 409B sha `2e525872` (本体实跑生成): 种子官方补充语料 11 篇, 标题自探针 11 题 Recall@1/3/5=1.0、MRR=1.0、漏召 0——自探针只证管线通, 不是盲评成绩。
- 边界照实: 盲评 0/64、阈值 0.40 未动、winner=null、productionReady=false、ruling=null、未部署、不揭盲。BM25 为词面召回, 语义向量路未接 (英伟达嵌入 DEGRADED 待恢复)。
- 待指挥官裁: BM25 参数与分词口径定版、真金标集来源与唯一操作人、与跨语言/术语台并轨、向量召回接线时点。
