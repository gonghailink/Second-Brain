# 教育 P0 三源深挖设计与覆盖实数（CMD20261228018 · slot S5）

> 状态：设计稿（样本探针已跑、全量未入库）。硬闸不变：`sellable=0`、`charging=false`、`price=null`、三锁 0/19。
> 判定：**待补·可施工**——三源官方门与核心指标面已亲核、覆盖实数已探得；未全量采集入库，不冒充「全球已覆盖」。
> 探针日期：2026-12-28（Asia/Shanghai）。所有数字带来源标签；查不到标待补，不垫数。

## 0. 存量与问题

- 教育科研 9 卡桥 `education` 行，纯教育统计仅 UNESCO UIS 一卡【来源：CMD018 简报】。
- `worldbank-catalogue-card.json` 主类经济财政、次类人口社会；`unicef-catalogue-card.json` 主类人口社会、次类健康医药；`unesco-catalogue-card.json` 主类教育科研【来源：主仓 `executor/semantic/*-catalogue-card.json` 2026-12-28 gh api 回读】。
- 掌舵人要求：教育数据全球都有、方便拓展市场。故 P0 不是再加新源，而是把已入账三源的教育面挖全、落 `education` 行、给出逐指标覆盖实数与缺口名单。

## 1. World Bank Indicators API v2 教育面

官方门：`https://api.worldbank.org/v2/`，无 key【来源：World Bank Data Help Desk《About the Indicators API》；存量卡同记】。WDI 为 source 2；教育指标多源自 UNESCO UIS 经世行转录（例 `SE.XPD.TOTL.GD.ZS` 元数据 Source 字段明示 Data API, UNESCO/UIS，accessed 2026-03-19【来源：databank.worldbank.org metadataglossary 同代码页】）——**口径锚仍是 UIS，世行是分发面，不与 UIS 双算同一观测**。

探针方法（可复跑）：`GET /v2/country?per_page=400` 得 296 行 = 217 个真实经济体 + 79 个聚合【来源：api.worldbank.org 2026-12-28 实查】；逐指标 `GET /v2/country/all/indicator/{code}?date=2010:2026&per_page=20000`，只计 217 真实经济体、非空值，按国取最新年份。响应 `lastupdated=2026-12-16`【同上】。注：`mrv=1` 参数口径会严重低估（只回最新窗内有值国），禁用 mrv 计覆盖——本表用全窗法。

### 1.1 核心指标清单与覆盖实数【来源：api.worldbank.org/v2 2026-12-28 全窗探针】

| 官方代码 | 口径（官方名） | 2010–26 有值国 | 最新≥2020 国 | 最新≥2023 国 | 最大年份 | ≥2020 缺失国数（/217） |
|---|---|---:|---:|---:|---:|---:|
| SE.PRE.ENRR | 学前毛入学率 % | 198 | 148 | 0 | 2022 | 69 |
| SE.PRM.ENRR | 小学毛入学率 % | 203 | 196 | 190 | 2025 | 21 |
| SE.SEC.ENRR | 中学毛入学率 % | 200 | 181 | 163 | 2025 | 36 |
| SE.TER.ENRR | 高等毛入学率 % | 190 | 167 | 151 | 2025 | 50 |
| SE.PRM.NENR | 小学净入学率 % | 183 | **0** | 0 | **2019** | 217 |
| SE.SEC.NENR | 中学净入学率 % | 166 | **0** | 0 | **2019** | 217 |
| SE.PRM.CMPT.ZS | 小学完成率（末年级毛入学比）% | 192 | 173 | 159 | 2025 | 44 |
| SE.SEC.CMPT.LO.ZS | 初中完成率（同上法）% | 195 | 177 | 160 | 2025 | 40 |
| SE.ADT.LITR.ZS | 成人识字率 15+ % | 145 | 109 | 60 | 2025 | 108 |
| SE.ADT.1524.LT.ZS | 青年识字率 15–24 % | 151 | 113 | 61 | 2025 | 104 |
| SE.PRM.ENRL.TC.ZS | 小学生师比 | 200 | 188 | 181 | 2025 | 29 |
| SE.SEC.ENRL.TC.ZS | 中学生师比 | 170 | **0** | 0 | **2019** | 217 |
| SE.XPD.TOTL.GD.ZS | 政府教育支出占 GDP % | 191 | 184 | 165 | 2025 | 33 |
| SE.XPD.TOTL.GB.ZS | 政府教育支出占政府总支出 % | 188 | 180 | 160 | 2025 | 37 |
| SE.PRM.UNER.ZS | 小学适龄失学 % | 196 | 181 | 170 | 2025 | 36 |
| SE.SEC.UNER.LO.ZS | 初中适龄失学 % | 190 | 173 | 157 | 2025 | 44 |
| SE.COM.DURS | 义务教育年限（年） | 199 | 199 | 199 | 2025 | 18 |

