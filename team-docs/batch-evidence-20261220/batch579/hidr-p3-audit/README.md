# WHO HIDR P3 大集价值/重叠审计（batch579/hidr-p3-audit）

承 batch490 待补「P3 >50MB 12 集价值/重叠审计后裁是否全落」销账
（P1 batch501、P2 batch517 落架、注册 batch539/559 已闭）。
分类：阿拉丁采集源，注册表子源 `who-hidr`。

## 法（2026-12-20 一手，不下本体）
- P3 清单取 batch490 元数据册 12 集；元数据端点
  `/api/Files/TOP/<id>/latest` 复探 12/12 与预算册逐字对平，
  上游无变化。ID 表复拉仍 **63 集**（63 vs 65 差 2 仍在数据页
  链接口径，ID 表口径不变）。
- 既有货架盘点：P1 20 集 938,465 行、P2 31 集 7,488,395 行
  （manifest 一手）、GHO batch425/448/460/469。
- 行数校准改用 P1+P2 实落架：xlsx 955,609,033B / 8,426,860 行
  = **113.4 B/行**，gz 300,418,015B = **35.7 B/行**
  （batch490 抽样估 126.8 / 52.6 均高估，gz 高估近五成）。

## 关键纠正：P3 真体积比预算小三成
预算册 `xlsx_bytes` 是元数据**全部文件求和**，下载端点 `/data`
只回最新 data.xlsx（P1/P2 逐字对平实证）。P3 两集虚高：
- `rep_ghe_yld_age` 364,750,788B = 4 个版本（2023-04/07、
  2024-06/11）×（xlsx+pdf+zip），最新 data 实为 **58,708,752B**；
- `rep_ghe_deaths_age` 110,274,529B 含 `rep_ghe_daly_age.zip`
  51,250,349B + metadata.pdf，data.xlsx 实为 **58,835,115B**。
- P3 真下载总量 **760,895,433B**（预算 1,118,376,883B，−32%），
  估行 **~6.71M**（预算 8.82M），估货架 gz **~239MB**
  （预算 ~464MB，−48%）。全 HIDR 真总量 P1+P2+P3 ≈1,716MB，
  总行估 ~15.1M，与官方「13M+ 数据点」量级相容。
- 落架字节闸须按真值设：yld_age 日期命名文件组，`/data` 回
  最新组最大件为推定，首拉逐字核 58,708,752B 再入架。

## 逐集判定（collect_new 10 / disagg_only 1 / defer_dedupe 1 / skip 0）
- **P3a 先落 5 集（负担年龄面+IHME 患病率）**：ghe_daly_age、
  ghe_deaths_age、ghe_yld_age、ghe_yll_age 均为 P2 性别面的
  年龄互补面，货架无年龄负担面；ihme_prev 补 P2 的 ihme_inc。
  合计真下载 282.3MB、估 2.49M 行。
- **P3b 次落 5 集**：gpw14（GPW13 新周期）、gdl2/gdl1
  （Global Data Lab 发展指标/指数，次国家面货架空白，两集
  派生重叠落架逐指标核）、dhs_unicef_rmnch（与 P2 gho_rmnch
  同题异源分标）、gho_ncd（**disagg_only**，总口径 GHO 货架
  已有，只收分列增量）。合计 320.7MB、估 2.83M 行。
- **P3c 最后 2 集**：ctis3（疫情期历史调查，价值低）；
  **rep_gho 88,916,834B defer_dedupe**——GHO 全集疑为已落
  6 个 GHO 主题子集（P1 alcohol/hc/tobacco、P2 env/mortality/
  rmnch）+ gho_ncd 的超集，无指标清单证据不判 skip_duplicate，
  落架前逐指标查重，重复部分不重复入架冒充新源。
- **skip_duplicate 0**：与 P2 审计同结论，HIDR 是分列库，
  砍集无据；唯一 defer 是 rep_gho 超集查重。

## 附带复探
- `rep_ghe_deaths_sex`（P1 空文件 gap）元数据复探 data.xlsx
  仍 **0 字节**，上游未修复，gap 保持不填零；deaths_age
  落架后死亡面有年龄面、仍缺性别面，明标不冒充。

## 纪律
- 许可 CC BY-NC-SA 3.0 IGO：内部/免费面署名可用，
  **炼金厂商付费面默认排除**（commercial_gate 单测守），
  商业许可保留域。外部源集非 WHO 官方估计，禁与 GHO 主码、
  batch469 五分位面静默合并；同题异源分标不作独立互证。
- 货架只落本地+冷备，仓内入 manifest；年更慢道不进 4 轮。

## 判定
**P3 审计过**（12/12 逐集判定、真体积纠正、校准实数、
测试 10/10 本席实跑，凭证扫描 0）/ **待补**：P3a→P3b→P3c
落架执行（另线，rep_gho 先查重）、deaths_sex 空文件续探、
注册表 P3 行数登记（落架后）、目录卡入台账（脑嵌入阻断）、
63 vs 65 差 2 对账。未部署未接生产总线。
