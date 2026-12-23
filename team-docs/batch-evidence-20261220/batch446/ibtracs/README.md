# batch446 IBTrACS 对照面

承 batch442 HURDAT 待补「IBTrACS 对照面」销账。NOAA NCEI IBTrACS v04r01
NA/EP 两洋官方 CSV 无钥匙流式真拉，2026-12-20 本席实跑 137.44s，
测试 **6/6 过**，凭证扫描 0 命中。

## 落架（registry `noaa-ibtracs`，每行带 calibre/conflict_label）
- 源：`ibtracs.NA.list.v04r01.csv` 57,593,315B / 128,186 轨迹行 / 2,312 风暴；
  `ibtracs.EP.list.v04r01.csv` 47,183,678B / 101,296 行 / 1,735 风暴
  （Last-Modified 2026-12-13，源 sha256 入 manifest）。
- 两洋文件重叠跨洋风暴 24 个同 SID 去重后 **4,023 风暴**
  `shelf/ibtracs-storms.jsonl.gz` 135,744B：USA/WMO 双面峰值风速与最低气压、
  WMO 机构、TRACK_TYPE、起止时；缺失转 None 不填零（测试闸守无 0/-999）。
- 对照面 `shelf/hurdat2-compare.jsonl.gz` 91,533B **3,234 行**：
  以 USA_ATCF_ID = HURDAT storm_id 连接 batch442 货架；同 ATCF_ID 的
  IBTrACS 分段（如 1979 IGNACIO 无名片段+命名主段）先合并再比峰值。

## 对账实数（只陈数不下判定，判定归八维）
- HURDAT 3,250 风暴匹配 **3,234（99.5%）**，未匹配 16：1870/1871/1885 早期
  4 个、跨洋别名 6 个（HERMINE/OTTO/BONNIE/JULIA 等 IBTrACS 只记起源洋
  ATCF_ID、HURDAT 两洋各记一段）、PEKE/WENE 记 WP 号、其余 1970s EP 4 个。
- 峰值风速逐数全等 **3,225/3,234（99.72%）**；最低气压全等 **2,027/2,031**。
  分时代风速全等：1980 前 1,597/1,602、1980–1999 662/664、2000+ 966/968。
- 仅 9 个风速差，全部 IBTrACS 更高：最大 1870 UNNAMED +50kt（60→110，
  IBTrACS 轨迹 123 点 vs HURDAT 16 点，早期合并面更长）、GEORGETTE 1986
  与 ELEVEN 2010 各 +30kt（跨洋全程 vs HURDAT 单洋段）、余 +5/+10kt。
- 锚点三对全等：KATRINA 150kt/902mb、PATRICIA 185kt/872mb、
  MELISSA 165kt/892mb；IBTrACS 点数约 HURDAT 两倍（3 小时+多机构行）。

## 冲突纪律（关键）
IBTrACS 是多机构合并档案，其 USA_* 列主要源自 NHC 最佳轨迹——与 HURDAT
99.7% 全等是**一致性核对、不是独立互证**，禁止拿两面当双路证据；
WMO_* 列为责任机构面可不同。两面与业务期 ATCF 分标禁混算，
conflict_label 与 do_not_merge_with 每行携带，测试闸守。

## 查询
`python3 ibtracs_query.py storm AL122005` / `diffs 9` / `summary` 实跑通。
采集器 `--from-shelf` 可离线重算对照面（源哈希保留在 manifest）。

## 判定
**过**（两洋全量实拉落架+SID 去重+分段合并+3,234 对照+锚点+测试 6/6）/
待补：全球其余洋面（WP/IO/SH，ALL 包 333MB 先算货架预算）、轨迹点级
对照、目录卡入《数据源总台账》（脑嵌入阻断备稿）、货架入仓、观势接线、
年节律挂载、生产时点属掌舵人保留。未部署未接生产总线。
