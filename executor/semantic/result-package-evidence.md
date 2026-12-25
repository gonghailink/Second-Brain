# 意义引擎检索结果包整合第六格证据（2026-12-25）

只本地，未推仓、未部署、未接 gw 总线/阿拉丁，price=null、sellable=0、真数未翻。主席亲推建议：`executor/semantic/result-package-evidence.md` + `result_package.py`。

## 做法

把三格接成统一结果包契约（`result_package.py`，8,408B，sha256 `cd799096…8e06`，可复跑）：

- 腿1 翻译网关（第三格）：13 语言概念匹配 + 变体并行，`legs_status.translation_gateway` 带 query_lang/concepts/variant_langs。
- 腿2 倒排索引检索（第四格）：384 条目/62 源，`results[]` 每条带 rank/doc_id/source/score/matched_langs/matched_variants/evidence_lang/evidence_title_original/entry_sha256/catalogue_card_sha256。
- 腿3 跨源矛盾与新鲜度仲裁（第五格）：网关概念→指标/实体/年份映射（population/unemployment/life_expectancy/gdp/renewable_electricity 五指标入册），86 条真抓观测仲裁，`observations[]` 矛盾并列永不静默合并，`conflicts[]`/`missing[]`/`verdict`（过/待补）/`recommended`（八维分建议）入包。
- 瘸腿明标不冒充：`legs_status.embedding=degraded`（英伟达 embed 自 12-20 DEGRADED，不换临时模型）、`gw_bus=not_connected`、`aladdin=not_delivered`。
- 缺信号明示：无概念/无结果/实体未解析/指标未入仲裁册/缺年份/估计值/暂定值全部进 `missing[]`，绝不垫数。

实测抓修真 bug：中文「2024年」年份正则 `\b` 在数字与汉字间失效（两者皆 word char），年份抽不到导致仲裁拿最新期（含估计值）误报 6 例；改 `(?<!\d)…(?!\d)` 后冲突检测 precision 0.7391→1.0。

## 实数（端到端经结果包）

| 查询集 | n | 包 Top10 与倒排直检等价 | Recall@5 | Recall@10 | 时延均值 ms | p95 ms |
|---|---:|---|---:|---:|---:|---:|
| 主集 13 语言 | 78 | 78/78 | 1.0000 | 1.0000 | ~2.4–4.5 | ~5–18 |
| 自然改述盲测 2 | 78 | 78/78 | 0.8718 | 0.9487 | ~6.1–7.2 | ~18–22 |

包时延合计 156 查询均值约 5.7ms、中位 3.5ms、p95 约 16.5ms（共享 CPU 多轮波动，区间如实记；仲裁腿开销在噪声内）。召回与第三/四格逐数一致，整合不回退。

冲突检测：27 条自然语言标注查询（中/德/日/法/西/韩，标签按真抓观测池构造：口径冲突/值冲突/无年份冲突/估计值/陈旧/新鲜度错配 17 真 + 一致/单源 10 对照），precision **1.0**、recall **1.0**（tp17/fp0/fn0/tn10）。样本：「德国2024年人口有多少」→ calibre_conflict（世行年中 83,516,593 vs Eurostat 1月1日 83,456,045）+ geonames:missing_period，verdict=pending，recommended=eurostat 带八维分；「日本2025年预期寿命」→ stale_latest+missing_newer_period+no_observation_for_2025 明示不垫数。

缺信号 4/4 明示：出口→`no_arbitration_registry:exports`、绿电占比/火星人口→`entity_not_resolved_for_arbitration`、乱码→`no_concepts_matched`+`no_results`。

契约校验：187 个包 schema/六腿状态/证据追溯/embedding 与 gw 诚实标记全部 187/187。独立读回 `verify_readback.py` 14/14 ALL PASS。`results.json` 68,975B sha256 `ff30ec13…a0656`，含逐查询行与一份完整样本包。

## 缺口与诚实边界

- 仲裁指标册只有 5 指标（出口/通胀/死亡率/装机/发电/地震未入册，包内明示）；实体只 6 国 ISO3 映射；观测 86 条、语料 384 条英文为主小样本，冲突 1.0 不是完美证明，须扩指标族/源对与两席盲测标注。
- 无机器翻译、无 embedding 向量（DEGRADED 未冒充）、词典 13 语言 20 概念，离「所有语言」还远；权威语言册与使用人数权重未接入包层。
- 未接 gw 总线统一检索门、未送阿拉丁、未部署；包是本地契约与真测，不是生产上线。下一格：仲裁指标册扩容（出口/通胀先行）→ 实体解析扩容 → embedding 恢复后混合召回入包 → gw 检索门（部署保留域）。
