# batch475 IBTrACS 印度洋+南半球（NI/SI/SP/SA）

承 batch446（NA/EP）/batch462（WP）待补「IO/SH 两洋」销账。官方无
IO/SH 文件（HEAD 404 实探）：IO = NI+SI，SH = SI+SP+SA。NOAA NCEI
IBTrACS v04r01 四包无钥匙流式真拉，2026-12-20 本席实跑 74.55s，
另 ALL 全量包对账+补采 161.1s，测试 **6/6 过**，凭证扫描 0 命中。

## 落架（registry `noaa-ibtracs`，每行带 calibre/conflict_label）
- NI 北印度洋：源 27,959,848B，**63,026 轨迹行 / 1,863 风暴**，
  1842–2026；货架 `shelf/ibtracs-ni-storms.jsonl.gz` 62,861B。
- SI 南印度洋：源 78,043,885B，**171,240 行 / 2,891 风暴**，
  1848–2027 季；货架 117,271B。
- SP 南太平洋：源 35,787,404B，**65,916 行 / 1,085 风暴**，
  1897–**2009**（见下断口）；货架 48,252B。
- SA 南大西洋：源 56,442B，**119 行 / 3 风暴**（2004 Catarina
  UNNAMED 75kt/981mb、2010/2011 各一，WMO 机构 atcf）；货架 760B。
- SP 补采：`shelf/ibtracs-sp-all-supplement-storms.jsonl.gz` 8,595B，
  **133 风暴**（2010–2025，见下）。
- 十一机构面逐 SID 聚合峰值风/最低压：USA(JTWC 1 分钟)/WMO(责任
  机构)/NEWDELHI(IMD 3 分钟)/REUNION/BOM/NADI/WELLINGTON(10 分钟)/
  TOKYO/CMA/HKO/KMA；覆盖如 NI USA 347/WMO 442/NEWDELHI 405，
  SI USA 887/WMO 895/REUNION 503/BOM 451，SP USA 430/WMO 439/
  WELLINGTON 369/BOM 191/NADI 94。缺失转 None 不填零（测试闸守）。

## 重大口径发现：洋面文件不是 ALL 的划分
- **SP 洋面文件止于 2009**：Winston 2016/Pam 2015/Yasa 2021 季
  在 SP 包内不存在。ALL 全量包（333,364,636B）流式对账实证：
  ALL 13,435 风暴/719,157 行，六货架（446+462+本批四洋）并集
  13,491，**ALL 独有 133 个全为 SP 2010–2025**——已同法聚合补采
  落架（USA 覆盖 129/WMO 120/NADI 87/WELLINGTON 58/BOM 51）。
- **反方向货架独有 189 个**（446:78、462:70、NI:22、SI:33，
  全 2025–2027 季，含 PROVISIONAL/US-PROVISIONAL 轨迹）：洋面
  文件比 ALL 更新，含 ALL 尚未收录的近期临时风暴。
- 全球并集 = ALL ∪ 六货架 = **13,624 风暴**；只用 ALL 或只用洋面
  文件都会漏数，禁任一冒充全球全量。
- 源站活数据漂移实证：两次 ALL 拉取间隔数分钟，行数
  719,059→719,157、风暴 13,434→13,435（Content-Length/
  Last-Modified 不变）；本批数字以第二次拉取为准，引用带日期。
- 四洋内部重叠：SI∩SP 142 SID（EA 东澳风暴跨洋），其余两两 0；
  IO 并集 4,754、SH 并集 3,837、四洋并集 5,700（+补采 133 =
  5,833）；与 446 共享 4、与 462 共享 87（WP 风暴入 NI）。

## 机构面差（只陈数不下判定，判定归八维）
- USA−WMO 峰值风差（1970+）：NI n=249 中位 +5kt/均值 +7.39，
  SI n=735 中位 +5/+6.63，SP n=333 中位 0/+4.04，补采 n=117
  中位 +5/+7.18——JTWC 1 分钟 vs IMD 3 分钟/MF·BOM·Nadi 10 分钟
  平均时距差系统性存在，**各面禁平均禁混算**（标签入每行）。
- 锚点：AMPHAN 2020 USA 145/WMO·NEWDELHI 130kt；FANI 2019
  150/115；NARGIS 2008 115/90；FREDDY 2023 305 点 USA 140/
  REUNION 125/BOM 95；FANTALA 2016 155/135；MONICA 2006
  155kt/879mb（SI 峰值）；ZOE 2003 季 USA 155/NADI 130；
  WINSTON 2016（补采）USA 155/WMO·NADI 150kt/884mb；
  PAM 2015（补采）150/135；HAROLD 2020（补采）145/125。
- USA 面 ≥130kt：NI 19、SI 57、SP 17、补采 9；WMO 面 ≥130kt
  仅 NI 4/SI 4/SP 2/补采 2——同一风暴两面分档差，跨面排名禁混。

## 查询
`python3 ibtracs_io_sh_query.py storm WINSTON` / `top SP 3` /
`summary` 实跑通（补采自动并入 SP 查询）。采集器 `--from-shelf`
离线重算；`--all-supplement` 重跑 ALL 对账补采。

## 判定
**过**（四洋全量实拉落架+十一机构面+ALL 对账发现 SP 断口并补采
133+全球并集 13,624 对平+锚点+测试 6/6）/ 待补：轨迹点级落架
（先算货架预算）、目录卡入《数据源总台账》（脑嵌入阻断备稿）、
货架入仓、观势接线、年节律挂载（源站活漂移，节律须带 vintage）、
生产时点属掌舵人保留。未部署未接生产总线。
