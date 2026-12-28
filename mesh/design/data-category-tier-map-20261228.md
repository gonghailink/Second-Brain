# 信息类型对接会员等级 · 对接表（19 类重排，2026-12-28 S3）

判定：照注册表 19 类定版重排。原表 17 类（S5d 盘点），CMD20261228005 扩行 seq18 企业法人登记 + seq19 环境气候，17→19。单一真相 `src/lib/data-category-registry-core.ts`（`DATA_CATEGORY_REGISTRY` 19 行 + `planDataCategoryTierMatrix` 四档矩阵）；本表与代码逐行对版，不另立口径。sellable=0、charging=false、price=null、purchasable=false、三源三角锁 0/19，未收费、未点火、未部署。

## 现状真数（亲查）

- 注册表 19 类：seq1–17 原表、seq18 `corporate_registry`、seq19 `environment_climate`；未知类 fail-closed（`unknown_data_category`）。
- 四档矩阵（代码实数）：免费 19 类全 `headline` 头条浅看；入门自选类 `deep` 深看（配额配置驱动，默认 1 类，超配额具名拒 `entry_category_quota_exceeded`）；中级按类单买 `deep`；高级按类单买 `deep_api`，且保留入门自选类 `deep`（超集递进）。
- 供数闸：19 类 `supply_ready=false` 全行，`supply_ready_count=0`；深看行具名阻断 `locks_unverified`（三锁 0/19），第 14 类军事开支 SIPRI `license_blocked` 许可停、深看降回头条。开关开≠供数，锁/许可没过不供（承 S5 D5）。
- 目录卡 214 卡/127 源、商用双过 0 不变；锁没齐之前任何一类不能真正供数，对接表先行、账面标待补。
- 承 S5 融合设计（`data-source-fusion-20261228.md`）：源级映射继承本表类别口径再逐源细化。注：融合链记录里「分类 17 类」是卡面主题分类法（DCAT-AP 映射），与本表 19 类售卖类型是两套口径，防混，不在本件改动范围。

## 对接表（19 类 × 四档，照注册表逐行）

口径：免费=头条浅看（标题级信号，不看深表）；入门=自选配额内深看（默认 1 类）；中级=按类单买深看+自带源+万物互联；高级=按类单买深看+API。深浅分界：表面展示层给免费，深层原始表与切面只给付费档（承「只收深数据、表面不入湖」）。

