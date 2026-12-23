# WHO 城乡分列面（batch460/who-residence）

分类：阿拉丁采集源，注册表 `who-gho`（batch265 注册表 v2 在册，冲突审计闸实查）。
承 batch448 待补「城乡分列面（PM2.5/饮水 RESIDENCE 分行）」销账：batch425 只落
RESIDENCEAREATYPE_TOTL（PM2.5 SDGPM25、安全饮水 WSH_WATER_SAFELY_MANAGED），
本件补城乡分行，并新增 4 个 WSH 指标（其 TOTL 在本件一并落架标 residence=TOTL，
与 batch425 零重叠）。

## 实拉落架（2026-12-20，ghoapi.azureedge.net，无钥匙，95.87s，51 调用全 HTTP 200）
货架 `shelf/who-gho-residence-split-2015plus.jsonl.gz` **27,410 行 / 433,076B gz**，
派生城乡差 `shelf/who-gho-residence-gap-derived.jsonl.gz` **9,668 行 / 192,223B gz**
（manifest 含双 sha256），2015 起、仅 COUNTRY 行、缺失不填零（dropped_null 全 0）：

| 指标 | 行 | 国 | 年 | 分面 |
|---|---|---|---|---|
| PM2.5 SDGPM25 | 7,533 | 227 | 2015–2023 | URB 1,962/RUR 1,962/CITY 1,665/TOWN 1,944 |
| 安全饮水 WSH_WATER_SAFELY_MANAGED | 1,861 | 102 | 2015–2024 | URB 1,006/RUR 855 |
| 安全卫生设施 WSH_SANITATION_SAFELY_MANAGED | 3,650 | 157 | 2015–2024 | TOTL 1,439/URB 1,215/RUR 996 |
| 基本卫生（洗手）WSH_HYGIENE_BASIC | 3,027 | 120 | 2015–2024 | TOTL 1,044/URB 988/RUR 995 |
| 基本饮水 WSH_WATER_BASIC | 5,719 | 226 | 2015–2024 | TOTL 2,176/URB 1,801/RUR 1,742 |
| 基本卫生设施 WSH_SANITATION_BASIC | 5,620 | 226 | 2015–2024 | TOTL 2,148/URB 1,771/RUR 1,701 |

锚点（查询实跑，只陈数不下判定）：中国 PM2.5 2023 CITY 32.438/TOWN 31.478/
URB 32.057/RUR 23.265 µg/m³；安全卫生设施 2024 URB 85.056%/RUR 38.080%/
TOTL 68.870%（城乡差约 47 个百分点）；基本饮水 2024 URB 97.328/RUR 93.829；
**中国安全饮水只有 URB 行（2024=96.432%），RUR 与 TOTL 均缺失**——batch425
「中国安全饮水 TOTL 无行」之因在此，如实缺失不拼凑。美国安全饮水同只有 URB
（2024=97.682%），基本卫生美国无行。

## 口径与坑（实证）
- 两种城乡定义并存：WSH 是 URB/RUR 二分；PM2.5 同时有 URB/RUR 与
  CITY/TOWN/RUR（城市化程度三分），四面全落、逐行标 residence，禁互替禁合并。
- 禁平均 URB/RUR 冒充 TOTL（人口权重不同）；城乡差 gap=URB−RUR（PM2.5 另出
  CITY−RUR 一面，urban_face 明标）为派生行标 derived。
- TOTL 介于城乡之间对账：含 batch425 TOTL 共 8,039 组可核，7,903 组介于
  URB/RUR 之间；136 组在外主因 PM2.5 TOTL 按 CITY/TOWN/RUR 人口加权
  （非 URB/RUR 凸组合）及四舍五入，如实登记不修数（单测闸守）。
- 冲突：WHO/JMP 估计值×各国统计分源禁混；每行带
  `registry_id + calibre + conflict_label + do_not_merge_with`，混口径聚合抛错。
- 候选探针：WSH_HYGIENE_BASIC_SERVICES 端点 404 不存在，正确码 WSH_HYGIENE_BASIC。

## 查询样机（实跑）
`python3 who_residence_query.py CHN` / `USA` 输出各指标最新年城乡面带冲突标签，
缺失明标 missing not zero。

## 判定
**过**（6 指标城乡分列实拉落架 27,410 行 + 派生差 9,668 行 + 注册表挂载 +
去重/冲突/TOTL 对账闸，测试 8/8 本席实跑，凭证扫描 0 命中）/
**待补**：目录卡入《数据源总台账》（脑嵌入 DEGRADED 阻断，备稿不冒充）、货架入仓、
观势真接线、年度节律挂载、财富五分位面、生产时点属掌舵人保留。
未部署未接生产总线。
