# 意义引擎检索地理结构化过滤第二格（2026-12-25）

掌舵人令：加强意义引擎检索能力到完美状态，各个方式融合突破。本格只修地理 Recall@5 缺口，不是完美、未接 gw/阿拉丁。

## 缺口与修法
- 基线 42 查询、384 条真抓条目、62 个有条目源（与第一格同语料同查询集同指标口径）。
- 第一格融合地理 Recall@5 = 0.8333（纯 BM25 1.0）：`capital Berlin Germany population` 相关条目 geonames#2 被挤出 Top10，地理词只做文本匹配、无结构化约束。
- 第二格 `fusion_geo`：从条目结构化地理字段（country/geo/ref_area/area/capital/place/location/city/region/reporter/entity/continent/display_name，排除 neighbours/languages）抽地理实体集；查询地理实体经别名归一（Germany/DEU/DE/Deutschland/德国、China/CHN/CN/中国、Japan/JPN/日本、Berlin/柏林、Tokyo/东京等，拉丁别名词边界匹配、中文子串）+ 地理字段词表动态词识别；硬过滤层要求全部查询地理实体命中地理字段，层内仍走融合排序+跨源多样性，过滤层不足 k 时才回填未过滤排序（防误杀/防零结果）。
- 实测抓到并修掉真 bug：别名子串误命中（`ita`∈capital→Italy）使过滤层为空；改词边界匹配后地理层真生效。

## 前后实数（42 查询）
| 指标 | 第一格融合 | 第二格 fusion_geo |
|---|---|---|
| Recall@5 | 0.8726 | **0.9214** |
| Recall@10 | 0.9024 | **0.9286** |
| Precision@5 | 0.4905 | **0.5190** |
| MRR | 0.8214 | **0.9167** |
| Top5 来源数 | 2.02 | 2.31 |
| 平均时延 | ~13ms | ~13ms（本机同轮实测，384 条全扫） |

分类 Recall@5：**地理 0.8333→1.0（缺口闭合，追平纯 BM25）**；时间 0.875→0.9167；难例 0.80→0.875；跨源 0.9667→1.0；实体 1.0→1.0；关键词 0.775→0.775（未动）。
地理逐条：6/6 查询 Recall@5=1.0；`capital Berlin Germany population` Top5 = osm#0、geonames#2（相关）、eurostat#0、worldbank#5、worldbank#6。

## 防过拟合：留出地理盲测 10 条
过滤原理定版后另设 10 条未参与调参的地理查询（France 人口、日本失业、德国寿命、印度出口、中国可再生装机、日本发电、东京首都、中国人口、日本失业率、California 地震）：
- Recall@5：第一格融合 0.74 → 第二格 **0.90**（聚合口径同基线：相关集为空的 California 地震 1 条按 0 计；有效 9 条全部 Recall@5=1.0）。
- Precision@5 0.18→0.26；MRR 0.5667→0.7833。
- 典型：`capital Tokyo Japan population` 0→1.0（geonames#3 居首）；`中国 人口` 0.4→1.0。

## 缺口（不掩盖）
1. 地理别名表仍手工（国家/首都级），长尾地名靠地理字段词表动态识别，无完整 gazetteer/行政区层级（如柏林∈德国的包含关系未建模，现靠双实体同命中）。
2. 无语义向量/embedding（通道 DEGRADED，不用临时模型冒充）；关键词类 0.775 未动、难例错拼仍弱。
3. 语料 384 条样本非源全量；查询集 42+10 仍小、相关判定谓词口径；须扩数百条+人工判定。
4. 全扫排序 ~13ms/查询，规模化须倒排索引分片。
5. 跨源矛盾/新鲜度/权利仲裁排序未做；无实时源查询、无 gw 总线/阿拉丁送达、无生产索引。

## 下一格
倒排索引+规模化 → 查询集扩容人工判定 → embedding 恢复后向量+BM25 混合召回 → 跨源对齐去重+矛盾仲裁 → 接 gw 统一检索面（须 gw 检索门）。

## 实物
- retrieval_geo.py 17,699B sha256 e2b25bf0…f5da（第一格 retrieval.py 副本+地理层，可复跑三模式+留出集）
- results.json 48,367B sha256 9e93f683…9d97（42 查询三模式+留出 10 条逐条 Top5/指标）
- verify_readback.py 1,618B，独立读回 11/11 ALL PASS
边界：只本地、未部署、未接 gw/阿拉丁、price=null、sellable=0、真数未翻、不冒充完美。入仓建议 `executor/semantic/retrieval-geo-evidence.md`。
