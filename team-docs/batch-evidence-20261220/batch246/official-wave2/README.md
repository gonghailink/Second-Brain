# 官方数据第二波首批（batch246/official-wave2）

分类：阿拉丁采集源（挂 batch244 注册表 ID）；意义引擎只作核验副路；观势按注册表路由选源。
与八维/各引擎防冲突：每行带 `registry_id + calibre + conflict_label + do_not_merge_with`，
`conflict_audit` 闸验注册表在册与标签齐全，`assert_same_calibre` 混口径聚合直接抛错（单测覆盖）。

## 实拉落架（2026-12-20，官方入口，29.69s，0 失败，无钥匙）
- **OECD CLI 先行指标**（registry `oecd`，sdmx.oecd.org DF_CLI **4.1**）：8 地区（美德日英法韩中+OECD）× LI/BCICP/CCICP（AA/IX 正口径）× 2023-01 起，**1,075 行**。
  坑：4.0 版数据冻结于 2024-01，须用 4.1（美国 LI 最新 2026-11 = 100.9379）。
  冲突：OECD×Eurostat 分工——OECD 采成员国深账/CLI，Eurostat 采欧盟高频，不双采同指标、不混算。
- **WHO GHO**（registry `who-gho`，ghoapi.azureedge.net）：预期寿命 + 婴儿死亡率，2015 起全球国家，**3,665 行**。
  锚点：中国预期寿命 2023 = 77.9 年、婴儿死亡率 2024 = 4.08‰。
  冲突：WHO 估计值×各国卫生统计分源禁混算；语义 cn-health 是医保政策原文，与指标分工。
- **USGS 地震**（registry `usgs`，FDSN）：2026-09-20..12-20 M≥4.5，**2,064 行**；M≥6.5 共 17，最大 7.7（巴拿马）。
  冲突：USGS 事件×各国地震台网分标，去重只认 event_id。
- **UNHCR**（registry `unhcr`，api.unhcr.org）：全球 2015-2025 + 按庇护国 2022-2025，**726 行**。
  锚点对平地图探针：2023 全球难民 31,637,408；德国 2024 难民 2,749,266。
  冲突：UNHCR 登记数×各国移民统计分源禁混算。

合计落架 7,530 行，货架 gz 197kB 级（manifest 含 sha256）。

## 查询样机（实跑）
`--oecd USA` / `--who CHN` / `--quake 6.5` / `--unhcr DEU` / `--unhcr-global 2023` 均通，输出带冲突标签。

## 判定
**过**（四源实拉落架+注册表挂载+冲突审计闸+查询样机，测试 5/5）/
**待补**：OECD 扩成员国与政府债务集、WHO 扩指标、USGS 历史回填与矿产年鉴、UNHCR 按原籍国矩阵、
目录卡入《数据源总台账》5356d4c6（脑嵌入 HTTP 400 阻断，备稿不冒充）、货架入仓、观势真接线、
节律挂载（OECD 月/WHO 年/USGS 实时/UNHCR 年）、生产时点属掌舵人保留。未部署未接生产总线，D1 只目录卡+热聚合待预算。