性别拆分同面可得（例 `SE.PRM.ENRR.FE/.MA` 2010–26 探针 mrv 窗各 99 国【同源探针】；全窗数待施工时同法补齐，不在此垫数）。`SE.LPV.PRIM` 学习贫困在 WDI 面近乎空（探针仅 1 国）【同上】——学习成果不走世行面，走 UIS/UNICEF（见 §2/§3），具名冲突不混算。

**关键发现（断更三件）**：`SE.PRM.NENR`、`SE.SEC.NENR`、`SE.SEC.ENRL.TC.ZS` 在 WDI 最大年份均为 2019、≥2020 覆盖 0 国；`SE.PRE.ENRR` 最大 2022。净入学与中学生师比的现行面必须由 UIS 直采补齐（§3），世行切片只登记断更事实、不拿旧值充新。

### 1.2 区域 / 收入组拆分（≥2020 有值国）【来源：同探针，区域/收入组取 /v2/country 字段】

分母：217 经济体 = 欧洲中亚 58、撒哈拉以南非洲 48、拉美加勒比 42、东亚太平洋 37、中东北非阿富汗巴基斯坦 23、南亚 6、北美 3；高收入 86、中高 59、中低 47、低收入 25【来源：api.worldbank.org/v2/country 2026-12-28】。

示例三指标（其余施工时同法全表落卡，不在此逐行抄满）：

- `SE.PRM.ENRR` ≥2020 共 196 国：欧洲中亚 52、撒南非洲 46、拉美 40、东亚太平洋 30、中东北非 19、南亚 6、北美 3；高 75、中高 56、中低 45、低 20。缺失 21 国具名：AFG ASM BLR CAF CHI DJI FRO GRL GUM IMN LBY MAF MMR MNP NCL PRK PYF SDN VIR XKX YEM【同探针】。
- `SE.XPD.TOTL.GD.ZS` ≥2020 共 184 国：欧洲中亚 49、撒南非洲 42、拉美 39、东亚太平洋 29、中东北非 16、南亚 6、北美 3；高 71、中高 53、中低 44、低 16。缺失 33 国，样本具名：AFG ASM BRN CHI DJI EGY ERI FRO GIB GNB GNQ GRL GUM IMN IRQ LBY LIE MAF MKD MMR…（全名单施工落卡）【同探针】。
- `SE.ADT.LITR.ZS` ≥2020 共 109 国（最薄）：撒南非洲 34、东亚太平洋 20、拉美 19、欧洲中亚 16、中东北非 15、南亚 5、北美 0；高 23、中高 38、中低 31、低 17。缺失 108 国——多为高收入国不报识字（AUS CAN DEU 等在缺失样本内）【同探针】，属「不适用/不报」而非采集失败，卡面须分开标 `not_reported` 与 `missing`，不许用 100% 垫。

## 2. UNICEF Data Warehouse SDMX 教育面

官方门：`https://sdmx.data.unicef.org/ws/public/sdmxapi/rest/`，无 auth【来源：data.unicef.org《SDMX API Queries》官方文档；存量卡同记】。Dataflow 目录实查共 46 个，其中教育 6 个【来源：sdmx.data.unicef.org dataflow 目录 2026-12-28 实查】：

