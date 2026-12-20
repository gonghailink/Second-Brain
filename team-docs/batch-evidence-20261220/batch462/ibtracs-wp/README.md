# batch462 IBTrACS 西太（WP）

承 batch446 待补「其余洋面 WP/IO/SH」之 WP 销账。NOAA NCEI IBTrACS
v04r01 WP 官方 CSV 无钥匙流式真拉，2026-12-20 本席实跑 135.04s，
测试 **6/6 过**，凭证扫描 0 命中。

## 落架（registry `noaa-ibtracs`，每行带 calibre/conflict_label）
- 源：`ibtracs.WP.list.v04r01.csv` **114,745,451B**（Last-Modified
  2026-12-13，源 sha256 `39ab172f…` 入 manifest），
  **249,335 轨迹行 / 4,258 风暴**，1884–2026。
- `shelf/ibtracs-wp-storms.jsonl.gz` 173,181B（sha256 `954c70ed…`）：
  逐 SID 聚合六机构面峰值风/最低压——USA（JTWC）/WMO/TOKYO/CMA/HKO/KMA，
  覆盖行数 USA 2,336、WMO 1,270、TOKYO 1,247、CMA 2,523、HKO 1,909、
  KMA 278；WMO 责任机构 tokyo 1,964、hurdat_epa 34、cphc 12、
  newdelhi 14。缺失转 None 不填零（测试闸守无 0/-999）。
- 分时代：1945 前 1,330、1945–1969 994、1970–1999 1,108、2000+ 826；
  USA 峰值 ≥130kt 共 348（1970+ 237）。

## 机构面差（只陈数不下判定，判定归八维）
- **USA−WMO 峰值风差（1970+，n=1,246）：中位 +10kt、均值 +14.88kt**，
  USA 更高 946、全等 191、WMO 更高 109——JTWC 1 分钟持续风 vs
  JMA 10 分钟持续风的平均时距差是系统性的，**两面禁平均禁混算**。
- TOKYO 面与 WMO 面峰值风全等 1,230/1,247（98.6%）：WMO 面即 JMA 面，
  两列不是独立互证。
- CMA 面风速非 5kt 整倍（如海燕 151kt、2001 海燕 77kt），系 m/s 换算
  痕迹，与 JTWC/JMA 的 5kt 分档分标。
- 锚点：TIP 1979 USA 165kt / WMO 140kt / 870mb；HAIYAN 2013
  USA 170 / WMO 125 / 同 895mb（CMA 151、HKO 155）；MERANTI 2016
  170/120；GONI 2020 170/884mb；YAGI 2024 145/105。
- USA 面历史峰值前列为 1950–60s 侦察机年代（NANCY 1961 185kt、
  RUTH/VIOLET 180kt，WMO 风缺失）——年代口径不同，跨年代排名须分标。

## 与 batch446 对账
- WP 与 NA/EP 两洋共享 **399 SID / 385 ATCF_ID**，多为 CP 中太风暴
  跨日界线进入 WP（EP 文件含 CP 段）；全球已落架并集
  4,023 + 4,258 − 399 = **7,882 风暴**，后续 IO/SH 接入须同法 SID 去重，
  禁各洋件数直接相加。

## 查询
`python3 ibtracs_wp_query.py storm HAIYAN` / `top 10` / `summary` 实跑通。
采集器 `--from-shelf` 可离线重算汇总（源哈希保留在 manifest）。

## 判定
**过**（WP 全量实拉落架+六机构面+机构差实测+399 重叠对账+锚点+
测试 6/6）/ 待补：IO/SH 两洋（同法）、轨迹点级落架（先算货架预算）、
目录卡入《数据源总台账》（脑嵌入阻断备稿）、货架入仓、观势接线、
年节律挂载、生产时点属掌舵人保留。未部署未接生产总线。
