# 炼金五指标实体化（batch679/alchemy-indicators-entity，2026-12-20）

承 batch648 锚点审计待补「其余五指标实体化」。判定：
**实体化过**，测试 **22/22 过**（本席实跑；batch648 回归
FAILURES [] 不破），凭证扫描 0 值。未部署未接生产总线。

## 做法（不重写器官）

每指标在真实货架上算全实体表 + 分布分位 + 判定色，承
batch260 `percentiles/verdict_color` 真器官同口径；判定色是
分位位置证据标注，非八维判定。查无实体 = 灰待补，
不填零、不借锚点值冒充（单测守五路灰）。

| 指标 | 实体表 | 货架 |
|---|---|---|
| trade_mirror_gap | 20 有向贸易对（2024）逐对差率+偏离中位 | batch242 Comtrade TOTAL |
| food_stock_cover | 547 国×粮种（2025）覆盖月数+进口依赖 | batch243 USDA PSD |
| chokepoint_x_grain | 同 547 组合暴露代理（依赖×36.32% 全球集中度代理明标） | PSD × batch255 |
| debt_x_sanctions | 7 受制裁实体 OFAC 条目（program 关键词去重）× IDS 外债同表不合成 | batch243 OFAC × batch239 IDS |
| population_x_employment | 175 国压力代理（失业率×人口增幅） | batch247 WPP × batch248 ILO |

`entity_value(indicator, entity)` 逐实体取数：贸易对
`China->USA`、粮食 `China|Wheat`、制裁/人口 ISO3。

## 锚点逐字回归（batch260 catalog 锚点）

- trade China->USA：差率 -11.99%，偏离中位 19.44pp（黄）
- food China|Wheat：覆盖 9.78 月（绿），进口依赖 3.64%
- chokepoint Indonesia|Wheat：暴露 38.77（红），依赖 106.74%
- debt×sanctions RUS：OFAC 6,426 条（红），IDS 未覆盖灰明标
- population CHN：压力 4.59（绿），人口 2024→2050 -11.2%

非锚点样例：Germany->USA 差率 -6.94%；Indonesia 小麦覆盖
1.83 月；IRN OFAC 2,783 条且 IDS 外债有覆盖同表；
China->Brazil / XXX 等查无全灰。

## 口径与诚实注

- 贸易镜像 n=20 小样本分位粗（6 记者国），扩记者后重校准；
  出口 FOB / 镜像进口 CIF 两数分标不平均。
- 航道暴露是全球集中度代理，非航线专属映射，不冒充。
- 制裁实体映射表 7 实体（RUS/IRN/PRK/CUB/VEN/BLR/MMR），
  OFAC/UN/EU 名单分标不合并；IDS 未覆盖灰非零。
- sanctions_exposure 全球程序分布锚点可留（batch648 裁），
  本件未动；debt_concentration 已由 batch648 根治。
- 至此七指标全部可逐实体取数（6 实体表 + 1 全球分布）。

## 实物

- `alchemy_indicators_entity.py` 11,830B（sha256 `814be958…d1c10`）
- `test_alchemy_indicators_entity.py` 2,659B，22/22
- `sample-output.json` 4,133B（锚点回归 + 6 样例真跑）

## 待补

观势入口（batch642/657）接本件五指标逐实体答、贸易镜像
扩记者国、制裁实体映射扩表与 UN/EU 分标接入、历史年序列、
目录卡入台账（脑嵌入阻断）、生产时点保留域。
