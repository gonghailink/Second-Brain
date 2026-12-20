# 全球官方机构数据地图（batch241，2026-12-20）

掌舵人闪念：世界银行 IDS 这类有价值信息，全球官方机构哪些值得收集；补充令：之前也有记录，要预防冲突——先盘已有，再编目。

**分类裁定**：主归阿拉丁采集源（结构化硬数据：采集→货架→目录卡→观势）；意义引擎只作原文检索与双路核验副路；多源接入是用户自添加插座（出口），不是团队采集入口。

**判定：过（编目+冲突盘点+Top 入口实拉）/ 待补（第二三波采集器、钥匙注册、失败入口复核、目录卡入《数据源总台账》5356d4c6——脑嵌入 HTTP 400 阻断，备稿不冒充已登记）。未部署。**

## 一、已有记录盘点（编目前一手实查）

| 已有记录 | 实查结果 | 对本图的约束 |
|---|---|---|
| 阿拉丁引擎 30 ingest 函数（batch17/source-map.md，worker.js 实证） | FRED/SEC/统计局/CFTC/UST/IMF/RBI/PBOC/SHFE/LME/CAAC/CCMA/ADSB/MOT/东财/SAFE/政策/CoinGecko/FAO/TIC/SCFI/NDRC/CAAM/Wayback/WB/海关/Forbes/Eurostat/NBIM/Frankfurter | 这 26 个机构条目（合并同类后）标「已采」，不重复建设，只扩数据集 |
| yml 25 源 vs parser 30 差异 | 差 5 源：ust/imf/wayback/customs/forbes（batch21 及既有登记） | 5 源在引擎有函数、调度面未全挂，标已采但注差异，销账待调度面 |
| 2026-11-27 基线 21 源在役 | 与 30 函数口径漂移未销账（batch17） | 本图以函数实证为准，新鲜度逐源复核待补 |
| batch238-240 债务三步 | IDS 落架 68,795 行、IMF WEO 416 行、BIS 3,220 行，三口径禁混算闸已建 | 债务域第一波已闭环，本图只登记不重采 |
| 语义官方源 9 类（batch10） | 8/9 已核（cn-tax/us-labor/cn-court/us-housing/cn-health/eu-trade/long-cn/us-sec），long-en 待裁，真卡 0 | 与阿拉丁同机构（SEC/EUR-Lex/gov.cn）分工：原文归语义、结构化归阿拉丁 |
| 吸收台账 batch8（130 行） | 前沿资讯吸收清单，非数据源台账；官方机构名命中仅 2 行 | 不与本图重复；吸收的是能力/资讯，不是采集源 |
| ALADDIN_SOURCES_RESEARCH（未写 10 源预研） | PBOC/SHFE-LME-CME/港口/CAAC/CCMA/ADSB/AIS/大湾区/中东主权基金/Bloomberg 富豪 | 多数已落地为 ingest；未落地：AIS 船舶（→本图 PortWatch 承接）、中东主权基金、CME 库存 |
| 《数据源总台账》5356d4c6 | 十七类枚举正本缺失（batch17 实查：类目表从未入脑），双坐标「十七类×做不了假 A/B/C/D」 | 本图硬数据等级 A-D 沿用该坐标；十七类对位待正本到仓 |
| 十七类覆盖对账 2026-12-10 | 就绪 0/部分 6/真缺口 11（fa70e15b），此后无新对账 | 本图第二三波即补真缺口候选，对账刷新待补 |

## 二、编目总览（机器目录 official-data-map.json/.csv，64 条）

十二域：宏观债务 9｜贸易海关 4｜能源 5｜航运航空 8｜农业粮食 3｜金融市场 11｜人口就业 6｜健康 2｜气候气象 4｜工业科技 4｜地矿 2｜制裁法规 6。
状态：已采 26｜已有（同机构扩数据集）2｜已登记未采/已登记 2｜全新 34。
波次：第一波 32（已在采+立刻采）｜第二波 18｜第三波备查 14。
每条登记：价值面（观势/八维/交易/生存）、硬数据等级、官方入口、钥匙、频率、覆盖、许可、已有状态、冲突检查、probe 结果。

### 第一波立刻采（全新且高价值，6 个）
1. **UN Comtrade**（全球双边贸易镜像，与中国海关双路查假）——预览 API 已实拉通，全量需免费钥匙。
2. **IMF PortWatch**（咽喉要道/港口日度船舶物理量）——ArcGIS 入口实拉通，承接旧 AIS 预研。
3. **EIA**（美国能源库存/产量，交易硬数据）——需免费钥匙注册。
4. **USDA PSD/WASDE**（全球农产品供需）——下载包入口活，数据包待核。
5. **OFAC SDN 制裁名单**（生存/合规）——CSV 直拉通。
6. **FAO 入口复核**（已采但 fenixservices 回 521，入口疑迁移，先修再谈扩采）。

### 第二波（18）要点
OECD、BIS 债务证券/跨境银行、WTO（钥匙）、Eurostat 贸易扩采、OPEC 月报（语义抽数）、UNCTAD、ECB（入口超时复核）、BLS/BEA（修订对照）、ILO、UN 人口、UNHCR、WHO GHO、NOAA 气候、USGS 地震矿产、EU/UN 制裁名单、IMF GDD。
### 第三波备查（14）要点
IEA/IATA 付费面、IRENA、IAEA PRIS、IMO GISIS、WFP、WHO 暴发、ECMWF、WMO、WIPO、ITU、UNIDO、ONS 模板、IEA 关键矿产。付费源只备查不采，免费报告走语义核验。

## 三、Top 入口一手实拉（2026-12-20，29 个探针）

