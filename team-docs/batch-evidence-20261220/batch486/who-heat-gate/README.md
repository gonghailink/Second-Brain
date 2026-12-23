# WHO HEAT 合法门核验（batch486/who-heat-gate）

承 batch469 待补「HEAT 公平全集合法门（小写码端点空）」销账。
分类：阿拉丁采集源，注册表 `who-gho` 扩面候选（新子源建议 `who-hidr`）。

## 定案（2026-12-20 一手实探）
- **GHO OData 不是门**：小写码 `u5mr/stunt5/anc4/sba` 目录在册，
  端点 HTTP 200 但 0 行（本席复探），与 batch469 一致。
- **真门 = Health Inequality Data Repository (HIDR)**，HEAT 内置库即其数据：
  官方页 https://www.who.int/data/inequality-monitor/data 明示
  「Download the data in Excel (.xlsx) … or access the data programmatically
  using an API」，年更；API 文档 …/data/hidr-api，基址
  `https://datasafe-h5afbhf4gwctabaa.z01.azurefd.net/api/Download/TOP/<dataset_id>/data`，
  数据集 ID 表官方 CSV（63 集，落架 `shelf/hidr_datasetid.csv` 6,018B，
  sha256 `2bed8c7f…`；数据页下载链接实数 65 条，与 ID 表 63 集差 2，
  如实登记待逐集对账）。**无钥匙、无登录、无墙**；HEAD 回 405 属正常，用 GET。
  Swagger 与 R/Stata 示例官方公开。规模（官方转述层）：2025 更新
  2,400+ 指标、22 不平等维度、1,300 万+ 数据点，HEAT v7 预载。
- **实拉验真**：最小集 `rep_igme_u5mr` GET 200，xlsx 6,304,287B
  （sha256 `0ac05cec…`，7.4s），Data 表 **42,754 行 × 24 列**，
  小写码 `u5mr` 真身在此；维度 Sex 24,904 / Economic status 17,850
  （Quintile 1–5），194 国、1950–2023，update 2025-09-29；
  中国 110 行仅 Sex 面（1969–2023）、无经济五分位，与 batch469
  「中国无五分位行」互证。列含 estimate/se/ci/population/flag/
  setting_average/ordered_dimension 等，公平汇总测度可算。

## 许可闸（关键冲突）
- WHO 材料 **CC BY-NC-SA 3.0 IGO**：非商业、署名、同许可；**商业使用须
  WHO 许可**（who.int/copyright）。→ 内部研究/免费面可用并署名；
  **炼金厂商付费面默认排除本源**，除非取得 WHO 商业许可或逐集核原源许可
  （闸已入代码 `commercial_gate`，单测守）。
- HIDR 多集为外部源（DHS/UNICEF/IHME/Eurostat/OECD/IGME 等），
  官方明示「some datasets … do not represent WHO official estimates」，
  逐集守原源条款与口径，禁冒充 WHO 官方估计，禁与 GHO 主码、
  batch469 五分位面静默合并（标签入代码）。

## 判定
**合法门过**（官方公开下载/API 无钥匙实拉验真 + ID 表落架 + NC 商业闸，
测试 4/4 本席实跑，凭证扫描 0）/ **待补**：63 集逐集大小/行数预算后
分批落架（单集已 6.3MB，全集先算货架预算）、ID 表与页链接差 2 对账、
注册表 v5 加 `who-hidr` 子源、目录卡入台账（脑嵌入阻断）、
厂商面许可裁定（保留域：商业许可申请与否）。未部署未接生产总线。
