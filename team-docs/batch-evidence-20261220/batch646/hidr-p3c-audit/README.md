# WHO HIDR P3c 查重审计（batch646/hidr-p3c-audit）

承 batch579 P3 审计 P3c 最后 2 集销账：`rep_gho` defer_dedupe
（落架前逐指标查重）、`rep_ctis3` collect_new 排最后。
P3a batch586、P3b batch613 已落架。分类：阿拉丁采集源，
注册表子源 `who-hidr`。

## 法（2026-12-20 一手）
- 元数据复探 2/2 与 batch579 probe 逐字对平，上游无变化；
  本体 curl 单线拉、字节闸对平后流式解析只计数查重，
  不落架不留原件（只留 sha256 与计数）。
- 既有货架流式盘点：GHO 7 子集（P1 alcohol/hc/tobacco、
  P2 env/mortality/rmnch、P3b ncd）1,262,985 行 / 178 唯一
  指标；ctis1+2 560,801 行 / 34 指标。关键元组
  setting|date|indicator_abbr|dimension|subgroup|estimate
  哈希集逐行比对，不靠指标名猜。
- 校准：P1+P2+P3a+P3b 实落架 13,868,441 行、gz 36.5 B/行。

## 判定一：rep_gho 纯重复，skip_duplicate（实证非推定）
- 本体 88,916,834B 字节对平，917,763 行、178 指标、
  198 settings、1950–2024、8 个 dimension。
- **178 指标与既有 7 子集唯一指标集逐字相等，新指标 0；
  917,763 行关键元组 100% 已在货架，exact_duplicate 全量，
  effective_new_rows = 0。**
- 既有 7 子集行数（1,262,985）反大于 rep_gho 本体：子集
  彼此重叠（各集指标数和 317 > 唯一 178），rep_gho 是
  已落子集的并集子集，不是超集——batch579「疑超集」
  推定被一手查重推翻，方向反了。
- 跳过省下：88.9MB 下载、估 gz ~33.5MB、917,763 行假
  新增。HIDR 全集口径须记 skip 1 集，不冒充已落。

## 判定二：rep_ctis3 全新，collect_new
- 本体 68,991,741B 字节对平，445,915 行、22 指标、
  109 settings、2020-05–2022-03、6 个 dimension，
  源 UMD-CTIS（COVID 负担/行为/检测面）。
- **22 指标与 ctis1/2 的 34 指标交集 0，exact_duplicate 0，
  effective_new_rows = 445,915 全量。** 头部指标 cli/ili/
  large_event_1d/spent_time_1d/wearing_mask_7d/
  work_outside_home_1d 各 36,253 行，tested_14d 34,036 行。
- 落架估 gz ~16.3MB（445,915 × 36.5 B/行）。疫情期历史
  调查价值低的排位不变，但无重复、该收；落架另线执行，
  逐行带 verdict/overlap 标签承 P3a/P3b 形制。

## 附带复探
- `rep_ghe_deaths_sex` data.xlsx 仍 **0 字节**，与 batch579
  逐字对平，上游未修复，gap 保持不填零（死亡性别面仍缺，
  deaths_age 上游误标重复事见 batch586，不冒充）。

## 全集账（63 集 ID 表口径）
P1 20 + P2 31 + P3 12 = 63。P3c 判定后：待落只剩
ctis3 一集；rep_gho skip_duplicate 1 集；P1 内
deaths_sex 空文件 gap 1 集。63 vs 65 差 2 仍在数据页
链接口径，未解。

## 纪律
- 许可 CC BY-NC-SA 3.0 IGO：内部/免费面署名可用，
  **炼金厂商付费面默认排除**（commercial_gate 单测守），
  商业许可保留域。外部源集非 WHO 官方估计，禁与 GHO
  主码、batch469 五分位面静默合并。
- 货架只落本地+冷备，仓内入 manifest；年更慢道不进 4 轮。

## 判定
**P3c 审计过**（rep_gho skip_duplicate 实证、ctis3
collect_new 全新、测试 7/7 本席实跑）/ **待补**：ctis3
落架执行（另线）+ 注册表登记（ctis3 有效行 445,915、
rep_gho skip 标注，承 batch635/641 形制）、deaths_sex
续探、目录卡入台账（脑嵌入阻断）、63 vs 65 差 2。
未部署未接生产总线。
