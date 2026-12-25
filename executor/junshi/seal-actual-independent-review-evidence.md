# 军师SEAL实件与独立复核真样本证据（2026-12-25）

- SEAL实件 `SEAL.json` 3332B sha256 `21cd49b768836a1f56520496dea9809b253b8eb5e253e4303bce464b66a68753`（recorded_at为登记时戳,复跑会变,四件源哈希不变）：由题集/rubric/答卷/评分四件实物现算哈希登记,非`SEAL.template.json`改写；明标与旧模板规差（模板10题五维25/25/20/20/10,本实件30题六维15/20/15/15/20/15）。
- 四件源哈希：questions `005c125020b30eb215d1fb7eb6d341f3b1ad13dcf15b01865a17b25d888285e7` / rubric `9ea6ce9cbe46600d374f5b2cc818806645cd9c5a0c824ddbc3526101cab0fa58` / submission `00d0d8da04f5ed9e7dd9959b6760bd092654f8c75c6d71eee1af50b57ead7d75` / scores `f7d92ef25ebd439238c360d319442502d854c45547a999298c2813c16d313d80`；时序题集12:34→rubric封存12:37:05→答卷封存12:38:29 CST。
- 独立复核 `independent-review.json`：不信摘要全重算 **19/19**——三哈希对manifest、字节对版、交叉引用、时序、30题ID/意图/层级对齐、答卷互异实质、rubric权重和100、维度分不超权重、逐题总分重算、均分73.97/中位74/min69/max79与意图层级均分重算对版、过线条件、弱对照3分、内存篡改一字节哈希可检。判定 **REVIEW_PASS_WITH_GAPS**。
- 缺口不掩盖：出题方身份实物未登记（三方全分离未证）、评分席与rubric封存席同一评分职能、无issued存档、无file access log（未预读只有答卷声明）、合成情景非真实任务、未登记results.jsonl。
- 独立读回 `verify_readback.py` **9/9 ALL PASS**（含复跑build后仍过）。
- 诚实边界：只本地未推仓未部署,主席亲推；lights_lit=0、true_number=0/31、flips=false、price=null,不点灯,真数是否推进由指挥官裁。入仓建议 `executor/junshi/seal-actual-independent-review/`。
