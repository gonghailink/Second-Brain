# UNESCO 源状态更新备稿（batch479/unesco-registry-update）

判定**备稿过 / 正本合并待指挥官裁 v5**（未覆盖 v4 正本、未改消费者），
测试 **6/6 过**、注册表回归 batch265 **8/8** 不破（本席实跑），凭证扫描 0。

## 缘起（实查）
注册表 v4 正本（batch466，82 源/25 边/炼金 7，sha256 `a90bc7a3…452d`（含并行线 collection_schedule，备稿已重基））
`unesco-uis` 条目只登记 batch444 核心 67,591 行 + batch452 性别
155,123 行 = 222,714 行；其后交付的 batch463 SDG4 全集与
batch473 教师性别未入册（v4 的 merge_gaps_batch464 尚记
「batch463 在制未交付不入册」，该条 UNESCO 部分已被本件取代）。

## 实物
- `build_patch.py` 5,035B：读四件 manifest、复算货架字节/sha256/指标行数和，
  乐观锁校验 before 与现行 v4 条目逐字相等，生成 patch + 候选册
- `unesco-registry-patch.json` 8,065B（sha256 `4a4007d3…`）：
  before/after 全条目、证据四件、合并指令
- `source-registry-v4-unesco-candidate.json` 193,588B（`9c3c40d7…`）：
  v4 仅替换 unesco-uis 一条，余 81 源/25 边/炼金 7 逐字不变，
  `registry2_audit.audit()` 实跑过（82/25/7）
- `test_unesco_registry_update.py` 2,382B，6/6

## 更新后实数（四件 manifest 一手复算，货架哈希全对平）
- batch444 核心 12 指标 67,591 行（446 geo）
- batch452 性别 26 指标 155,123 行（439 geo）
- batch463 SDG4 55 指标 104,343 行（439 geo；manifest 指标键实数 55）
- batch473 教师性别 21 指标 103,258 行（436 geo）
- 合计 **114 指标码（跨件零重复）/ 430,315 行**，本次新增登记
  **207,601 行**；2000–2026，年度，SLA 400 日不变

after 条目扩：dataset 增「+SDG4全集+教师性别」、shelf 四件分列+合计、
rows_total/indicators_collected/shelf_detail/gaps 结构化字段；
conflict_check 扩写——UIS 源头、WDI/联合国 SDG 数据库转载不作独立互证、
GPIA 禁重算、熟练度各国测评禁当同一考试合并、FTP/TRTP 分母不同禁混算、
缺失不填零。

## 缺口如实（入册 gaps，不冒充齐全）
WHC 遗产名单 XML 403 待合法门；生师比/研究人员性别面与教师人数性别面
无活码 0 行；SDG4 性别/城乡/财富分拆未采，DL/GCS 稀疏；
中国 OFST 无行、TRTP 受训性别面全缺；目录卡入台账 5356d4c6
待 embedding 恢复（条目仍标「备稿待入(嵌入阻断)」）；
货架入仓/观势真接线/年节律未挂载。

## 合并法（待裁）
v5 合并时以 patch.after 替换 unesco-uis 条目即可，计数不变；
合并前验 base_sha256 与 before 乐观锁，漂移拒收。
未部署未接生产总线。