| dataflow | 官方名 | 用途 |
|---|---|---|
| EDUCATION | EDU - Access and Completion (HH Survey Data) | 住户调查口径：失学/完成/就学，按性别·财富五分位·城乡拆 |
| EDUCATION_UIS_SDG | EDU - SDG Indicators (UIS Database) | UIS SDG4 转发面（模型值含 `_UIS_MOD`） |
| EDUCATION_FLS | EDU - Learning and Skills | 基础学习技能（MICS FLS） |
| EDUCATION_FLS_NUMERACY / _SUBNATIONAL | 识数拆解 / 次国家 | 学习成果深挖 |
| EDUCATION_LG | Education - Learning Gradient (MICS FLS) | 学习梯度 |

指标面实查：`EDUCATION_UIS_SDG` 结构含 `UIS_INDICATOR` 代码表 72 码（NER_0_CP、ROFST_1/2/3_CP、CR_1/2/3、MATH/READ_PRIMARY·LOWERSEC·G2、CR_MOD_*、ROFST_MOD_*、PRYA_* 等，含性别拆）【来源：同 dataflow 结构 references=all 2026-12-28 实查】；UNICEF 自有 `ED_*` 指标 76 个（ED_ROFST_L1/L2/L3 及 _ADM 行政口径、ED_CR_L1/L2/L3、ED_ANAR_* 调整净就学、ED_FLS_READ/NUM、ED_SE_LPV_PRIM 学习贫困、ED_LN_R/M_* 最低熟练度）【同上 CL_UNICEF_INDICATOR 代码表】。

样本实数（非全量）：`EDUCATION_UIS_SDG / ED_ROFST_L1_UIS_MOD`（小学失学率模型值，总性别/总城乡/总财富）2020–2025 拉得 1814 行、303 个 REF_AREA，其中三字母国家码 206 个、其余 97 为区域聚合【来源：sdmx.data.unicef.org CSV 样本 2026-12-28】。注：该流 DATA_SOURCE 明示「UNICEF aggregates based on the UIS data」——**与 UIS 同源，不双算**；UNICEF 独有价值在住户调查面（EDUCATION 流的财富/城乡拆分）与 FLS 学习面。

**儿童口径与世行差异（具名不混算）**：
1. 世行 `SE.PRM.CMPT.ZS` = 末年级毛入学比（行政流）；UNICEF/UIS `CR.1`（SDG 4.1.2）= 超龄 3–5 岁组完成末年级比例（住户调查/模型）。同名「完成率」不同法，卡面分列 `completion_admin_gir` 与 `completion_sdg412`，禁止平均/互填。
2. 失学：世行 `SE.PRM.UNER.ZS` 为行政口径百分比；UNICEF 有三套——`ED_ROFST_L1_ADM`（行政）、`ED_ROFST_L1`（调查）、`ED_ROFST_L1_UIS_MOD`（UIS 模型）。三套分列，模型值标 `modelled=true`。
3. 就学 vs 入学：UNICEF `ED_ANAR_*` 是调整净**就学**率（调查时点在学），世行/UIS 入学率是学年**注册**口径，不等同。
4. 学习成果：UNICEF FLS（7–14 岁基础阅读/识数，MICS）与 UIS SDG 4.1.1 最低熟练度（在校生测评）人群不同（全体儿童 vs 在校生），分列。

## 3. UNESCO UIS 深挖（口径锚）

官方门：`https://api.uis.unesco.org/api/public/`，无 auth、无速率限制（官方文档明示）、单查上限 100,000 记录【来源：api.uis.unesco.org 官方文档 2026-12-28】。当前默认数据版本 `20261207-ffe9f8e4`，EDUCATION 主题「November 2026 Data Release」、lastUpdate 12/11/2026【来源：/api/public/versions/default 实查】。

