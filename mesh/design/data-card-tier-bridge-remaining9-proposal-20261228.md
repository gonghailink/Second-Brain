# 卡档桥剩余 9 类映射提案稿（2026-12-28，S5，待指挥官落字）

> 状态：**提案，未定版，未施工**。B1–B8 已覆盖全部有直接档位行的卡类
> 192/214 卡（`8d106331`，测试 31/31）；剩余 9 类 22 卡具名未映射
> `card_category_not_yet_bridged`，不硬凑。本稿只给指挥官裁定选项与
> 推荐，落字后才开 B9 起施工。sellable=0、charging=false、三锁 0/17、
> supply_ready=false 全程不变；授权≠供应。

## 一、真数（亲数 214 张真卡，2026-12-28）

| 剩余卡类 | 卡数 | 真卡（source_id） | 层级 | 次类 |
|---|---|---|---|---|
| 企业法人 | 4 | companies-house-bulk、gleif-lei-api、opencorporates-api、sec-edgar-api | dataset×4 | 经济财政×1（SEC） |
| 人道灾害 | 3 | fema-openfema-api、hdx-ckan-package-search、reliefweb-updates-rss | dataset×2+portal×1 | 政府公共×1（HDX） |
| 地理空间 | 3 | geonames-countryinfo-dump、osm-nominatim-api、usgs-earthquake-api | dataset×3 | 人道灾害×1（USGS） |
| 文化图书 | 3 | internet-archive-advancedsearch-api、nasa-images-api、openlibrary-search-api | dataset×3 | 知识图谱×1、教育科研×1 |
| 劳动就业 | 2 | bls-public-api、ilostat-rplumber-api | indicator×2 | 经济财政×1（BLS） |
| 通用知识图谱/网页语料 | 2 | common-crawl-collinfo-api、wikidata-api | dataset×2 | — |
| 环境气候 | 2 | epa-envirofacts-api、openaq-aws-archive | dataset×2 | 健康医药×1（OpenAQ） |
| 生物生态 | 2 | gbif-api、inaturalist-api-v1-observations | dataset×2 | — |
| 新闻事件 | 1 | gdelt-doc-api-v2 | dataset×1 | — |
| **合计** | **22** | | portal 仅 1（HDX，封顶 headline 口径照旧） | |

对照面：档位登记册 17 行中尚无卡直供的 9 行——ai_compute（seq1）、
sovereign_credit（2）、wealth_migration（3）、livability（4）、
happiness（5）、freedom（6，美方视角标签）、military_spending（14，
SIPRI 许可停门外）、innovation_patents（15，教育科研 also_maps 已
暴露不授权）、cross_border_finance_debt（16，经济财政 also_maps 已
暴露不授权）。**两个 9 不等于一一对应**：卡类是供应侧分类（DCAT
标尺），档位类是产品/研判主题；把剩余卡类硬塞进空档位行（如地理
空间→宜居、文化图书→幸福指数）会造假供应，明确不推荐。空档位行
继续 coverage=gap 诚实标，等对应真源采集（如 Epoch AI、评级机构），
不拿现有卡凑数。

## 二、四条路线（每类选一）

- **NEW_TIER**：档位登记册扩行（seq18 起），新类照四档矩阵
  （free headline / entry 选类 deep / 中级购买 deep / 高级 deep_api），
  锁未齐恒 supply_ready=false。代价：档位类变多、entry 选类面变宽，
  须同步会员开关目录与驾驶舱渲染（数值不写死，配置驱动）。
- **MAP_EXISTING**：桥到现有档位行，次类/also_maps 只暴露不授权，
  口径同 B3。代价：语义稀释，须在桥注释与渲染面标明来源卡类。
- **INTERNAL_ONLY**：不进售卖档位，只作军师引用/内部底座，
  headline 封顶，引用分级照 D6（citable/signal_only/never_cite）。
- **HOLD**：暂挂具名未映射，等第二真源或许可核清再议。

## 三、逐类提案与推荐

