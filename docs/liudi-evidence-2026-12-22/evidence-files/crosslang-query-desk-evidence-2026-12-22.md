# S2 语义跨语言查询台证据（2026-12-22）

判定：**中英双查询对照台建成可用 / 本地样机未部署 / 待指挥官验收不自销账**。唯一操作人 S2。停预备循环，真功能件。

## 做成的工具
- 本体 `crosslang_query_desk_2026_12_22.py` 8,992B sha256 `05286776`：同一主题中查×英查各走真管线（BM25＋术语对齐扩展＋Qwen3 语义路 RRF，`sp.search`），并排对照逐条标双查/仅中查/仅英查＋名次差，每条标文档语言与跨语言命中（文语≠查语）；汇总重叠/Jaccard/Top1 一致/两查跨语言命中数/平均名次差/术语对齐记录/语义路名如实标注。CLI 成对传参，无参跑三对默认题；文本＋HTML 双渲染（转义防注入）。
- 硬闸：中查须判 zh、英查须判 en，判反/unknown/空查询/top 非法一律拒绝；盲评身份/密封字段拒收，不打分不揭盲；查不到带假阴性检查提示不写无数据；零网络零凭证。

## 实跑真数（Qwen3 int8 ONNX 路，非回退）
- 个人数据保护 × personal data protection：双查 3/3 Jaccard 1.0，Top1 双查一致 EU-GDPR，中查跨语言命中 2（捞回英文 GDPR），英查跨语言 1，平均名次差 0.6667。
- 言论自由 × freedom of speech：双查 3/3 Jaccard 1.0，Top1 一致 US-SPEECH，中查跨语言 2，名次差 0。
- 移民语言社区 × immigrant language communities：双查 2/2 Jaccard 1.0，Top1 不一致（中查 ZH-MIGRANT／英查 EN-MIGRANT，各偏同语言本位，如实显示），两查跨语言各 1，名次差 1.0。

## 实物（semantic-prototype/）
- 本体同上；验证 `verify-crosslang-query-desk-2026-12-22.py` 3,349B sha `34c6338c`：真管线三对＋渲染/转义＋拒收 9 类，连跑两遍均 **26 pass / 0 fail**。
- 样例输出 `crosslang-query-desk-output-2026-12-22.json` 9,545B sha `689bf031`（本体实跑生成）＋ `crosslang-query-desk-sample-2026-12-22.html` 6,424B sha `9bcfc4f9`。

## 边界照实
- 语料为原型 7 文档样本集，Jaccard 1.0 是小语料现象，不冒充生产跨语言质量；术语对齐表为占位小表（Q018 提案未入生产，本台未改 `TERM_ALIGN`/语料/阈值 0.40）。
- `blind_scored=false`、盲评 0/64、`winner=null`、`productionReady=false`、`ruling=null`，未部署。
- 待指挥官裁：对照口径（Top1/Jaccard/跨语言命中）验收、接驾驶舱界面时点、扩语料后复测口径、术语对齐采纳与全题回归（承 Q018 待裁）。
