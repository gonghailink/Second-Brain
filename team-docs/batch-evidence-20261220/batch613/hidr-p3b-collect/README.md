# WHO HIDR P3b 落架（batch613/hidr-p3b-collect）

承 batch579 P3 审计「P3b 次落 5 集」销账（P1 batch501、P2 batch517、
P3a batch586、注册 batch539/559 已闭）。分类：阿拉丁采集源，
注册表子源 `who-hidr`。

## 落架实数（2026-12-20 官方 DatasafeAPI 无钥匙真拉）
- 5 集 xlsx 合计 **320,690,824B**，5/5 下载字节与闸值逐字对平；
  落架 **3,043,366 行**，shelf jsonl.gz 合计 **88,608,962B**
  （审计估 2.83M 行，实落多 7.6%）。
  - rep_gpw14 82,025,554B / 647,209 行 / gz 27,902,685B（92 指标/195 settings，GPW14 新周期承接 P2 gpw13 分标）
  - rep_gdl2 65,250,265B / 608,520 行 / gz 12,198,268B（47 指标/165 settings，GDL 发展指标次国家面）
  - rep_gdl1 62,517,282B / 588,291 行 / gz 10,564,454B（18 指标/165 settings，GDL 指数面）
  - rep_gho_ncd 60,837,462B / 625,089 行 / gz 24,099,262B（121 指标/197 settings，disagg_only 见下）
  - rep_dhs_unicef_rmnch 50,060,261B / 574,257 行 / gz 13,844,293B（90 指标/137 settings，与 P2 gho_rmnch 同题异源分标）
- 中国锚点（只陈数）：gdl1 edindex 安徽 1990 0.348、北京 0.518；
  gdl2 esch 安徽 1990 7.931 年、北京 11.829 年（次国家面货架首落）。

## 两处核查结论（如实登记）
1. **gho_ncd disagg_only 上游本无总口径行**：全量维度计数
   Sex 544,009 / Age(5-19) 77,220 / Place of residence 3,860，
   subgroup 全 Female/Male/年龄组/Urban/Rural，Total 行 0，
   排除计数 0 是真值非闸漏——625,089 行全为分列增量，
   与 GHO 货架总口径不重复。
2. **gdl1/gdl2 内重叠为零**：指标集 18 vs 47 交集 0
   （指数面 vs 指标面互补），审计「落架逐指标核」销账，
   两集全量保留不去重。

## 施工实证
承 batch586：curl 单线逐集拉 /tmp 字节对平后流式解析
（内存紧逐集串行，每集 116–165s），xlsx 原件不保留只留哈希，
逐行带审计 verdict/overlap 标签，可续跑。

## 纪律
许可 CC BY-NC-SA 3.0 IGO：内部/免费面署名可用，
**炼金厂商付费面默认排除**（commercial_gate 单测守），
商业许可保留域。外部源集（GDL/DHS/UNICEF）非 WHO 官方估计，
禁与 GHO 主码、batch469 五分位面静默合并；同题异源
（dhs_unicef vs gho_rmnch、gpw14 vs gpw13）分标不作独立互证。
货架只落本地+冷备，仓内入 manifest；年更慢道不进每日 4 轮。

## 判定
**P3b 落架过（5/5 字节对平，disagg 与内重叠双核清）**，
测试 **22/22** 本席实跑，凭证扫描 0。待补：P3c ctis3 +
rep_gho 先逐指标查重、注册表 P3a+P3b 行数登记（有效行口径：
P3a 1,895,285 + P3b 3,043,366）、目录卡入台账（脑嵌入阻断）、
63 vs 65 差 2 对账。未部署未接生产总线。
