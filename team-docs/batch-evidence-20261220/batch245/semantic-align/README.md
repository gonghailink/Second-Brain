# 意义引擎对齐头号缺口（batch245，2026-12-20）

承 batch244 注册表 64 源/关联边 8 条、batch241 冲突表 22 条、batch44/46/47/49 语义官方源实核 8/9。
掌舵人补充令：源对齐不能与大脑八维分析冲突，各个引擎之间不能冲突。

**判定：过（8/9 挂 ID+真卡 ingest 实拉 2 卡+22 边机器化+冲突宪法审计闸，测试 6/6）/ 待补（注册表拆分 5 个 sem-* ID、余 6 类整篇入卡、long-en 裁定、台账入账）。未部署。**

## 一、语义 8/9 挂 source-registry ID（semantic-registry-links.json）

| 类 | registry_id | 挂法 |
|---|---|---|
| us-sec | sec-edgar | 直挂 |
| eu-trade | eu-sanctions | 直挂同机构（EUR-Lex 原文语义/名单阿拉丁） |
| long-cn | gov-policy-cn | 直挂同机构（事件阿拉丁/原文语义，公报切段） |
| cn-tax/us-labor/cn-court/us-housing/cn-health | semantic-legal | 聚合挂，proposed_id=sem-* 待注册表拆分（us-labor 是 DOL，不挂 bls-bea 防错位） |
| long-en | semantic-legal | **待掌舵人裁（语义等价 vs 原词），裁前代码拒入卡，不擅自定** |

## 二、真卡 ingest 样机（原文→卡片→索引，合法门）

官方公开页直拉（无绕墙/无登录），HTML 去噪→卡（registry_id/三坐标/原文 sha256/摘录/索引词/货架指针）→词索引检索。
本席实拉 2 卡落 sample-cards.json：cn-tax 个税法 4,993 字 sha a48c6633…、us-labor 最低工资页 5,885 字 sha 9f44087b…。
真卡从 0 到 2（样机面）；余 6 类（cn-court/us-housing/cn-health/us-sec/eu-trade/long-cn）整篇入卡待续，PDF 类（cn-health/long-cn）须切段/解析不整塞。盲测语料门仍待 9 类齐，不出分数。

## 三、冲突表 22 条转机器关联边

batch241 冲突表逐条编码为边（n/from/to/type/rule），22/22 两端 ID 在注册表实存（测试断言）。
含禁混算（债务三口径/ILO）、镜像对照（Comtrade×海关、FAO×USDA）、语义×阿拉丁分工 3 条（SEC/EUR-Lex/gov.cn）、退役序（Frankfurter）、承接（PortWatch×AIS）。

## 四、冲突宪法（掌舵人 15:38 令）

1. **八维是仲裁层，在引擎之上**：引擎供数/供原文，八维融合判定；引擎结论不冒充八维判定（卡面标「原文卡（非八维判定）」，审计闸 claims_bawei_verdict 直接不过）。
2. **引擎职责边界**：阿拉丁采集结构化数／意义引擎原文检索摘要与双路核验副路／观势问答选源呈现／判决器数据信任分闸／判官域判定／交易影子信号；语义与阿拉丁同机构分工（原文语义、结构化阿拉丁，不重复采同件）。
3. **新源/新引擎接入先过冲突审计**（audit_new_source 机器闸）：与八维维度对位、与现有引擎职责重叠检查（重叠须写分工）、同指标多源口径边登记（禁混算）、ID 重复建设检查。冲突未清不接入，判定只落过/不过。

## 待补

注册表拆分 sem-cn-tax/us-labor/cn-court/us-housing/cn-health 5 个 ID（batch244 注册表升版）；余 6 类入卡+32 题复跑拒答组污染检查；long-en 掌舵人裁定；目录卡入台账 5356d4c6（脑嵌入 HTTP400 阻断，备稿不冒充）；真嵌入/重排经 gw 总线；生产时点属掌舵人保留。D1 只目录卡+热聚合先算预算。
