# 语义证据批1准备（2026-12-24，只本地，price=null）

图纸行：语义0/68。批1只备推仓面，**未推仓、未核 origin、未采集、未冻结**；语义仍 **0/68**、对照 **0/100**、身份 **0/90**。

## 批1范围（32件，合计 149792B）

核心决策/状态文档 + 机器件 + 对应闸/测试：候选计划、语料源计划、corpus实查、Exa路由/对齐冻结草案、追踪参数、三标记表式、冻结状态/签字/G7/判定人。金标模板大件、身份排期、试点、EDGAR、long-en、shelf、score/registry 留批2/3，避免一提交过大、漂移难对账。

| 文件 | 字节 | sha256前12 | 目标 | 回读 |
|---|---:|---|---|---|
| `README.md` | 1451 | `d90af130f44f` | `docs/evidence/semantic/README.md` | 未核 |
| `CANDIDATE-PLAN.md` | 7804 | `3354d2a42f4e` | `docs/evidence/semantic/CANDIDATE-PLAN.md` | 未核 |
| `CORPUS-SOURCE-PLAN.md` | 8847 | `743842c537ea` | `docs/evidence/semantic/CORPUS-SOURCE-PLAN.md` | 未核 |
| `corpus-check68.README.md` | 2995 | `5cd5554d55c1` | `docs/evidence/semantic/corpus-check68.README.md` | 未核 |
| `corpus-check68.csv` | 26329 | `35c941b4a2e4` | `docs/evidence/semantic/corpus-check68.csv` | 未核 |
| `EXA-ROUTE-DECISION.md` | 10348 | `dae31d8f1d72` | `docs/evidence/semantic/EXA-ROUTE-DECISION.md` | 未核 |
| `EXA-ID-ALIGN-FREEZE.md` | 13212 | `f521e05aaa16` | `docs/evidence/semantic/EXA-ID-ALIGN-FREEZE.md` | 未核 |
| `TRACKING-PARAMS-DRAFT.md` | 3954 | `4d0b5a1c0bd5` | `docs/evidence/semantic/TRACKING-PARAMS-DRAFT.md` | 未核 |
| `tracking-params.draft.json` | 3651 | `56b305a1617d` | `docs/evidence/semantic/tracking-params.draft.json` | 未核 |
| `THREE-MARKER-REPORT-FORMAT.md` | 4512 | `1db4bd35bc5a` | `docs/evidence/semantic/THREE-MARKER-REPORT-FORMAT.md` | 未核 |
| `three-marker-report.template.json` | 1960 | `e02470fdb5e8` | `docs/evidence/semantic/three-marker-report.template.json` | 未核 |
| `FREEZE-CHECKLIST-STATUS.md` | 4097 | `2cf756a09caf` | `docs/evidence/semantic/FREEZE-CHECKLIST-STATUS.md` | 未核 |
| `freeze-checklist-status.json` | 4151 | `2435cf314ae8` | `docs/evidence/semantic/freeze-checklist-status.json` | 未核 |
| `FREEZE-SIGNATURE-PREP.md` | 4059 | `c830eac8f434` | `docs/evidence/semantic/FREEZE-SIGNATURE-PREP.md` | 未核 |
| `freeze-signature.template.json` | 581 | `4e34a008826c` | `docs/evidence/semantic/freeze-signature.template.json` | 未核 |
| `G7-ALIGNMENT-PREP.md` | 3973 | `f9013499fb57` | `docs/evidence/semantic/G7-ALIGNMENT-PREP.md` | 未核 |
| `g7-alignment.json` | 815 | `a8c84d5f94f4` | `docs/evidence/semantic/g7-alignment.json` | 未核 |
| `JUDGE-SELECTION-PREP.md` | 4936 | `be942908084d` | `docs/evidence/semantic/JUDGE-SELECTION-PREP.md` | 未核 |
| `judge-selection.json` | 1339 | `faf7a6b36f55` | `docs/evidence/semantic/judge-selection.json` | 未核 |
| `check_freeze_checklist_status.py` | 3165 | `16aefce11d59` | `docs/evidence/semantic/check_freeze_checklist_status.py` | 未核 |
| `check_freeze_signature.py` | 3054 | `d5540010d052` | `docs/evidence/semantic/check_freeze_signature.py` | 未核 |
| `check_g7_alignment.py` | 7197 | `17b032d5e2bc` | `docs/evidence/semantic/check_g7_alignment.py` | 未核 |
| `check_judge_selection.py` | 3641 | `c2d08308bcda` | `docs/evidence/semantic/check_judge_selection.py` | 未核 |
| `check_three_marker_report.py` | 5400 | `66d0853685f9` | `docs/evidence/semantic/check_three_marker_report.py` | 未核 |
| `check_tracking_params.py` | 2069 | `41de9248ae8b` | `docs/evidence/semantic/check_tracking_params.py` | 未核 |
| `test_check_freeze_checklist_status.py` | 1776 | `13641e3b6752` | `docs/evidence/semantic/test_check_freeze_checklist_status.py` | 未核 |
| `test_check_freeze_signature.py` | 1581 | `29c325b4e851` | `docs/evidence/semantic/test_check_freeze_signature.py` | 未核 |
| `test_check_g7_alignment.py` | 2825 | `2afeb04a9abd` | `docs/evidence/semantic/test_check_g7_alignment.py` | 未核 |
| `test_check_judge_selection.py` | 1773 | `c2cc4a9bb1da` | `docs/evidence/semantic/test_check_judge_selection.py` | 未核 |
| `test_check_three_marker_report.py` | 2751 | `b85d0d094502` | `docs/evidence/semantic/test_check_three_marker_report.py` | 未核 |
| `test_check_tracking_params.py` | 898 | `d355b297f4be` | `docs/evidence/semantic/test_check_tracking_params.py` | 未核 |
| `test_corpus_check68.py` | 4648 | `aabc5872b921` | `docs/evidence/semantic/test_corpus_check68.py` | 未核 |

## 推仓纪律

- 主席亲手经 gw 推，raw 原文不预 base64，一提交一批；推前只读回读仓内 `docs/evidence/semantic/` 对账，漂移件点名不静默覆盖。
- 凭证值形态 grep：命中 0（[]）；增量改动重跑 `check_semantic_evidence_batch1.py`。
- 推后逐件回读字节/sha 对平本表，commit 回填；未回读不说落地。入仓只证准备留痕，不证采集/判定/冻结/钥匙已批。

## 推仓前核对（全未勾）

- [ ] 仓内现有清单只读回读对账
- [ ] 本批校验闸 PASS
- [ ] 主席亲手推仓并登记 commit
- [ ] 推后逐件回读对平
- [ ] 双账登记，真数 0/68 明标
