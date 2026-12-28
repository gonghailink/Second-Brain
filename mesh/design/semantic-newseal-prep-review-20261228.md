# 语义新封准备复核 2026-12-28（S2夜线，待主席验收，未自销账）

判定：待补——准备规格齐、拟题包未到、embedding未恢复，`ready=false`，不冒充新封已跑。本席不出题、不答题、不判分、不读封存答案。

## 亲核实数（本轮复算）
- 语料32：`mesh/design/semantic-corpus32-20261227/` 32文件，逐文件sha256复算 **32/32对版**，总字节176,683与manifest一致，`deployed=false`、`sellable=0`。
- manifest sha256 `0632b3e29581d7a7aca6b23a7acfe3980f9d11b1bd50707cc6d66996db3b882f`，与异席拟题准备件（`semantic-other-seat-question-prep-20261228.md`）包头要求逐字一致，语料未换版、旧包口径仍有效。
- 同源双计实证：`RULINGS-blueprint.md`与`31-blueprint-rulings-full.md`同为28,843B且sha256同为`ceae519b4eb0…`，确为同源副本；独立源实为31，拟题分布闸须合并计一源（单源≤4题按合并后计），否则押同源两名可凑8题刷分。
- 历史分：23/32=0.7188<0.80未过线，过线须≥26/32；旧封blind32/blind40/seal8不复用不开封。
- embedding 23:14探活仍DEGRADED（recall exit1 HTTP400、命中0），生产语义面受挡；本地分不冒充生产分。

## 准备规格复核（承异席拟题准备件，逐项仍成立）
- 席位分离 proposer≠judge，六弟不自判自封；指挥官点名两席未落字，为当前第一卡点。
- 题量冻结32、分母恒32、缺答计miss、过线≥0.80；题目只限语料32内事实并标`corpus_ref`，不同源≥16、单源≤4（同源合并计）。
- 答案只交`answer_sha256`，明文字段整包拒；封存哈希先行、判分前验哈希，不符作废。
- 校验闸9/9（好包过/空包不ready/同席拒/manifest不符拒/明文拒/重题拒/单源集中拒/未知语料拒/哈希坏拒）；`--current`为`ready=false`，拟题包未到属实。
- 本地sb434滞后（头059de3d5），新封准备包正本在远端，本地未见不作不存在证据；复核以本地语料+准备件亲核为准。

## 开跑顺序（钉死）
1. 指挥官点名proposer/judge两席（异席，六弟不占席）。
2. proposer按规格落32题包→校验闸全过→封存（答案哈希先行）。
3. judge盲跑判分，本地/生产分开报；embedding恢复（recall exit0且命中>0）后同封复判生产面，不换封不调参到封。
4. ≥26/32才称过线定版；不过继续进化换新封，不拿旧封冒充。

## 卡点具名
- proposer/judge点名：指挥官。
- embedding恢复：gw上游配置，指挥官侧查；不换临时模型不用CF（定案）。
- 硬闸不变：sellable=0、charging=false、price=null、purchasable=false、三锁0/19、真数0/118、语义23/32未翻。
