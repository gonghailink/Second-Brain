# 官方数据第三波（batch261）

分类：阿拉丁采集源（batch244 注册表挂载，7 源 ID 均实存）；意义引擎只作核验副路；八维仲裁层在引擎之上，行数据不冒充八维判定。冲突审计闸：每行 registry_id + calibre + conflict_label + do_not_merge_with，混口径聚合抛错（单测覆盖）。

## 合法门探查实证（2026-12-20 官方入口实探）

| 源 | registry_id | 探查结果 | 访问类 | 处置 |
|---|---|---|---|---|
| WTO 关税/规则 | wto | api.wto.org 401 无钥匙 | 免费钥匙 | 只登记不注册；钥匙走凭证纪律入 vault 后只采关税/规则面，流量归 Comtrade 不双采 |
| 美国 EIA 能源 | eia | api.eia.gov/v2 403；bulk/wpsr 亦 403 | 免费钥匙 | 只登记；与 IEA/OPEC 对照分标，Brent 与行情源分标 |
| IEA | iea | 页面 200 | 付费参考 | 付费面备查不采，免费报告走意义引擎核验；付费许可属保留域 |
| IATA | iata | 页面 200 | 付费参考 | 付费备查，免费新闻稿语义核；与 CAAC/ADS-B 分标 |
| ECMWF | ecmwf | CDS catalogue API 200 无钥匙 | 目录开放/数据免费钥匙 | **目录落架 148 collections**（ERA5 系）；模型/再分析硬等级 B 非观测，与 NOAA 观测分标禁混算；ERA5 数据拉取需免费 CDS 钥匙登记 |
| WIPO | wipo | IP Statistics 页 200，无公开 bulk API（api.wipo.int 404） | 开放页无批量门 | 待找 bulk 门/免费账号；与各国专利局、WDI 专利指标分标 |
| ITU | itu | datahub.itu.int 403 | 开放但被挡 | 直门待重试；或走 WDI 镜像并标镜像，与 WDI ICT 同源不双采 |

## 落架实物

- `shelf/wave3-probe-registry.jsonl.gz` 7 行（探查注册表，含 http/访问类/下一步）
- `shelf/ecmwf-cds-catalogue.jsonl.gz` 148 行（CDS collections 目录，含 ERA5 Land/单层/气压层时序等）
- `shelf/manifest.json`（sha256 入册）；付费/钥匙源零捏造数据行

查询：`wave3_query.py [--source wto] [--catalogue]` 实跑通，输出带冲突标签。测试 5/5 过（本席实跑）。

判定：**部分过/待补**——合法门探查与 ECMWF 目录落架过；WTO/EIA/CDS 免费钥匙登记（凭证纪律，值入 vault 不入文件）、IEA/IATA 付费许可（保留域）、WIPO bulk 门、ITU 直门重试、目录卡入台账 5356d4c6（脑嵌入 HTTP400 阻断备稿不冒充）、货架入仓、观势真接线、节律挂载、生产时点属掌舵人保留。未部署未接生产总线。
