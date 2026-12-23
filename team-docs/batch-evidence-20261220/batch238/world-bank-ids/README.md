# 世界银行 IDS 全球债务数据源（阿拉丁采集源样机）

掌舵人 2026-12-20 15:20 闪念：从世界银行《国际债务统计》掌握全球各国债务，不只欠中国。

## 分类裁定（指挥官 2026-12-20）
- **主归阿拉丁采集源**：结构化官方硬数据，采集 → 货架/数据湖 → 目录卡 → 观势调用。
- 不是意义引擎：意义引擎只做文本检索/摘要，及双路对照核验的副路（IDS 硬数据 × 语义文本互证，八维判定）。
- 不是多源接入：那是用户自添加接口的插座面；此源将来可作母体基础数据面供用户线图查看（线图两类之母体基础），但采集归阿拉丁，用户钥匙不涉。
- 冲突检查：与现有阿拉丁源（财报/13F/产能等）无重叠，新增「主权外债/债权人矩阵」面；与语义引擎不冲突（硬数据 vs 文本）；与用户插座不冲突（平台采集 vs 用户自带）。

## 官方入口（一手实拉验证 2026-12-20）
- API：`https://api.worldbank.org/v2/sources/6/country/{ISO3}/series/{SERIES}/counterpart-area/{CODE}/time/{YRyyyy|all}?format=json`
  - source=6 即 International Debt Statistics（`/v2/sources` 实查，lastupdated 2026-11-05）；四维概念 Country/Series/Time/Counterpart-Area。
  - 注意：普通 `/country/{}/indicator/{}` 路径对 IDS 指标回「indicator not found」，必须走 sources/6 四维路径（实测）。
- 覆盖：债务国 134（`/sources/6/country` total=134，中低收入为主，发达国家债务人不在内）、指标 578、债权人/对方 304、年份 1970–2033（2026 后为未来偿债排期/空值，采集须过滤或标注）。
- 许可：CC BY 4.0（世行 Data360 IDS 元数据），引用 World Bank IDS；无钥匙、免费。
- 更新：年度（秋季发布、12 月/4 月刷新，官方方法页）；采集节律建议月度探活 lastupdated、变更才全量拉，避免无谓请求。
- DataBank/bulk：databank.worldbank.org/source/international-debt-statistics（网页口，未实拉 bulk 包，待补）。

## 指标体系（核心 8，代码 SERIES）
外债存量总 `DT.DOD.DECT.CD`、双边 PPG `DT.DOD.BLAT.CD`、多边 `DT.DOD.MLAT.CD`、私人债权人 `DT.DOD.PRVT.CD`、官方债权人 `DT.DOD.OFFT.CD`、偿债额 `DT.TDS.DECT.CD`、债务/GNI `DT.DOD.DECT.GN.ZS`、偿债/GNI `DT.TDS.DECT.GN.ZS`。债权人拆分靠 Counterpart-Area（中国=730、美国=302、IBRD=901、IDA=905、俄罗斯=087、World= WLD，实查）——全球谁欠谁矩阵由此生成，不限中国。

## 样本对账（截图 vs 官方实拉，2024 年、债权人=中国，十亿美元）
| 国 | 截图 | DECT 总额实拉 | BLAT 双边实拉 | 判定 |
|---|---|---|---|---|
| 巴基斯坦 | 22.38 | 22.385 | 22.385 | 对平 |
| 安哥拉 | 14.40 | 14.402 | 2.596 | 对平（差额为私人/商业银行 11.806） |
| 斯里兰卡 | 8.69 | 8.714 | 8.687 | 对平（截图取双边或旧版修订差 0.02） |
| 埃塞俄比亚 | 7.44 | 7.469 | 6.069 | 基本对平（修订差 0.03） |
| 埃及 | 5.91 | 5.910 | 3.586 | 对平 |

结论：截图口径 = 2024 年 `DT.DOD.DECT.CD` × counterpart 中国（含私人债权人），不是双边 PPG 单项。安哥拉是铁证：只看双边会漏掉 82%。

## 样机
- `world_bank_ids.py`：build_url/fetch/normalize（空值保 None 不填零）/creditor_matrix（谁欠谁+排名）/shelf_record（货架格式+目录卡指针）/d1_budget_estimate。
- `sample-live-2024-china.json`：2026-12-20 官方实拉 5 国 × 2 指标全行 + 矩阵 + 货架记录。
- 测试 5/5 过（本席实跑），含截图对账断言。

## D1 预算
全矩阵上界 134×304×8×56 ≈ 18.2M 行——绝不进 D1。货架/数据湖（GitHub）存全量，D1 只放目录卡 + 热聚合（最新年排名等），落 D1 前另算预算报批（生存线）。

## 待补
全量 134 国 × 主要债权人首拉与货架落地（阿拉丁线施工）、目录卡登记入《数据源总台账》5356d4c6、bulk 包实拉对比、发达国家债务人缺口（IDS 只覆盖中低收入，全球面需 IMF/BIS 补，另议）、未来排期年过滤规则定版、观势债务面接线、生产时点属掌舵人保留。未部署未接生产总线。