| 卡类 | 最近档位行（契合度） | 推荐 | 理由 |
|---|---|---|---|
| 企业法人 4 | cross_border_finance_debt（弱：仅 SEC/GLEIF沾边，Companies House/OpenCorporates 是法人登记本体） | **NEW_TIER `corporate_registry` 企业法人登记 seq18** | 法人登记是独立可售主题（尽调/风控），4 卡全 dataset 无 portal；硬桥跨境金融会误导购买者。SEC 次类经济财政不授权照旧。 |
| 环境气候 2 | energy/health（弱：OpenAQ 次类健康，EPA 是环境本体） | **NEW_TIER `environment_climate` 环境气候 seq19** | 环境/空气质量是独立主题，与能源、粮食并列才不稀释；2 卡虽薄但主题完整，后续增源只改队列。 |
| 劳动就业 2 | gdp_per_capita（中强：BLS 次类经济财政、两卡皆 indicator） | **MAP_EXISTING → gdp_per_capita**，桥面标 `also_maps`/来源标签「劳动就业」 | 就业是宏观经济指标族，单开档位行只有 2 卡过薄；桥后 entry 选经济类可深看就业。备选：指挥官若要粒度，改 NEW_TIER `labor`。 |
| 人道灾害 3 | livability（弱） | **INTERNAL_ONLY**（HDX portal 封顶 headline） | 灾害/人道是军师风险信号而非稳定售卖主题；FEMA/ReliefWeb 时效性强，signal_only 引用更诚实。 |
| 地理空间 3 | —（无） | **INTERNAL_ONLY** 底座层 | GeoNames/OSM 是地理底座、USGS 是灾害信号；底座不按类售卖，支撑其它类地理维度。 |
| 文化图书 3 | education（弱：仅 NASA 次类教育） | **INTERNAL_ONLY** | Internet Archive/OpenLibrary 是语料库非教育数据；桥教育会稀释教育类口径。 |
| 通用知识图谱/网页语料 2 | —（无） | **INTERNAL_ONLY** 核心底座 | Wikidata/Common Crawl 是意义引擎/军师底座，永不按类售卖（同军师 API 不外卖逻辑）。 |
| 生物生态 2 | —（无） | **HOLD → 内部先行** | GBIF/iNaturalist 主题成立但用户面未验；先内部引用，用户需求实证后再议 NEW_TIER `biodiversity`。 |
| 新闻事件 1 | —（无） | **HOLD** | 仅 GDELT 单源过薄，许可与口径未核；先 signal_only，第二真源入列后再议 NEW_TIER `news_events`。 |

## 四、采纳推荐的影响真数

- 新桥 3 类 8 卡（企业法人 4 + 环境气候 2 + 劳动就业 2）：
  覆盖 192/214 → **200/214**；档位行 17 → 19。
- INTERNAL_ONLY/HOLD 6 类 14 卡具名保留，不算覆盖、不假供应；
  200 + 14 = 214 对平。
- 若指挥官加开生物生态+新闻事件两新行：覆盖 203/214，档位行 21，
  内部保留 11 卡。**不推荐现在开**（单源/未验需求）。
- 三锁仍 0/17、sellable=0：桥通只解决「对到哪一档」，不解决
  「能不能供、能不能卖」；supply_ready 全 false 不变。

## 五、请指挥官落字（五问）

1. 企业法人、环境气候扩档位行（seq18/19）是否批准？类名/id 照本稿
   还是另定？
2. 劳动就业桥 gdp_per_capita（带来源标签）还是单开 `labor` 行？
3. 人道灾害/地理空间/文化图书/知识图谱定 INTERNAL_ONLY 是否同意？
   引用分级（citable/signal_only）逐类由谁定？
4. 生物生态、新闻事件 HOLD 条件（第二真源/需求实证）是否照本稿？
5. 空档位 9 行（ai_compute 等）维持 gap 等真源、不拿剩余卡凑数，
   是否确认？

落字后施工序：登记册扩行+矩阵测试 → B9 企业法人 → B10 环境气候 →
B11 劳动就业 → 覆盖重算 200/214 回读 → 驾驶舱/会员开关目录同步；
每步测试绿推仓，指挥官验收销账，六弟不自销账。