目录实数【来源：/api/public/definitions/geounits 与 /definitions/indicators 2026-12-28 实查】：geo 单位 467 = NATIONAL 241 + REGIONAL 226；指标 5,556 个，其中 EDUCATION 主题 5,225 个。官方背景文件称 2025 年 9 月版覆盖「over 200 countries and territories」、SDG4.1.6/4.1.4 覆盖高、4.4.2/4.7.4/4.6.2 缺口持续【来源：UIS《Background information…September 2025》官方 PDF】——与本探针方向一致，缺口具名照此三项起步。

### 3.1 SDG4 核心指标覆盖（2015–2026 窗，NATIONAL 口径）【来源：api.uis.unesco.org data/indicators 逐指标探针 2026-12-28】

| UIS 代码 | SDG 对应 | 口径 | 2015–26 有值国（/241） | 最新≥2023 | 最新≥2020 | 最大年份 |
|---|---|---|---:|---:|---:|---:|
| GER.1 | — | 小学毛入学率 % | 209 | 196 | 202 | 2026 |
| GER.2T3 | — | 中学毛入学率 % | 203 | 169 | 187 | 2026 |
| GER.5T8 | — | 高等毛入学率 % | 187 | 154 | 170 | 2026 |
| NER.02.CP | 4.2.2 近似 | 学前净入学率 % | 192 | 168 | 180 | 2026 |
| CR.1 / CR.2 / CR.3 | 4.1.2 | 完成率 小学/初中/高中 % | 162 / 163 / 175 | 81 / 104 / 104 | 127 / 132 / 141 | 2026 |
| ROFST.1.CP / .2.CP / .3.CP | 4.1.4 | 失学率 小学/初中/高中 % | 197 / 194 / 196 | 175 / 163 / 170 | 186 / 179 / 181 | 2026 |
| LR.AG15T99 | 4.6.1 近似 | 成人识字率 15+ % | 132 | 61 | 111 | 2025 |
| LR.AG15T24 | — | 青年识字率 % | 138 | 62 | 115 | 2025 |
| PTRHC.1 / PTRHC.2T3 | 4.c 近似 | 生师比 小学/中学 | 204 / 186 | 185 / 142 | 194 / 162 | 2026 |
| XGDP.FSGOV | 1.a.2/4 财政 | 政府教育支出占 GDP % | 190 | 166 | 185 | 2026 |

层级/性别拆分：目录内同族码齐备（例 CR.1 共 375 个完成率变体码、Out-of-school 族 424 码、Literacy 族 164 码，含 `.F/.M/.GPIA` 及残疾/地点/财富平价指数【来源：definitions/indicators 名称检索计数 2026-12-28】）；最低熟练度族（MATH./READ. G2/G3/小学末/初中末）110 码【同上】，但单码记录薄（例 MATH.G2 全史 365 条）——学习成果是覆盖最薄面，标待补不垫。
缺报具名（方向）：完成率 CR.1 2015–26 缺 79/241 国、≥2023 仅 81 国——调查周期性（DHS/MICS 3–5 年一轮）所致，卡面须带 `latest_year` 逐国展示，不许只报「全球完成率」；识字缺 109/241，多为高收入不报（同 §1.2）。逐国缺报全名单施工时由探针同法生成落卡（本稿只给计数+方法，不手抄名单防错）。

### 3.2 三源同名指标口径对照（冲突具名）

| 概念 | UIS（锚） | World Bank WDI | UNICEF | 裁定 |
|---|---|---|---|---|
| 小学完成率 | CR.1（SDG4.1.2 调查/模型） | SE.PRM.CMPT.ZS（行政 GIR） | ED_CR_L1（调查）/ ED_CR_L1_UIS_MOD（模型） | 三法分列，锚=CR.1 |
| 小学失学率 | ROFST.1.CP | SE.PRM.UNER.ZS（行政） | ED_ROFST_L1_ADM/_调查/_UIS_MOD | 锚=ROFST.1.CP，模型标 modelled |
| 教育支出占 GDP | XGDP.FSGOV | SE.XPD.TOTL.GD.ZS（源自 UIS） | —（无此面） | 同源，只采 UIS 一份，世行面作交叉核对不双算 |
| 净入学率 | NER.02.CP 等（现行） | SE.PRM.NENR（2019 断更） | ED_ANAR_*（就学非入学） | 锚=UIS；世行旧值只作历史 |
| 生师比中学 | PTRHC.2T3（现行） | SE.SEC.ENRL.TC.ZS（2019 断更） | — | 锚=UIS |
| 学习成果 | MATH/READ 最低熟练度（在校生） | SE.LPV.PRIM（WDI 面近空） | ED_FLS_*（全体儿童）+ ED_SE_LPV_PRIM | 人群不同分列，不互填 |

