# S2 语义搜索结果对比台证据（2026-12-22）

停刷模板真功能，待指挥官验收，不自销账、不部署、不揭盲。

## 做了什么
同一查询两路原始排名并排显示、逐条标差异：A=BM25 词法路，B=语义路
（Qwen3-Embedding-0.6B int8 ONNX 实跑，无环境回退 n-gram 并如实标注 route 名）。
标记 both（双路，带名次差 B-A 与方向）/ only_a / only_b；汇总重叠数、Jaccard、
Top1 是否一致、共同项平均名次差、共同项 Spearman 名次相关。
文本表 + HTML 片段（转义防注入）两种并排显示。

## 硬闸
- 不揭盲：输入拒绝 winner/sealed_key/identity/真实身份等盲评密封字段（嵌套也拒）；
  输出 winner=null、blind_scored=false；只比两路检索结果，不判哪路赢、不打分，
  盲评真表 0/64 未碰、密封键未打开、阈值 0.40 未动。
- 输入校验：同路重复 id、NaN/Inf/布尔分数、空 id 一律拒绝，不垫数；双路皆空 Jaccard=null。
- 纯本地零网络零凭证；productionReady=false。

## 实物（semantic-prototype/）
- 核心 semantic_result_compare_bench.py 8,004B sha256 前缀 4e69c764
- 验证 verify-semantic-result-compare-bench.py 4,588B sha 前缀 b9bee8b9
- 样例输出 semantic-result-compare-bench-output-2026-12-22.json 3,614B sha 前缀 5dc08643（4 查询实跑生成）
- 样例 HTML semantic-result-compare-bench-sample-2026-12-22.html 2,598B

## 验证实跑（venv python，两遍均 32 pass / 0 fail）
合成算准：A[x,y,z]×B[y,x,w] 双路2/仅A1/仅B1、Jaccard 0.5、名次差 ±1 方向对、
Spearman -1、全同路 Jaccard 1、空路不垫数、8 类拒收、HTML 注入转义。
真管线 4 查询（B 路=qwen3-embedding-0.6b-int8-onnx 实跑，非回退）：
- 宪法 公民：A2/B2 双路2 Jaccard 1.0，但 Top1 不一致、平均名次差 1.0、Spearman -1
  （两路都找到同两篇、顺序正好反着——融合路 RRF 掩盖的差异，对比台摊开可见）
- personal data protection / 个人数据保护：A3/B1 双路1（EU-GDPR）Jaccard 0.3333 Top1 一致
  （语义路阈值 0.40 只放 1 条，词法路多 2 条仅A）
- 量子引力火星基地：A0/B0 双空，Jaccard null，不垫数不虚报

## 待指挥官裁
对比台口径（top N、Spearman/Jaccard 是否入晨包）、是否接驾驶舱界面节、
两路差异大时（Top1 不一致）是否触发复核标记；盲评相关一律不动。
