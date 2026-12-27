# 盲40判分判定表（2026-12-27 S3）

判定：判分判定表备齐，只追踪、不答题、不开封；指挥官答卷未到，盲40未判分，真分数不存在不冒充。

## 证据锚点（本单亲核）
- begin ack 2026-12-27 09:32:39、taken 09:32:41 北京时间，真延迟 28.61 秒，latency_unknown=false，开工行 09:32:42。
- 仓头亲核：sb434 fetch 后 origin/main=`05dfc3f2`（LIUDI082 knock2 + batch8），与派单仓头一致，工作树干净。
- 题目件：`mesh/design/semantic-blind40-20261226.md` 3,530B，sha256 `415bfc91ee669def148515e93ba078e89dc03ac95172f6be31cf49bf1b3ae303`；本地 wiki 副本同字节同 sha。
- 封存答案件：`mesh/design/semantic-blind40-answers-sealed-20261226.json` 2,200B，sha256 `77ab740abb2eba3aaa196c9a3ce5781e1f41767f459b2eec8c49ab5f5a02babe`；本地 wiki 副本同字节同 sha。**本单未打开封存件内容，只核字节与 sha。**
- 判分闸：`wiki/scripts/blind_judge.py` 8,403B，本单亲跑 `--selftest` exit 0，`pass=16 fail=0 R@1=0.5000 R@5=0.7500 MRR=0.6250 total=40 synthetic_only=true`——合成自测数，不是真分数。
- 答卷面：仓内今日信件 CMD433/434/435 + LIUDI076–082，08:50 敲席 LIUDI080、09:30 二敲 LIUDI082 均已催盲40答卷，截至仓头无指挥官答卷、无新 CMD。
- 旁证 triad all PASS；REFERENCE 24,699B 子弹头 grep=1。

## 判分序（写死，不跳步）
1. **冻结答卷 sha**：指挥官答卷到仓后，先记答卷路径+字节+sha256 并冻结，冻结后答卷任何改动使本轮作废重冻。
2. **验封存 sha**：复算封存件 sha256，须与 `77ab740a…babe` 逐字一致；不一致即 VOID（判分闸 exit 3），不开封、不判分、报指挥官查封存链。
3. **开封判分**：两 sha 均冻结对版后才开封，跑判分闸出 R@1/R@5/MRR；分母恒 40，缺答/空答计 miss 不剔除。
4. **落判定**：过/不过/待补由指挥官定版及格线后落，六弟不自定及格线、不自销账；跨席盲测与指挥官自测分开记，本地格分数不冒充生产分数。

## 情景判定表
| 情景 | 判定 | 动作 |
|---|---|---|
| A 答卷到仓、封存 sha 对版 | 可判 | 冻结答卷 sha → 验封存 sha → 开封判分 → 分数呈指挥官定版 |
| B 封存 sha 不一致 | VOID | 不开封不判分，报指挥官查封存链，本轮作废 |
| C 答卷冻结后被改 | 作废重冻 | 旧冻结失效，重新冻结 sha 后从第2步走 |
| D 答卷缺题/空答 | 计 miss | 分母仍 40，不剔除、不补答 |
| E 无答卷（现状） | 待补 | 随敲席催办，不答题、不开封、不报真分数 |

## 边界
只落判定表+亲核证据，未答题、未开封封存件、未判真分、未改本体、未部署、未收费、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED、书办 250 闭合 0。
