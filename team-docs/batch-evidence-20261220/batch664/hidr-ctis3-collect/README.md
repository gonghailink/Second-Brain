# WHO HIDR rep_ctis3 落架（batch664/hidr-ctis3-collect）

承 batch646 P3c 审计销账：`rep_ctis3` collect_new 全新落架；
`rep_gho` skip_duplicate（917,763 行 100% 已在货架）不落，
不冒充已落。P1 batch501、P2 batch517、P3a batch586、
P3b batch613 已落。分类：阿拉丁采集源，注册表子源
`who-hidr`。

## 落架实数（2026-12-20 官方 DatasafeAPI 无钥匙真拉）
- xlsx **68,991,741B**，元数据闸与 batch646 逐字对平，
  sha256 `075c2b66…a5300` 与审计本体哈希全等（上游未变）。
- 落架 **445,915 行**（= 审计 effective_new_rows 全量，
  exact_duplicate 0），shelf `rep_ctis3.jsonl.gz`
  **27,475,910B**（61.6 B/行，高于审计按全架均值估的
  ~16.3MB——ctis 行更宽、压缩率低，如实登记估偏）。
- 22 指标（与 ctis1/2 的 34 指标交集 0）：cli/ili/
  large_event_1d/spent_time_1d/wearing_mask_7d/
  work_outside_home_1d 各 36,253 行，tested_14d 34,036 行，
  其余 belief/had_covid/reduce_spending 等 7,536–20,383 行。
- 109 settings、2020-05–2022-03、6 个 dimension
  （Age/Education×2/Gender/Health worker status/
  Place of residence），源 UMD-CTIS（COVID 负担/行为/
  检测面）。109 settings 无 China，中国锚点缺席明标不填。
- 独立复数：gz 流式重读 445,915 行、22 指标、逐行标签
  （dataset_id/licence/registry_id/audit_verdict）坏行 0。

## 施工实证
承 batch613：curl 单线拉 /tmp 字节对平后流式解析
（116.35s），xlsx 原件不保留只留哈希，逐行带审计
verdict/overlap 标签，可续跑。首跑被服务重启打断
（gz 截断 133,228 行、EOF 校验识破），删半成品整集
重跑一次对平——半成品未入账。

## 全集账（63 集 ID 表口径）
P1 20 + P2 31 + P3 12 = 63。ctis3 落后：已落 61 集
（P3a 5 + P3b 5 + ctis3 1，余 P3 集含 P1/P2 已计），
rep_gho skip_duplicate 1 集、rep_ghe_deaths_sex 空文件
gap 1 集。63 vs 65 差 2 仍在数据页链接口径，未解。

## 纪律
许可 CC BY-NC-SA 3.0 IGO：内部/免费面署名可用，
**炼金厂商付费面默认排除**（commercial_gate 单测守），
商业许可保留域。UMD-CTIS 外部源集非 WHO 官方估计，
禁与 GHO 主码、batch469 五分位面静默合并；ctis1/2/3
同源异题分标。货架只落本地+冷备，仓内入 manifest；
年更慢道不进每日 4 轮。

## 判定
**ctis3 落架过**（字节/哈希/行数与 batch646 审计三对平，
测试 **7/7** 本席实跑，凭证扫描 0）。待补：注册表登记
（ctis3 有效行 445,915 + rep_gho skip 标注，承
batch635/641 形制）、deaths_sex 续探、目录卡入台账
（脑嵌入阻断）、63 vs 65 差 2。未部署未接生产总线。
