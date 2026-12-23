# WHO HIDR P1 落架（batch501/who-hidr-p1）

承 batch490 预算分批 P1（≤10MB）销账。分类：阿拉丁采集源，
注册表子源建议 `who-hidr`。

## 实采（2026-12-20，官方 DatasafeAPI 无钥匙，4 并行）
- P1 **20 集**全拉：xlsx 合计 **99,927,701B**，落架
  **938,465 行**，shelf jsonl.gz 合计 **28,981,879B**（20 件+manifest）。
  预算估 0.79M 行/~41.6MB gz，实数行更多、gz 更小（B/行低于估带）。
- **19/20 集下载字节与 batch490 元数据逐字对平**；锚集
  rep_igme_u5mr 6,304,287B/42,754 行与 batch486 对平。
- **1 集上游空文件如实记 gap**：rep_ghe_deaths_sex 下载回 0 字节
  （元数据 data.xlsx contentLength=0，仅 metadata.pdf 189,065B），
  落架 0 行、缺失不填零，manifest 带 gap 注记。
- 大集行数：rep_gho_hc 99,976、rep_nut 91,571、rep_dhs_ahn 77,355、
  rep_dhs_unicef_cpr 74,744、rep_igme_u5mr_admin2 71,302、
  rep_gho_alcohol 68,901、rep_tb 56,894、rep_dhs_hca 56,772、
  rep_dhs_unicef_malaria 53,566；最小 rep_dtp_sub 695 行。
- 锚点：中国 u5mr 110 行仅 Sex 面（2023 女 5.857/男 6.503 ‰），
  无经济五分位，与 batch469/486 互证。只陈数不下判定。
- 每行带 registry/calibre/conflict/do_not_merge/licence/vendor_tier
  标签；xlsx 原件不保留，manifest 双哈希（xlsx+shelf）可回溯。

## 纪律
- 许可 CC BY-NC-SA 3.0 IGO：内部/免费面署名可用，
  **炼金厂商付费面默认排除**（commercial_gate 单测守），
  商业许可属保留域。
- 外部源集（DHS/IHME/OECD/IGME 等）非 WHO 官方估计，
  逐集守原源口径；禁与 GHO 主码、batch469 五分位面静默合并。
- OECD 三集（ah/hc/sdh）与 batch420 OECD 货架潜在重叠，
  P2 查重审计时一并核，引用分标不冒充独立互证。

## 判定
**P1 落架过**（20 集全拉、19 集字节对平、938,465 行、测试 8/8
本席实跑、凭证扫描 0）/ **待补**：rep_ghe_deaths_sex 上游空文件
复探、P2 查重审计后落架、P3 大集价值审计、注册表加 `who-hidr`
子源、目录卡入台账（脑嵌入阻断）、年更节律。未部署未接生产总线。
