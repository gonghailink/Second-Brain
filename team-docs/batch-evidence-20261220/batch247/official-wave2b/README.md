# 官方数据第二波次批（batch247/official-wave2b）

分类：阿拉丁采集源（挂 batch244 注册表 ID）；意义引擎只作核验副路；观势按注册表路由选源。
与八维/各引擎防冲突：每行带 `registry_id + calibre + conflict_label + do_not_merge_with`，
`conflict_audit` 闸验注册表在册与标签齐全，`assert_same_calibre` 混口径聚合直接抛错（单测覆盖）。

## 实拉落架（2026-12-20，官方入口，43.77s，无钥匙）
- **Eurostat**（registry `eurostat-trade` 同机构扩数据集，ec.europa.eu/eurostat/api JSON-stat）：
  HICP 同比 + 失业率，8 地区（EA20/EU27/德法意西荷波）× 2023-01 起，**611 行**。
  锚点：EA20 HICP 2025-12 = 2.0%。冲突：OECD 采成员国深账/CLI、Eurostat 采欧盟高频、ECB 采货币金融，不双采同指标不混算。
- **UN 人口 WPP2024**（registry `un-population`）：dataportal 数据 API 401 要 token（只登记不注册），
  改走官方 bulk CSV 原件（17MB gz），Medium 变体 2000 年起全球各国/地区，**56,055 行**，2025+ 标预测。
  锚点：世界 2024 = 81.62 亿；中国 2024 = 14.19 亿、2050 预测 12.60 亿。
  冲突：WDI 人口引 WPP，只采 WPP 原件不双采；预测≠实测，`is_forecast` 闸。
- **NOAA 气候**（registry `noaa-climate`）：NCEI 全球温距平年序列 1850 起 + CPC ONI 厄尔尼诺指数 + GML Mauna Loa CO2 月均，**1,098 行**。
  锚点：2024 温距平 +1.26°C（1901-2000 基期）；ONI 2026 SON = +2.73（强厄尔尼诺信号，如实呈报不解读）。
  冲突：NOAA 观测 × ECMWF 再分析模型分标禁混算。
- **UN 安理会制裁名单**（registry `un-sc-sanctions`，scsanctions.un.org consolidated.xml，
  dateGenerated 2026-12-20）：**1,008 行**（个人 733/实体 275）。
  **EU FSD 名单待补**：官方 webgate 入口机器人墙（sorry.ec.europa.eu/连接重置），manifest 如实登记，
  零捏造行；与 OFAC（batch243）/EU 三方合并去重、来源分标，永不覆盖。

合计落架 58,772 行，货架 gz 约 647kB（manifest 含 sha256）。

## 查询样机（实跑）
`--eurostat EA20` / `--pop CHN` / `--temp 2024` / `--oni` / `--co2` / `--sanctions kim` 均通，输出带冲突标签。

## 判定
**部分过**（Eurostat/UN人口/NOAA/UN制裁四面实拉落架+注册表挂载+冲突审计闸+查询样机，测试 5/5）/
**待补**：EU FSD 名单（入口机器人墙，待合法门/浏览器路）、Eurostat Comext 贸易与扩地区、WPP 年龄结构与生育死亡集、
NOAA 扩面（海温/降水）、三方制裁合并去重面、目录卡入《数据源总台账》5356d4c6（脑嵌入 HTTP 400 阻断，备稿不冒充）、
货架入仓、观势真接线、节律挂载（Eurostat 月/WPP 两年/NOAA 月/名单事件）、生产时点属掌舵人保留。
未部署未接生产总线，D1 只目录卡+热聚合待预算。
