# WHO HIDR P2 查重审计（batch512/who-hidr-p2-audit）

承 batch490 待补「P2 落架前先与既有 GHO/Eurostat/OECD 货架查重」+
batch501 待补「OECD 三集 P2 查重时一并核」销账。
分类：阿拉丁采集源，注册表子源建议 `who-hidr`。

## 法（2026-12-20 一手盘点，不下载 P2 本体）
- P2 清单取 batch490 元数据册：**31 集 / xlsx 855,681,332B**，
  与预算册 P2 tier 总量逐字对平。
- 既有货架实物盘点（读架计数+指标/数据集清单）：
  GHO batch425 24,953 行、性别 batch448 27,250 行、
  城乡 batch460 27,410 行、财富 batch469 5,300 行、
  Eurostat batch429 14,961 行（**仅宏观 7 集**：HICP/失业/政府债务/
  GDP/工业/天然气/信心，零健康集）、OECD batch420 13,274 行
  （**仅 CLI+政府债务两源**，零健康指标）、UNHCR batch428 18,994 行。
- 逐集三判：`collect_new` / `collect_disagg_only`（同源同题已有，
  HIDR 增量只在公平分列，禁冒充独立互证）/ `skip_duplicate`。

## 审计结果
- **collect_new 22 集 / 614,042,419B**：IHME 五集（发病/疟疾/腹泻/
  贫血+次国家地理面）、COVID 三集、GHE 性别三集（DALY/YLD/YLL，
  GHO 货架无 DALY 面）、Eurostat 七集（残障×2/决定因素/移民×2/
  成人健康/医疗，**与 batch429 宏观面零重叠**，batch490 担心的
  Eurostat 重复不成立）、UNAIDS HIV、DHS/UNICEF 决定因素与 HIV、
  CTIS 两集、SWPER。Eurostat/OECD/GHO 同题面（成人健康/医疗）
  分源分标，不作互证。
- **collect_disagg_only 9 集 / 241,638,913B**：rep_imm（MCV1 总口径
  batch425 已有）、rep_sdg、rep_gpw13、rep_wb、rep_gho_mortality、
  rep_wash（城乡面 batch460 已有）、rep_unsd_unhcr_mig（难民计数
  与 batch428 禁双计）、rep_gho_rmnch、rep_gho_env（PM2.5 已有）。
  落架只收公平分列增量，引用必带同源注记。
- **skip_duplicate 0 集**：HIDR 定位即分列库，无一集与既有货架
  同源同口径全重复；查重结论是「分标落架」不是「砍集」。
- **P1 OECD 三集一并核**（ah 33,756 / hc 46,090 / sdh 48,587 行）：
  batch420 OECD 货架零健康指标、零重叠，P1 落架不重复；
  与 Eurostat/GHO 同题面分源，禁冒充独立互证。

## 落架建议（执行另线）
- P2 全 31 集可落，顺序先 collect_new 22 集，后 disagg_only 9 集
  并在 manifest 标 overlap_with；估 gz ~355MB（batch490），
  只落本地+冷备、仓内入 manifest。
- 每行标签承 batch501：registry/calibre/conflict/do_not_merge/
  licence/vendor_tier；disagg 集追加同源 overlap 注记。

## 纪律
- 许可 CC BY-NC-SA 3.0 IGO：内部/免费面署名可用，
  **炼金厂商付费面默认排除**（commercial_gate 单测守），
  商业许可属保留域。外部源集非 WHO 官方估计，逐集守原源口径。

## 判定
**P2 查重过**（31/31 逐集判定、既有七货架一手盘点、总量对平，
测试 8/8 本席实跑，凭证扫描 0）/ **待补**：P2 落架执行、
P3 大集价值审计、rep_ghe_deaths_sex 上游空文件复探、
注册表加 `who-hidr` 子源、目录卡入台账（脑嵌入阻断）、
差 2 对账（63 vs 65）。未部署未接生产总线。
