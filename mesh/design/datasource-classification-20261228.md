# 数据源信息分类盘点（S5c · 2026-12-28）

判定：**分类体系目前不存在于卡面**——214 卡（213 张单卡文件 + catalogue-card.json 内嵌卡）无一带 category/type/class 分类字段；「17 类」是三源三角锁补正稿的类数（17/17 全核、三锁齐 0/17），不是卡面分类法。信息分类好之前，集中融合只能按源名硬拼。sellable=0、charging=false 不变，未点火未首抓。

## 一、亲跑真数（2026-12-28 本席实数）

- 单卡文件 213，唯一 source_id 125（登记口径 127 源/214 卡，差 2 待对账：crossref 卡 source_id 缺失、catalogue-card.json 为内嵌多卡文件）。
- 分类字段：category/categories/class 出现 0 次；domain 字段 11 次且全是域名（data.gov.xx）不是主题域——**未分类 = 213/213（100%）**。
- 现有弱分类信号：country 106 卡有值（107 缺）、region 60 卡有值（153 缺，且全是非洲分区自由文本，无代码表）；licence 212、sellable 211（全 0）。
- 构成：门户型（各国 open-data/CKAN/catalog 门户）约 148 卡、主题型（BIS/BLS/WHO/SEC 等专题源）约 65 卡；重复组 49 组、空 name 14 卡。
- 错分风险实证：门户卡与主题卡混排同一层——门户是「源的源」，其下数据集才有主题；把门户当一类数据卖/融，等于把书架当书。非洲国家门户复探卡占大头（同一源多卡），按卡计数会把非洲门户权重虚增数倍。

## 二、分类标准（类型定标准、发达国家标尺）

提议标尺（待指挥官/James 定版，不自定版）：以发达国家官方数据主题词表为骨架——欧盟 data.europa.eu 的 DCAT-AP 数据主题（13 主题：农业/经济财政/教育文化体育/能源/环境/政府公共部门/健康/国际议题/司法/人口社会/区域城市/科学技术/交通）+ 美国 data.gov 主题面，映射成我方 17 类，与三锁 17 类对齐复用，不另起第二套类数：

1. 经济财政（BIS/ECB/FRED/IMF/世行/OECD/DBnomics）2. 贸易（Comtrade/WTO）3. 人口社会（Census/UNICEF/OWID）4. 劳动就业（BLS/ILOSTAT）5. 健康医药（WHO/openFDA/ClinicalTrials/EuropePMC/PubMed）6. 教育科研（OpenAlex/Crossref/DataCite/ORCID/ROR/SemanticScholar/Unpaywall/arXiv）7. 能源（IEA/IRENA）8. 环境气候（EPA/OpenAQ）9. 农业食品（FAOSTAT/OpenFoodFacts）10. 地理空间（GeoNames/OSM/USGS）11. 企业法人（CompaniesHouse/GLEIF/OpenCorporates/SEC）12. 政府公共（各国门户本体）13. 人道灾害（HDX/ReliefWeb/FEMA）14. 文化图书（InternetArchive/OpenLibrary/NASA影像）15. 生物生态（GBIF/iNaturalist）16. 新闻事件（GDELT）17. 通用知识图谱/网页语料（Wikidata/CommonCrawl）。

每卡三轴必填：主题类（17 类闭集，可多标主+次）× 地理（ISO 国家/区域代码，全球源标 GLOBAL）× 层级（门户/数据集/指标序列）。门户卡主题标「政府公共+下辖主题待展开」，不冒充主题数据。

## 三、未分类/错分缺口清单

1. 分类字段缺失 213/213——补 category_primary/secondary、geo_code、level 三字段，闭集校验进 catalog_adapter，非法值具名拒。
2. country 107 缺、region 自由文本无代码——统一 ISO 3166，region 改代码表；发达国家源（美/英/德/法/日/韩/澳/新/加/荷/意/西/欧盟）先补齐作标尺样板。
3. 门户/主题同层错分——level 字段拆层，融合层只融数据集/指标层，门户只作发现入口。
4. 重复 49 组按卡计数虚增——分类统计一律按唯一 source_id（125/127 口径先对账差 2）。
5. crossref 卡 source_id 缺失、空 name 14 卡——补齐或标 pending，不进分类统计分母。
6. 许可分类与主题分类勿混：licence conditional_unverified 198 是许可面缺口，不是主题未分类。

## 四、补齐方案（施工序）

1. 定版：17 类闭集+三轴字段规格报指挥官落字（与三锁 17 类逐类对名，防两套 17）。
2. 机器初分：按 source_id/name 关键词规则给 65 主题卡初标 + 148 门户卡标政府公共层，产出待审表不直接写卡。
3. 人工/异席复核初分表（抽验错分率，>5% 回炉规则），复核后单提交写卡+adapter 闭集校验+复算回读（未分类数 213→0 才算关）。
4. 融合层接入：总线按主题类+地理+时间窗三键融合，军师/会员开关按类授权；分类未关前融合只作本地准备明标。
5. 保留域不变：首抓/付费/许可签批/James 放行照旧，分类补齐不升 sellable。

边界：只读盘点+方案，未改真卡、未下载、未调用 API、未点火、sellable=0。
