# 语义盲32 validator 缺口补齐 2026-12-29（S5真活，待主席验收，未自销账，未推仓未部署）

判定：待补——validator 本地缺口已施工亲测，拟题包仍未到 `ready=false`，语义 23/32 未翻。本席不解封、不判卷、不出题不答题，六弟无席。真数格未翻，明标本地准备。

## 亲读与缺口（正本未改）
- 正本 `custom-skills/obsidian-wiki-brain/wiki/scripts/semantic_other_seat_question_prep.py` 5,453B md5 `f88d6df5…`，亲跑 `--selftest` 9/9；本轮未改正本，stage 版在 `push-stage-s5-semantic-blind32/`，推前指挥官远端重对齐勿整件覆盖。
- 缺口亲核（承收官勾选单第三节「闸不拦处人工核」）：①包头/每题字段白名单未拦，`answer_text` 等明文变体字段可混入；②席名未规范化，`Commander ` 与 `commander` 别名同席可过；③六弟占席未拦，且正本 `good()` 样例 judge 竟为 `liudi-blind-runner`；④id 空/非字符串未拦；⑤32 题同 `answer_sha256` 占位未拦（正本样例即全 `a`*64）；⑥席名/题面非字符串被真值/强转放行。

## stage 施工（同批推勿单推测试）
- `push-stage-s5-semantic-blind32/semantic_other_seat_question_prep.py` 8,160B md5 `fceda9a4…`：包头四字段+每题四字段白名单（多字段具名拒）；席名须字符串、去首尾空格小写后比对异席；liudi/liudi-/liudi_/含「六弟」席名拒 `seat_liudi_forbidden`；id 须非空字符串；题面须字符串 8–300 字；`answer_sha256` 须小写 hex64 且 32 题互不重复（真同答例外须指挥官另裁，本闸严格拒不临场放行）；样例 judge 改 `sentinel-blind-runner`、合成哈希逐题不同（仅验形状非真答案）。manifest 钉 `0632b3e2…`、语料32/别名合并计一源、不同源≥16、单源≤4 口径不变。
- `push-stage-s5-semantic-blind32/test_semantic_blind32_validator.py` 2,744B md5 `bf6ee5ba…`：合成包独立测试 14 项含 CLI 好包 exit0 ready=true、六弟 judge exit1。

## 亲跑证据（2026-12-29 11:52 CST）
- stage `--selftest` **18/18 pass**（原 9 项 + 新增 extra_pkg_field/answer_text_variant/seat_alias_same/liudi_seat_rejected/liudi_cn_seat_rejected/empty_id/dup_answer_sha/nonstring_seat/nonstring_question）。
- 独立测试 **14/14 ALL PASS** exit0。
- `--current` 仍 `ready=false`（manifest_sha_mismatch/proposer_or_judge_missing/question_count_0_ne_32），拟题包未到不冒充。

## 卡点
- proposer/judge 点名+落包、哈希规范化口径确认、封存时序与可见范围：指挥官/异席（承收官勾选单，未变）。
- stage 入批以批次清单为准、只入一次，目标正本路径推前重对齐；重复哈希真同答例外、六弟别名全集是否扩充，指挥官裁。
- embedding DEGRADED 未复探不冒充新数；过线 ≥26/32、现 23/32=0.7188 未翻。
- 硬闸不变：sellable=0、charging=false、price=null、purchasable=false、三锁0/19、真数0/118、facade_ready=false。
