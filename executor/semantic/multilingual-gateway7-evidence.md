# 意义引擎全语言翻译网关第七格证据（2026-12-25）

只本地，未推仓、未部署、未接 gw 总线/阿拉丁，price=null、sellable=0、真数未翻。主席亲推建议：`executor/semantic/multilingual-gateway7-evidence.md` + `multilingual_gateway7.py`。

## 做法
- 扩 bn/id/ur 三语（语言权重表下一批：孟加拉语 284M、印尼语 252M、乌尔都语 246M，Ethnologue 2025 L1+L2 登记口径，建设权重 tier1）：20 概念 canonical 词 + 口语银行 + 组合模式词组，13→**16 语言**；词条 838→**1021**。孟加拉文分词、乌尔都语与阿拉伯语区分（乌尔都专有字母/功能词）、印尼语功能词识别。
- 口语概念：太阳能/风能/风力/光伏/干净电/solar/wind/clean + bn/id/ur 对应说法 → `renewable_electricity`；能活到多少岁/活到多少岁/寿数 → `life_expectancy`（银行词 + green 组含太阳/风能/干净、live+long 组含多少岁组合触发；人口 people+count 模式加守卫，已有指标概念时不抢）。
- 无年份新鲜度排序：查询不问年份时，指标结构命中条目按真 period 字段（date/time/year/time_period，不用 data_last_update/引用年份等文本年份噪声）给新鲜度加分（12 年衰减），无 period 的指标条目（如 GeoNames 人口 dump）扣分；问年份查询不动。修真 bug：新增三语变体携带年份 token 在纯 BM25 里变成「裸年份匹配全库同年条目」，语言越多噪声越大（blind13 一度 1.0→0.9462），改 baseline 变体剥年份 token、年份只走结构层后恢复。

## 实数（384 条目、62 源）
- **新盲测 blind3**（代码冻结 sha256 `a1c0fdf9…` 后才定义，30 查询：bn/id/ur 自然问法 24 + zh 太阳风/寿数等 6，未据此调参）：Recall@5 **0.0533 → 0.6333**，Recall@10 0.0667→0.7667，MRR 0.0667→0.654；逐语言 zh 0.8333、bn 0.75、id 0.5、ur 0.5（基线 bn/id/ur 均为 0）。如实披露：france_gdp 三查询相关集为 0（IMF/DBnomics 样本无法国 GDP 条目，盲测设计瑕疵），按 0 计入上数；有效 27 查询 Recall@5 = 0.7037，不改规格冒充。
- 盲测漏检如实保留、未调参：出口口语三语 0（id/ur「卖给别的国家」未触发 exports、bn 概念对但排序被人口条目挤出）、印度死亡 id/ur 0（bayi/اموات 未覆盖）、id 寿命问法人口模式抢先于寿命模式、ur 失业问法人口模式同抢、中文「没活干」未触发失业。下一格修模式优先级（指标模式先于人口）与词组覆盖，须用新盲测验收。
- **无年份新鲜度**（8 查询）：最新有年份相关条目居首 **0/8 → 7/8**（德/中/印人口 en/zh/bn/id/ur 均 2024 居首，基线全是 2020 同系列最旧居首）；剩 1 例德国失业率最新相关为 IMF 2025（估计值口径未区分），居首仍 ILOSTAT 2024 实际值，不冒充全过。无年份相关条目（GeoNames）未进 Top5。
- 开发集：太阳能风能干净电/干净电占比/太阳能发电/风能发电均触发 renewable_electricity 且 owid 居前；能活到多少岁/日本人能活到多少岁触发 life_expectancy 且 who 居首。bn/id/ur canonical 主意图 18 查询 Recall@5 **1.0**。
- 回归（已曝光集，只作回归不作盲测证据）：main13 Recall@5 1.0、blind13 1.0、paraphrase2 0.8718→**0.8974**，无回退。时延约 235ms/查询（16 变体全扫，倒排索引格未并入本格）。

## 缺口与诚实边界
- 16 语言 20 概念，离「所有语言」还远；词典仍人工 curated 种子，无机器翻译、无 embedding（DEGRADED 未冒充）；语料 384 条英文为主，bn/id/ur 母语条目面为零，靠翻译网关变体命中英文证据，原文证据语言标签照带。
- 新鲜度 period 抽取只认 period 类字段，估计值/实际值未区分（IMF 2025 估计与 ILOSTAT 2024 实际同池），权威/口径仲裁仍靠第五格；新鲜度系数在开发/回归集上定，有过拟合风险。
- 未接 gw 总线统一检索门、未送阿拉丁、未部署；不冒充全语言完美。下一格：模式优先级+盲测漏检类词组（新盲测验收）→ 倒排索引并入降时延 → 母语语料扩容 → embedding 恢复混合召回 → gw 检索门（部署保留域）。

## 实物
- multilingual_gateway7.py 18,678B sha256 `a1c0fdf91f6f5f7e8fc7c096fe35e79e210a7047d4b66ca51a427df2fcbfddab`（可复跑）
- paraphrase3_blind.py 5,384B sha256 `906a67cb…ed60`；run_cell7.py 5,275B；run_cell7_before.py 1,703B
- results.json 328,317B sha256 `4fbb8560…76089f0`；blind_before.json 89,743B；blind_after.json 310,240B
- verify_readback.py 独立读回 12/12 ALL PASS
