# 六弟盲测半份真验收（2026-12-25，只本地、未部署）

## 口径
- 盲测集 `executor/semantic/blind-liudi-half-20261225.json`（仓内 sha bd34e769，本地副本 sha256 b37843dde4e800a7…）：14 语言 × 4 意图 = 56 条自然口语改述，六弟冻结（frozen_at 2026-12-25T12:00+08:00），本席只跑分、**未据此调词典**。
- 网关：现有第三格 `multilingual_gateway3.py` sha256 73fefa5dccc2d55c… 冻结原样；语料 384 条 / 62 源。
- 相关集谓词沿用既有口径：population=Germany/DEU+2024+population（相关 2 条）；unemployment=ilostat+China（1）；life_expectancy=who+2021+JPN/Japan（1）；renewable_electricity=owid+renewable+India/IND（1，既有谓词无实体约束，本次按盲测实体 india 加严并明记）。
- Recall@k 分母 = min(k, 相关集大小)，与既有 scorer 同口径；时延均值 156.628ms、最大 460.26ms（本地全扫口径）。

## 总分
Recall@5 **0.2768** / Recall@10 **0.6071** / MRR **0.2716** / Precision@5 0.0679（n=56）

## 逐语言
| 组 | n | Recall@5 | Recall@10 | MRR | Precision@5 |
|---|---:|---:|---:|---:|---:|
| ar | 4 | 0.1250 | 0.5000 | 0.0857 | 0.0500 |
| bn | 4 | 0.0000 | 0.0000 | 0.0000 | 0.0000 |
| de | 4 | 0.2500 | 0.7500 | 0.3215 | 0.0500 |
| en | 4 | 0.8750 | 1.0000 | 0.7500 | 0.2000 |
| es | 4 | 0.2500 | 0.5000 | 0.2778 | 0.0500 |
| fr | 4 | 0.2500 | 0.7500 | 0.3135 | 0.0500 |
| hi | 4 | 0.1250 | 0.7500 | 0.1274 | 0.0500 |
| id | 4 | 0.0000 | 0.2500 | 0.0278 | 0.0000 |
| ja | 4 | 0.6250 | 1.0000 | 0.5857 | 0.1500 |
| ko | 4 | 0.6250 | 1.0000 | 0.5857 | 0.1500 |
| pt | 4 | 0.3750 | 0.7500 | 0.3278 | 0.1000 |
| ru | 4 | 0.2500 | 0.7500 | 0.3215 | 0.0500 |
| ur | 4 | 0.0000 | 0.0000 | 0.0000 | 0.0000 |
| zh | 4 | 0.1250 | 0.5000 | 0.0778 | 0.0500 |

## 逐意图
| 组 | n | Recall@5 | Recall@10 | MRR | Precision@5 |
|---|---:|---:|---:|---:|---:|
| population | 14 | 0.2500 | 0.7143 | 0.1521 | 0.1000 |
| unemployment | 14 | 0.5714 | 0.6429 | 0.5833 | 0.1143 |
| life_expectancy | 14 | 0.2143 | 0.2143 | 0.2143 | 0.0429 |
| renewable_electricity | 14 | 0.0714 | 0.8571 | 0.1366 | 0.0143 |

## 漏检归因（44/56 条 Recall@5<1，如实保留不调参）
- bn/id/ur 三语网关词典未覆盖（第三格 13 语言无此三语）：bn、ur 全零且结果为空；id 仅 renewable 靠 india 实体命中 Recall@10。
- renewable_electricity 口语「太阳能风能/干净的电」未触发 renewable 概念（concepts 仅 india），相关条目多在 6–10 位：Recall@5 0.0714 而 Recall@10 0.8571。
- life_expectancy「能活到多少岁/通常活多久」多语未触发概念或误触发 population：Recall@5=Recall@10=0.2143，漏了就是漏了。
- population 查询无年份，相关集只认 2024 两条，Top5 多被 worldbank 其它年份同实体条目占位：Recall@5 0.2500、Recall@10 0.7143；此项含口径因素（无年份问法对 2024 谓词），明记不掩盖。
- unemployment 相对最好（Recall@5 0.5714），但 zh「没活干」误触发 population、ar 未触发 unemployment 仍漏。

## 判定与诚实边界
- 判定：**不过/待补**。真盲测 Recall@5 0.2768 远低于开发集与自设盲测，证明口语改述+新语言（bn/id/ur）+无年份问法仍是真缺口；不冒充完美、不冒充全语言覆盖。
- 本集已曝光，今后只能作回归集，不能再称未触碰盲测；修法（扩 bn/id/ur 词典、sun/wind→renewable 与活多久→life_expectancy 组合模式、无年份时新鲜度排序）须另开格并用新盲测验收，不在本格调参。
- 语料仅 384 条样本、相关集 1–2 条/意图，谓词判定非人工标注；无机器翻译、无 embedding（DEGRADED 未冒充）；未接 gw/阿拉丁、未部署、price=null、sellable=0、真数未翻。