## 4. 全球覆盖表（汇总口径）

- 覆盖国家总数（分母分源具名，不混）：世行真实经济体 217【api.worldbank.org】；UIS NATIONAL geo 241【api.uis.unesco.org】；UNICEF 样本流三字母国家码 206（仅 ED_ROFST_L1_UIS_MOD 2020–25 样本，非全仓分母）【sdmx.data.unicef.org 样本】。三者国家集不完全重合（领地/聚合口径差），施工时建 ISO3 对照表，`geo_code` 统一 ISO3、聚合单列不进国家计数。
- 核心指标最新年份与缺失：见 §1.1（世行面）与 §3.1（UIS 面）两表——每指标均有「有值国/≥2020/≥2023/最大年份/缺失数」，不许只报全球无实数（CMD018 ④ 已满足于设计层；逐国名单施工落卡）。
- 区域/收入组：世行面分母与三指标拆分见 §1.2；UIS 面无收入组字段，施工时借世行 country 表按 ISO3 贴区域/收入组标签（标签来源具名 World Bank，不冒充 UIS 原生字段）。
- 缺口与补源候选（官方门优先）：
  1. 净入学/中学生师比现行值 → UIS 直采（已在本设计内，非新源）。
  2. 学习成果薄覆盖 → UIS MATH/READ 族 + UNICEF EDUCATION_FLS（已在本设计内）；仍缺国标待补，不引入非官方测评拼凑。
  3. 识字高收入不报 → 标 `not_reported`，不补源、不垫 100%。
  4. SDG 4.4.2 数字素养 / 4.7.4 全球公民 / 4.6.2 成人读写算熟练度 → UIS 官方自认缺口【UIS 背景文件】，P0 只登记缺口，补源候选待指挥官另令（候选方向：UIS 同门新码随版本更新自动纳入，不新开非官方门）。
  5. 职业教育/高等细分、教师资格（4.c.1）→ UIS 目录内有码（5,225 教育指标内），P1 扩面，P0 不贪全。

## 5. 切片落行设计（CMD018 ① 二选一裁定）

**裁定：切片卡（每源一张教育切片卡），不做指标级子卡。** 理由：指标级子卡会把卡数炸到三位数且与源卡重复计数；切片卡一张承载指标清单+覆盖表+口径对照，与存量卡同构。

- 新增 2 张切片卡：`worldbank-education-slice`（主类教育科研、次类经济财政，`parent_source_id=worldbank-api`）、`unicef-education-slice`（主类教育科研、次类人口社会，`parent_source_id=unicef-sdmx-api`）。
- UNESCO UIS 不新开卡：在存量 `unesco-catalogue-card.json` 上深挖扩面（指标清单/覆盖表字段补齐），原卡主类已是教育科研。
- **不双算闭合式**：源台账 127 不变（切片不是新源，`source_count` 不增）；卡面总数 = 127 源卡 + 2 切片卡 = 129；`education` 行 = 存量 9 桥卡 + 2 切片卡 = 11（unesco 卡已在 9 内不重复加）。原卡不动：worldbank/unicef 原卡主类不改，切片卡以 `slice_of` 指针回指，原卡加 `slices:[...]` 反向指针（施工时改，须回读）。
- 切片卡字段（过 CMD010 四字段闸的设计面，四字段正本以 CMD010 为准、施工前对版）：`official_door`（官方门 URL）/ `licence`（§6 结论）/ `coverage`（逐指标实数表+探针方法+日期）/ `calibre_anchor`（口径锚与冲突具名 §3.2）。另带硬闸字段 `sellable=0, price=null, charging=false` 与 `flips=false`（未入库不翻真数）。
- 采集链：只进统一单 cron（不新开定时），链照 CMD013（采集→入湖→目录卡→偏差验收的既有链，本稿不另造链）；刷新节奏跟源版本走——UIS 看 `versions/default` 版本号变化、世行看 `lastupdated`、UNICEF 看 dataflow 结构版本，版本未变不重拉全量（省 CF 读写）。
- 样本与全量分开标：本稿全部数字为**探针样本实数**（官方 API 当日返回计数），卡面 `evidence_level=probe`；全量入库后才升 `evidence_level=full` 并翻真数，未入库前任何对外说法只能是「设计完成、覆盖可达 X 国（探针）」，不许说「已覆盖全球」。