| 类 | id | 信息类型（权威源） | 覆盖/锁状态 | 免费 | 入门 | 中级 | 高级 |
|---|---|---|---|---|---|---|---|
| 1 | `ai_compute` | 全球 AI 算力分布（Epoch AI） | 真缺口·未锁 | 头条浅看 | 可选深看 | 按类单买深看 | 单买深看+API |
| 2 | `sovereign_credit` | 主权信用评级（标普/穆迪/惠誉） | 真缺口·未锁 | 头条浅看 | 可选深看 | 按类单买深看 | 单买深看+API |
| 3 | `wealth_migration` | 全球财富迁移（Henley 年报） | 真缺口·未锁 | 头条浅看 | 可选深看 | 按类单买深看 | 单买深看+API |
| 4 | `livability` | 宜居排名（EIU/Mercer） | 真缺口·未锁 | 头条浅看 | 可选深看 | 按类单买深看 | 单买深看+API |
| 5 | `happiness` | 幸福指数（WHR） | 真缺口·未锁 | 头条浅看 | 可选深看 | 按类单买深看 | 单买深看+API |
| 6 | `freedom` | 国家自由度（Freedom House，带美方视角标签 `us_perspective`） | 真缺口·未锁 | 头条浅看（带标签） | 可选深看（带标签） | 按类单买深看（带标签） | 单买深看+API（带标签） |
| 7 | `gdp_per_capita` | 人均 GDP（IMF WEO） | 部分覆盖·未锁 | 头条浅看 | 可选深看 | 按类单买深看 | 单买深看+API |
| 8 | `health` | 医疗健康（WHO/世行/IHME GBD） | 部分覆盖·未锁 | 头条浅看 | 可选深看 | 按类单买深看 | 单买深看+API |
| 9 | `education` | 教育（UNESCO UIS/EdStats/PISA） | 真缺口·未锁 | 头条浅看 | 可选深看 | 按类单买深看 | 单买深看+API |
| 10 | `population` | 人口（联合国 WPP） | 部分覆盖·未锁 | 头条浅看 | 可选深看 | 按类单买深看 | 单买深看+API |
| 11 | `energy` | 能源（IEA/EIA/EI 年鉴） | 部分覆盖（极薄）·未锁 | 头条浅看 | 可选深看 | 按类单买深看 | 单买深看+API |
| 12 | `food` | 粮食（FAO FAOSTAT） | 部分覆盖·未锁 | 头条浅看 | 可选深看 | 按类单买深看 | 单买深看+API |
| 13 | `trade` | 贸易（WTO/UN Comtrade） | 真缺口·未锁 | 头条浅看 | 可选深看 | 按类单买深看 | 单买深看+API |
| 14 | `military_spending` | 军事开支（SIPRI，商用停门外） | 真缺口·未锁·许可停 | 头条浅看 | 许可未过不可供 | 许可未过不可供 | 许可未过不可供 |
| 15 | `innovation_patents` | 创新专利（WIPO GII） | 真缺口·未锁 | 头条浅看 | 可选深看 | 按类单买深看 | 单买深看+API |
| 16 | `cross_border_finance_debt` | 跨境金融与债务（BIS/世行债务） | 部分覆盖·未锁 | 头条浅看 | 可选深看 | 按类单买深看 | 单买深看+API |
| 17 | `governance` | 治理（世行 WGI，与 6 类对照） | 真缺口·未锁 | 头条浅看 | 可选深看 | 按类单买深看 | 单买深看+API |
| 18 | `corporate_registry` | 企业法人登记（Companies House/GLEIF/OpenCorporates/SEC） | 部分覆盖·未锁 | 头条浅看 | 可选深看 | 按类单买深看 | 单买深看+API |
| 19 | `environment_climate` | 环境气候（EPA/OpenAQ） | 部分覆盖（极薄）·未锁 | 头条浅看 | 可选深看 | 按类单买深看 | 单买深看+API |

注：上表是开关/权益口径，实际供数还须过融合判定器四结论（可采/可供/可售/可研判）：三锁 0/19、许可停门，该类对所有档位不可供（`supply_ready=false` 全行）。军师 API 不卖、通话/矩阵 OFF_RESERVED 不变；数据源代理转售只给高级档有用户体量者（平台分成≥60%），不在本表展开。入门配额、中高级单买类数均配置驱动不写死。

## 缺口清单（可划行小件）

| # | 缺口 | 状态 |
|---|---|---|
| T1 | 类别注册表 19 类单一真相核 | 已落地 `data-category-registry-core.ts`，未知类 fail-closed |
| T2 | 四档×19 类开关矩阵核 | 已落地 `planDataCategoryTierMatrix`，超集递进、配额配置驱动 |
| T3 | 数据包带类别维度（grant/reclaim 记 category） | 待补 |
| T4 | data-source-tier 三档与四档口径对齐 | 待补（`data-tier-alignment-core.ts` 已有对齐面，结论一致性待验收） |
| T5 | 开关面吃融合判定器结论（未锁/许可停不可供） | 矩阵面已具名阻断，生产判定器接线待补 |
| T6 | 驾驶舱数据中心按 19 类渲染档位门（锁/许可/档位同屏） | 待补，截图验收 |
| T7 | CLI organs data 类别面（档位门一致） | 待补，真票回读 |

## 保留域（不自裁）

- 每类价格、首收、sellable 翻转：掌舵人保留，sellable=0 不变。
- 类别再增删扩类：指挥官裁；本件只照已定版 19 类重排。
- 许可13 签批、SIPRI 商用、首装首抓：未放行前对应类不可供。
- 三锁推进 0/19→齐：采集三源补正线，未点火不首抓。

边界：只重排对接表，未改代码、未收费、未点火、未部署；sellable=0、charging=false、price=null、purchasable=false、三锁 0/19 不变。
