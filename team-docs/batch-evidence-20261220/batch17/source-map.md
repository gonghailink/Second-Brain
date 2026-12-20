# 采集源→十七类映射稿（五线十七批第2线，2026-12-20）

判定：**待补**。十七类逐类名称正本缺失（十六批实查：本地/账本仓/脑内《数据源总台账》5356d4c6/阿拉丁正本 fa70e15b 均无枚举，类目表从未入脑），本稿**不编类目**。做法：引擎 30 个 ingest 函数逐一映射到候选域簇（按函数实际采集对象归类，一手实查 worker.js 151,915B），正本表到仓后域簇→类目一对一换名、cat01–17 占位同步替换，映射骨架不重做。

## 已知口径（有据）
- 十七类=国家指标深数据类目，慢结构、跨类逐国年度深账本；双坐标「十七类领域 × 做不了假 A/B/C/D，缺一不入册」（5356d4c6）。
- 覆盖对账 2026-12-10：就绪 0 / 部分 6 / 真缺口 11（fa70e15b），此后无新对账登记。
- 行业聚合类目咬合十七类（2026-12-19 定版），样机 cat01–17 占位（batch13）；原型 minCohort 默认 5 与定版 50 待同步。
- 引擎函数 30 个 vs 2026-11-27 基线 21 源在役，口径漂移未销账。

## 30 函数逐一映射（函数 → 采集对象实证 → 候选域簇）

| # | 函数 | 采集对象（worker.js 实证） | 候选域簇 |
|---|---|---|---|
| 1 | ingestFRED | fred.stlouisfed.org 系列（FRED_SERIES 表） | 货币与宏观（美） |
| 2 | ingestSEC | data.sec.gov，sec.*.filings_90d / days_since_13f / days_since_10x | 金融市场与机构披露 |
| 3 | ingestStats | stats.gov.cn，stats.cpi_yoy / ppi_yoy / power_gen / 工业增加值 | 物价与工业（中） |
| 4 | ingestCFTC | publicreporting.cftc.gov，cftc.noncomm_net_* 持仓净额 | 大宗持仓 |
| 5 | ingestUST | api.fiscaldata.treasury.gov，ust.total_pub_debt 等 | 财政与主权债（美） |
| 6 | ingestIMF | imf.org，imf.debt_gdp_* 各国政府债/GDP | 财政与主权债（全球） |
| 7 | ingestRBI | rbi.org.in WSS，rbi.gold_inr_* 印度央行黄金 | 央行储备 |
| 8 | ingestPBOC | pbc.gov.cn 央行数据 | 货币与央行（中） |
| 9 | ingestSHFE | shfe.com.cn 上期所行情 | 金属与大宗（中） |
| 10 | ingestLME | westmetall.com LME 金属价 | 金属与大宗（全球） |
| 11 | ingestCAAC | caac.gov.cn 民航运输量 | 航空与物流 |
| 12 | ingestCCMA | cncma.org 工程机械（ccma.*_yoy） | 工业与制造（工程机械） |
| 13 | ingestADSB | adsb.* 航班架次（基线须 ≥28 点） | 航空与物流（物理量） |
| 14 | ingestMOT | xxgk.mot.gov.cn 交通运输量 | 航空与物流（交通） |
| 15 | ingestEastmoney | datacenter-web.eastmoney.com 财经数据 | 金融市场（中） |
| 16 | ingestSAFE | safe.gov.cn 外汇管理局数据 | 外汇与跨境（中） |
| 17 | ingestGovPolicy | sousuo.www.gov.cn 政策文件 | 政策与政府 |
| 18 | ingestCoingecko | api.coingecko.com 加密行情 | 加密与稳定币 |
| 19 | ingestFAO | fao.org 粮农数据 | 农业与粮食 |
| 20 | ingestTIC | ticdata.treasury.gov 跨境证券持有 | 外汇与跨境（美） |
| 21 | ingestSCFI | 上海出口集装箱运价指数 | 贸易与航运 |
| 22 | ingestNDRC | ndrc.gov.cn 发改委数据 | 政策与政府（产业） |
| 23 | ingestCAAM | caam.org.cn 汽车产销 | 工业与制造（汽车） |
| 24 | ingestWayback | archive.org 存档快照 | 存档与证据 |
| 25 | ingestWB | api.worldbank.org 世界银行指标 | 宏观（全球） |
| 26 | ingestCustoms | customs.gov.cn 海关进出口 | 贸易与航运（中） |
| 27 | ingestForbes | forbes.com 富豪/企业榜单 | 金融市场与机构 |
| 28 | ingestEurostat | ec.europa.eu 欧盟统计 | 物价与宏观（欧） |
| 29 | ingestNBIM | nbim.no 挪威主权基金 | 主权基金与机构 |
| 30 | ingestFRX | api.frankfurter.dev 汇率 | 汇率 |

## 域簇汇总（候选，非十七类正本）
共 14 簇：货币与宏观/央行（FRED、PBOC）｜央行储备（RBI）｜财政与主权债（UST、IMF）｜物价与工业/宏观（Stats、Eurostat、WB）｜外汇与跨境（SAFE、TIC）｜汇率（FRX）｜贸易与航运（Customs、SCFI）｜航空与物流（CAAC、ADSB、MOT）｜工业与制造（CCMA、CAAM）｜金属与大宗/持仓（SHFE、LME、CFTC）｜农业与粮食（FAO）｜金融市场与机构（SEC、Eastmoney、Forbes、NBIM）｜加密与稳定币（Coingecko）｜政策与政府（GovPolicy、NDRC）｜存档与证据（Wayback）。
注：14 簇 ≠ 17 类，差 3 席大概率对应 0/6/11 中真缺口类（无函数覆盖）；簇内多源（如金融市场 4 源）正本到后可能拆类。**不预填、不凑数。**

## 缺口与施工序
1. 六弟交十七类对账表原稿/模板集 v1 入账本仓 docs（十六批施工单），指挥官验收登记 fa70e15b+5356d4c6。
2. 表到后：14 簇→17 类逐一对位，无簇类目=真缺口立采集单；多源簇按正本拆分；cat01–17 换真名、minCohort 改 50 复跑。
3. 30 函数 vs 21 源漂移销账：逐函数登记入册源/合源关系，补做不了假 A/B/C/D 坐标（定义在正本，未到不臆标）。
4. 逐源新鲜度/最近成功时间 D1 只读查（避读量高峰），0/6/11 刷新对账。
5. Scrapling 待补 26 处补真实数后三腿判定（LIUDI202612200020 诚实版在册）。
