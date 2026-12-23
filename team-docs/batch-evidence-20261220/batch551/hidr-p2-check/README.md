# WHO HIDR P2 独立核查（batch551/hidr-p2-check）

判定：**P2 落架核查过**。独立复算 batch517 货架对 batch512 查重审计，
不采信采集器自报数，逐集流式重数 gz 行、重算 sha256。

## 实数（2026-12-20 本席实跑）
- 31/31 集齐：collect_new 22 + collect_disagg_only 9，与审计清单
  集合全等，无缺集、无多集。
- 落架 **7,488,395 行**（逐 gz 流式重数与 manifest/results 全等），
  shelf jsonl.gz 合计 **271,436,136B**，逐件 sha256 与 manifest 全等。
- xlsx 下载字节合计 **855,681,332B**，31/31 与 batch490/512
  元数据逐字对平（bytes_match_meta 全 True），无空文件 gap。
- 首行标签抽核 31/31：dataset_id、licence=CC BY-NC-SA 3.0 IGO、
  vendor_tier=excluded-nc-without-who-permission、audit_verdict
  与审计分标一致。许可闸 fail-closed，厂商付费面默认排除不变。
- 大集：rep_sdg 443,150 行、rep_ihme_malaria 423,908、
  rep_gpw13 381,807、rep_covid_rate 363,998、rep_ihme_inc 355,020；
  最小 rep_swper 64,809。GHE daly/yld 同 301,860 行系同结构
  不同指标面（batch517 已注），非重复。
- 核查时序：19:06 CST 时 27/31 在写，19:15 manifest 落盘后
  才全量校验，未对在写文件下结论。

## 实物
- hidr_p2_check.py 2,645B sha256 d150907d…2637f
- test_hidr_p2_check.py 790B，**6/6 过**（本席实跑）
- 凭证扫描 0 命中。

## 待补
P3 大集价值审计后落架；rep_ghe_deaths_sex 上游空文件复探
（P1 遗留）；注册表 who-hidr 已登记（batch539）但 P2 行数
待登记更新；目录卡入台账（脑嵌入阻断）；63 vs 65 差 2 对账；
年更节律。未部署未接生产总线。
