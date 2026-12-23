# 语义精排台证据 2026-12-22（S2 真功能，待指挥官验收，不自销账）

## 做成什么
候选精排融合台：录入 query + candidates（doc_id/fast_rank/rerank_score|null），
快答名次与精排名次 RRF 名次融合（k=60、精排权重 w 默认 1.0 可配，承
2026-12-20 策略对照：纯精排序 gold 第一 9→6/14 不增反降，名次融合止损）；
逐候选位移、升/降/不变、top1 变更、Spearman 名次相关实算；
精排最高分 <0.01 判低置信 verdict=待补（承既有实测口径）；
分数全缺降级快答序明示 fallback，部分缺逐名列 missing_scores 不垫数。
硬闸：winner/sealed_key/identity/凭证/个人原始/自报 verdict/rerank_ok
嵌套整条拒；重复 doc_id、fast_rank 非 1..n 排列、分数越界/布尔拒。

## 实物
- 本体 `rerank_desk_2026_12_22.py` 8,404B sha256 `ac5ac855`
- 验证 `verify-rerank-desk-2026-12-22.py` 4,499B sha `a8b26de3`：实跑两遍均 26/0
  （融合升位/top1 变更/w=0 回快答序/低置信/全缺降级/部分缺尾排/拒收 11 类/
  status 真数/CLI 两路）；回归召回台 23/0 未破
- 状态 `rerank-desk-status-2026-12-22.json` 553B sha `6019d46f`，本体实跑生成

## 现状真数
bge-reranker-v2-m3 本地模型在册（目录/tokenizer/model_quantized.onnx 均在）；
本台只做融合与变动实算、不跑真模型，今日真精排运行 0 不冒充；
盲评 0/64、阈值 0.40 未动、winner=null、productionReady=false、ruling=null。

## 待指挥官裁
融合权重 w 与低置信阈值定版、真模型接线时点（本地 CPU 约 15 秒/题 vs gw
托管复测）、与召回台/结果对比台并轨方式。