**活（200）19 个**：世界银行 WDI、世界银行 IDS（巴基斯坦欠中国 22.385 十亿美元对平截图）、IMF SDMX、IMF PortWatch、BIS WS_TC（CSV 样本）、OECD SDMX、UN Comtrade 预览（美 2023 出口）、SEC EDGAR（Apple Assets）、WHO GHO、USGS 地震（2024-01-01 count=471）、Eurostat（EA20 HICP 2024-06=2.5%）、英国 ONS、UNHCR（2023 难民 31,637,408）、OFAC SDN CSV、NOAA/NWS、UN 人口、USDA 下载页、IMO 首页。
**未通（诚实登记，不等于源死）**：ECB 超时 20s、FRED csv 403（走现有通道）、FAO 521、ILO 400 参数、UNCTAD 400 路径、WTO 401 要钥匙、EIA 403 要钥匙、IEA 400、WIPO 404 路径、OPEC PDF 403、IRENA 连接被关。其余条目标「待核」不捏造。

## 四、冲突表（单独成节，预防重复建设）

| # | 冲突/重复风险 | 裁定（只留最强一个/分源标注） |
|---|---|---|
| 1 | 世界银行 WDI vs IDS 同机构 | WDI=宏观指标、IDS=债务矩阵，分数据集登记，债务只走 IDS 入口 |
| 2 | 债务三口径 IDS×IMF WEO×BIS | 禁混算（batch240 混算闸已建）；中国政府债务 WEO 广义 90.5%≠财政部显性，引用必标口径 |
| 3 | IMF WEO vs GDD 同机构 | WEO 主采政府债务，GDD 只补部门拆分，不双采同指标 |
| 4 | Comtrade 全球镜像 vs 中国海关一手 | 双路对照查假，同流向两数分标，不合并 |
| 5 | WTO 贸易总量 vs Comtrade 流量 | WTO 只采关税/规则面，流量只走 Comtrade |
| 6 | OECD vs Eurostat 欧洲数据 | OECD=成员国深账，Eurostat=欧盟高频，不双采同指标 |
| 7 | ECB 货币金融 vs Eurostat 实体统计 vs Frankfurter 汇率派生 | ECB 直采后 Frankfurter 退役；ECB/Eurostat 分工不重叠 |
| 8 | FRED 聚合 vs BLS/BEA 原始发布 | FRED 主采，原始源只作修订对照 |
| 9 | FAO 统计年鉴 vs USDA 供需预测 | USDA 快、FAO 慢，同商品两数分标 |
| 10 | IEA/EIA/OPEC 能源三方 | EIA 结构化主采，OPEC 语义抽数，IEA 付费备查；三方对照查假 |
| 11 | PortWatch 船舶流量 vs SCFI 运价 vs IMO 登记 | 流量/价格/登记三面分标，不互相替代 |
| 12 | CAAC 运输量 vs ADSB 物理架次 vs IATA 付费 | ADSB+CAAC 双路，IATA 备查 |
| 13 | UN 人口 WPP vs WB WDI 人口 | WDI 引 WPP，只采 WPP 原件 |
| 14 | ILO 模型失业率 vs 各国调查失业率 | 分标口径，禁混算 |
| 15 | SEC 结构化 XBRL vs 语义 us-sec 申报原文 | 同源两面：阿拉丁采数、语义存文，不重复采同件 |
| 16 | EUR-Lex 法规原文（语义 eu-trade）vs EU 制裁名单（阿拉丁） | 原文语义、名单阿拉丁 |
| 17 | gov.cn 政策事件（阿拉丁）vs 语义 long-cn/cn-tax 原文 | 事件登记阿拉丁、原文语义 |
| 18 | OFAC/EU/UN 三份制裁名单 | 合并去重，来源逐条分标 |
| 19 | 非官方源（东财/CoinGecko/Forbes/LME 代理/协会 CCMA·CAAM） | 硬等级 C 或标注代理/协会口径，只作对照不作底；LME 待官方直连评估 |
| 20 | yml 25 源 vs 引擎 30 函数 | 差 5 源（ust/imf/wayback/customs/forbes）调度销账待补，本图不新增同名源 |
| 21 | 吸收台账 130 行 vs 本图 | 吸收=资讯/能力，本图=采集源，不重复登记 |
| 22 | AIS 船舶旧预研 vs PortWatch | PortWatch 为 IMF 官方派生面，承接 AIS 需求，不再自建 AIS 原始采集（除非 PortWatch 覆盖不足实证） |

## 五、施工序与待补
1. 第一波 6 个立刻采：Comtrade 钥匙+全量、PortWatch 采集器、EIA 钥匙、USDA 数据包、OFAC 名单落架、FAO 入口修复复核。
2. 钥匙类（WTO/EIA/Comtrade 全量/BLS/BEA/ECMWF）走凭证纪律：注册后入对应 vault，值不入文件/日志。
3. 失败入口逐个复核（ECB/ILO/UNCTAD/WIPO/IRENA/OPEC），通了改 probe 状态，死了换官方新入口。
4. 目录卡入《数据源总台账》5356d4c6（嵌入修复后指挥官亲手入账回读）；十七类正本到仓后域→类对位。
5. 每源落架前算 D1 预算（全量进货架，D1 只目录卡+热聚合，同 IDS 纪律）；生产时点属掌舵人保留。

## 文件
- `official-data-map.json` / `.csv`：64 条机器目录（build_map.py 生成，可重跑）。
- `validate_map.py`：校验（条数/唯一 id/字段齐/十二域/波次/硬等级/probe200≥15/CSV 对齐）。
- 本 README：地图正文+已有盘点+冲突表。
