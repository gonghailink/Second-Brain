# 语义盲测可比子集（batch16 第3线，2026-12-20）

判定：**样机过，待真题面/真结果接入**。承 `semantic-corpus-2026-12-20/README.md`
路径 c（维持待补、盲评按可比子集打分）与 batch4 重跑骨架，补上分母口径件。

## 口径对平（防分母漂移）
- 32 题 = 基线 ok15（可答且有语料）+ 拒答4（Q021–Q024，保持拒答即过）
  + 缺语料13（标缺语料，排除分母）。
- 旧口径 ok15/待补17 把拒答4 计入待补；本件拒答单列，可比子集 = 19 题，
  基线可比通过 = 19/19。本轮通过数与基线对 delta，回归/污染逐题标。
- 缺语料题即使有命中也只标「待复核」不计分（语料真补齐后先改分类再入分母），
  不拿 fixture/词面提及充数。

## 实物
- `semantic_subset.py`：三件 jsonl（questions/baseline 分类/results 实跑）对齐校验
  （qid 不齐/重复/分类计数偏离 15-4-13/拒答组身份错，任一即报错停），
  可比子集计分、拒答污染报警（退出码 3）、盲评包（只入 19 题、去 qid、
  九维度空表、sealed-key 只留哈希）。
- `test_semantic_subset.py`：合成夹具 9 项（标注非盲、非语料）。

## 用法
```
python3 semantic_subset.py --self-test
python3 semantic_subset.py --questions q.jsonl --baseline b.jsonl --results r.jsonl --out subset-out/
```
baseline 每行 `{"qid","class":"comparable_ok|refusal|missing_corpus"}`，
分类须按 12-19 复跑逐题表填（本地未存逐题表，不编造 qid 归属）。

## 待补
- 12-19 逐题分类表（哪 15 题 ok、哪 13 题缺语料）入仓后才能跑真分；
  现只有汇总数 ok15/待补17 与拒答组 Q021–Q024 为实据。
- 真引擎 results 接入（batch4 runner 骨架）、9 类官方源采集后 13 题改类入全题复跑。
- 与 Exa 并行对比须同子集同分母，另批。
