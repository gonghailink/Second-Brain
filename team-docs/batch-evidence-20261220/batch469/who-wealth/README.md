# WHO 财富五分位面（batch469/who-wealth）

分类：阿拉丁采集源，注册表 `who-gho`（batch466 注册表 v4 在册，冲突审计闸实查）。
承 batch460 待补「财富五分位面」销账：batch425 只落 MDG_0000000007 的
WEALTHQUINTILE_TOTL（Dim3 五分位子行当时排除），本件补 WQ1–WQ5 分行。

## 探针定案（2026-12-20 一手）
GHO 主 API 里带 Dim3 WEALTHQUINTILE 行的只有五岁以下死亡率 MDG_0000000007：
死亡率家族（WHOSIS_000003/000004、MDG_0000000001、CHILDMORT*、MORTADO）、
营养（NUTSTUNTINGPREV/NUTWASTINGPREV 等 8 码）、WSH 五指标、WHS8_110、
接生/避孕/母乳家族逐码探 Dim1/Dim2/Dim3 全空。HEAT 公平小写码
（u5mr/nmr/imr/stunt5/wast5/dptv/mslv/bcgv/poliov/fullv/anc4/fps/sba 等）
目录在册但端点 0 行——记 gap 不捏造，公平全集待 HEAT 合法门。
五分位行只有 SEX_BTSX 面（无性别交叉），调查源、覆盖 106 国。

## 实拉落架（2026-12-20，ghoapi.azureedge.net，无钥匙，22.13s，10 调用全 HTTP 200）
货架 `shelf/who-gho-wealth-quintile-2015plus.jsonl.gz` **5,300 行 / 158,187B gz**
（106 国 × 2015–2024 × WQ1–WQ5 五面各 1,060 行严格对称，dropped_null 0），
派生贫富差 `shelf/who-gho-wealth-gap-derived.jsonl.gz` **1,060 行**
（gap=WQ1−WQ5、ratio=WQ1/WQ5，标 derived，manifest 双 sha256）。

锚点（查询实跑，只陈数不下判定，‰）：巴西 2024 WQ1 21.01 → WQ5 8.62；
印度 40.52 → 13.82；尼日利亚 150.69 → 59.51（2024 差最大 91.18）；
玻利维亚 2024 比值最大 3.01 倍；印尼 26.02 → 11.06。
**中国、美国无五分位行**（调查源缺失，如实 missing 不填零）。
WQ1≥WQ5 单调 1,060/1,060 组全成立。

## 口径与坑（实证）
- 禁平均 WQ1–WQ5 冒充 TOTL（出生权重不同）；TOTL 对账：与 batch425 TOTL
  可核 1,060 组中 1,050 组介于 WQ5–WQ1 之间，乍得 10 年 TOTL 高于 WQ1
  （如 2015 TOTL 128.69 > WQ1 118.97），如实登记不修数（单测闸守）。
- 冲突：UN IGME 估计 × 各国统计分源禁混；每行带
  `registry_id + calibre + conflict_label + do_not_merge_with`，混口径聚合抛错。
- 五分位是国内相对分位，跨国同 WQ 不可比作同等财富，引用须带此注。

## 查询样机（实跑）
`python3 who_wealth_query.py BRA` / `CHN`（missing 明标）/ `NGA`。

## 判定
**过**（U5MR 财富五分位实拉落架 5,300 行 + 派生差 1,060 行 + 注册表挂载 +
去重/冲突/TOTL 对账闸，测试 7/7 本席实跑，凭证扫描 0 命中）/
**待补**：HEAT 公平全集合法门（小写码端点空）、目录卡入《数据源总台账》
（脑嵌入 DEGRADED 阻断，备稿不冒充）、货架入仓、观势真接线、年度节律挂载、
生产时点属掌舵人保留。未部署未接生产总线。
