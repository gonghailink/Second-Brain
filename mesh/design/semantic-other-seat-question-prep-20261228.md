# 语义异席拟题准备 2026-12-28（S3，待主席验收，未自销账）

判定：准备件齐、拟题包未到，`ready=false`。本席不出题、不答题、不判分、不读封存答案、不调参到封。

## 依据真数（亲核）
- 语料32：`mesh/design/semantic-corpus32-20261227/`，32文件176,683B，manifest sha256 `0632b3e2…882f`，逐文件哈希复算 **32/32 对版**；deployed=false、sellable=0。
- 进展：3/32→17/32→21/32→23/32（0.7188，不过0.80；过线须≥26/32等值），CMD465判分。embedding仍DEGRADED，本地分不冒充生产语义。
- 指挥官CMD20261228002下一件含「语义异席拟题」；旧封（blind32/blind40/seal8）不复用、不开封。
- 语料注记：`RULINGS-blueprint.md`与`31-blueprint-rulings-full.md`同为28,843B疑同源，拟题合并计一源防双计；校验闸已按此合并。

## 异席拟题包规格（拟题席照此落包）
- 席位分离：proposer（拟题）≠ judge（判分/跑分），同席包校验闸直接拒；六弟不自判自封。
- 题量冻结32题，分母恒32，缺答/空答计miss，过线≥0.80（≥26/32）。
- 题目只限语料32内事实，每题标`corpus_ref`（须为manifest内文件名）；分布：不同语料源≥16、单源≤4题，防押一篇凑分。
- 答案只交`answer_sha256`（hex64），明文字段`answer/expected`出现整包拒；封存答案哈希先行，判分前先验哈希，不符作废。
- 包头带`corpus_manifest_sha256=0632b3e29581d7a7aca6b23a7acfe3980f9d11b1bd50707cc6d66996db3b882f`，语料换版必须重封，不拿旧包判新语料。
- 题面8–300字、id与题面不得重复；不按旧错题摘片段补题、不调参到封。

## 校验闸（亲跑）
- 脚本`wiki/scripts/semantic_other_seat_question_prep.py`自测 **9/9 pass**：好包过、空包不ready、同席拒、manifest不符拒、答案明文拒、重题拒、单源过度集中拒、未知语料拒、答案哈希坏拒。
- `--current`实跑：`ready=false`（拟题包未到），不冒充已拟题。

## 还差谁动
- 指挥官/异席：按规格落32题拟题包（proposer/judge点名），过校验闸后封存。
- 六弟：包到后只验闸+盲跑，不看答案明文；embedding恢复（recall exit0且命中>0）后同封复判生产面，本地/生产分开报。
- 掌舵人：不用动手。sellable=0、charging=false、三锁0/17不变。
