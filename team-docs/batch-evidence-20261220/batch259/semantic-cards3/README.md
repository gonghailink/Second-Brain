# 意义引擎 eu-trade 合法门再探 + 32 探针复跑（batch259，2026-12-20）

承 batch253：真卡 8/9 类，eu-trade EUR-Lex WAF 待补；32 题盲测语料门差一类。

**判定：过（eu-trade 合法门入卡，真卡 9/9；32 探针 8/9 语料 28/32 → 9/9 语料
32/32，拒答组零污染；测试 6/6，batch253 回归 7/7、batch245 回归 6/6）。
未部署未接生产总线。**

## eu-trade 合法门再探（实探 2026-12-20，不绕墙）

| 门 | 结果 |
|---|---|
| eur-lex.europa.eu/eli/reg/2013/952/oj | 202，x-amzn-waf-action: challenge（不绕） |
| eur-lex legal-content TXT CELEX | 202，WAF challenge（不绕） |
| **publications.europa.eu/resource/celex/32013R0952**（欧盟出版局 CELLAR 官方资源门，Accept: application/xhtml+xml 内容协商） | **200，XHTML 原文** |

入卡：Union Customs Code (Regulation (EU) No 952/2013) 原文 **346,711 字**、
174 切段、sha256 `388dba83…`、registry_id `eu-sanctions`（同机构分工：
EUR-Lex/CELLAR 原文归语义、名单归阿拉丁）、卡面「原文卡（非八维判定）」、
冲突审计过。全文留货架指针，卡只摘录+哈希+切段哈希。

## 32 探针复跑（语料 8/9 如实，不冒充原盲分）

原 32 题题面本地未存（batch16 登记：只有汇总 ok15/待补17 与拒答组
Q021–Q024 为实据），不编造题面。本层以 28 可答探针（9 类域词）+ 4 拒答
探针（Q021–Q024 号位）在两语料复跑：

- 8/9 语料（batch245 真卡 2 + batch253 真卡 6）：**28/32**（eu-trade 4 探针全缺，拒答 4 保持）
- 9/9 语料（+eu-trade 卡）：**32/32**，拒答组零命中、零污染
- 首跑拒答假阳性 2（检索反向子串误伤），修全词/短语口径后复跑清零，留痕于代码注释

探针分 ≠ 原盲测分；真盲分待原题面入仓后按 batch4 骨架全题复跑。

## 待补

原 32 题题面入仓真盲跑；注册表拆分 sem-* ID；FAR 等价核定；目录卡入台账
5356d4c6（脑嵌入 HTTP400 阻断，备稿不冒充）；真嵌入/重排经 gw 总线；
货架入仓；生产时点属掌舵人保留。D1 只目录卡+热聚合先算预算。