## 6. 许可逐源亲核（可采 / 可供 / 可卖恒假 / 可引）

| 源 | 许可（官方亲核） | 可采 | 可供（内部/会员面展示） | 可卖 | 可引 |
|---|---|---|---|---|---|
| World Bank WDI | CC BY 4.0，须署名「The World Bank: Dataset name: Data source」；第三方指标可能附加条件【data.worldbank.org/summary-terms-of-use；指标元数据 License Type: CC BY-4.0】 | 是 | 是（署名） | **否（恒假，sellable=0）** | 是（署名） |
| UNESCO UIS | CC BY-SA 4.0【api.uis.unesco.org 官方文档明示】；ShareAlike：改编须同许可 | 是 | 是（署名+SA 传染须登记：切片卡派生数据同许可标注） | **否（恒假）** | 是（署名） |
| UNICEF SDMX | 仓储页未亲核到统一明文许可；存量卡记「UNICEF data terms / attribution; per-dataset conditional」；UNICEF 联合出版物多为 CC BY-NC-SA 3.0 IGO（非商用）【data.unicef.org 出版物许可页】 | 是（官方门公开 API） | **条件式**：教育流逐 dataflow 许可待施工前向官方条款页亲核，未核清前只内部用、不上会员面 | **否（恒假；且 NC 风险未排除）** | 是（署名，注条件） |

三锁口径：可采≠可供≠可卖；本设计三源可卖恒假，与三锁 0/19、sellable=0 一致，不因 CC BY 宽松而翻锁——翻锁须指挥官/掌舵人另令。

## 7. 待补清单（施工单输入）

1. UNICEF 教育 6 dataflow 逐流许可亲核（官方条款页），未清不上会员面。
2. 世行性别拆分指标全窗覆盖数同法补齐；逐指标缺失国全名单落卡（本稿给计数+样本名）。
3. UIS 逐国缺报名单（CR.1 缺 79 国等）探针生成落卡；MATH/READ 学习成果族核心码选定（G2/小学末/初中末 × 读/数 × 性别）与覆盖计数。
4. ISO3 三源对照表（217/241/206 三集差异具名：领地、聚合、XKX 等）。
5. 切片卡 2 张 + unesco 卡扩面字段施工，过 CMD010 四字段闸对版后入统一单 cron，链照 CMD013；全量入库回读后才翻真数。
6. SDG 4.4.2/4.7.4/4.6.2 缺口登记（P0 不补源，待另令）。

## 附：探针复跑指针

- 世行：`https://api.worldbank.org/v2/country/all/indicator/{SE.*}?format=json&date=2010:2026&per_page=20000`
- UIS：`https://api.uis.unesco.org/api/public/data/indicators?indicator={code}&start=2015&end=2026`；目录 `/definitions/indicators`、`/definitions/geounits`、`/versions/default`
- UNICEF：`https://sdmx.data.unicef.org/ws/public/sdmxapi/rest/dataflow/UNICEF/all/latest/?format=sdmx-json`；数据 `.../rest/data/UNICEF,EDUCATION_UIS_SDG,1.0/.{IND}._T._T._T?format=csv-sdmx`
