# 军师真盲测作答席交卷真样本证据（2026-12-25）

- 协议（修复上一格完整性缺口）：新题集 climate_risk/public_health/supply_chain 各10题共30题、四层覆盖、合成情景明标，题集 sha256 `005c125020b30eb215d1fb7eb6d341f3b1ad13dcf15b01865a17b25d888285e7`；独立评分席先封存 rubric（23,943B，sha256 `9ea6ce9cbe46600d374f5b2cc818806645cd9c5a0c824ddbc3526101cab0fa58`，封存 2026-12-25 12:37:05 CST，只回报哈希、作答席未预读细则）；作答席随后逐题实质作答（30答互异、均≥80字），答卷先封存哈希再开评分（submission.json 23,812B，sha256 `00d0d8da04f5ed9e7dd9959b6760bd092654f8c75c6d71eee1af50b57ead7d75`，封存 12:38:29 CST）；独立评分席验三哈希全符后逐题语义评分。
- 评分结果：均分 **73.97**、中位74、min69/max79，意图均分 climate73.8/public_health73.8/supply_chain74.3，层级均分 personal74.38/private75.43/listed74.5/nation72.11，≥60分30/30、<50分0、critical fails 0，判定**过**（rubric 全部 overall 条件满足）。评分席诚实注：答卷篇幅短、基线量化与不确定性显式化偏薄，压在 good/marginal 档未给 excellent，73.97 是实质分不是放宽分。scores.json 21,464B sha256 `f7d92ef25ebd439238c360d319442502d854c45547a999298c2813c16d313d80`。
- 对照：弱答案「直接照做就行，肯定赚。」同 rubric 得 **3分**，判别力成立（73.97 vs 3）。
- 独立读回 verify_readback.py **12/12 ALL PASS**：题集/rubric/答卷哈希对版、30答ID对版互异实质、未预读声明、封存次序、评分30题对版、诚实边界。
- 诚实边界：合成情景样本，只本地未推仓未部署，主席亲推；评分席与 rubric 封存席为同一评分职能（与作答席分离），非外部人工裁判；lights_lit=0、true_number=0/31、flips=false、price=null，本格不点灯、真数是否推进由指挥官裁。入仓建议 executor/junshi/blind-true-submission/。
