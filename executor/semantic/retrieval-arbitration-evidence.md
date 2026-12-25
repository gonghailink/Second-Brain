# 意义引擎跨源矛盾与新鲜度仲裁第五格证据（2026-12-25）

只本地，未推仓、未部署、未接 gw 总线/阿拉丁，price=null、sellable=0、真数未翻。主席亲推建议：`executor/semantic/retrieval-arbitration-evidence.md` + `arbitration.py`。

## 做法

- 观测值全部程序化抽自现有真抓条目（worldbank/eurostat/geonames/imf/oecd/ilostat/bls/who/undata/owid/dbnomics），零手抄数值；共 86 条规范化观测（metric/entity/period/value/unit/calibre/status/vintage/authority）。
- 案例 24 条（真冲突 16 + 对照 8）+ 留出 8 条（规则冻结后定义，未参与调参）。真案例样本：德国人口 2024 世行 83,516,593（年中）vs Eurostat 83,456,045（1 月 1 日）口径冲突；美国 GDP 2023 IMF 27.826 万亿 vs OECD 27.348 万亿（差 1.72%）；中国 GDP 差 3.12%、德国 3.15%、日本 4.02%；中国失业率 2024 IMF 5.1% vs ILOSTAT 4.59%；GeoNames 人口无参考年份（缺信号）；WHO 预期寿命最新 2021 陈旧；IMF/WEO 2025 估计值混排。
- 检测规则（通用，非案例补丁）：同指标/实体/期跨源值差超容差=value_conflict；口径不同且差超容差一半=calibre_conflict；无年份值与有年份值差超容差=undated_value_conflict；估计值居最新/唯一=estimate_not_actual；跨源最新期差≥2 年且口径不同=freshness_mismatch；最新期过旧=stale_latest；问的年份无观测=missing_newer_period。缺信号明示：missing_period / estimate_not_actual / provisional / no_observation_for_年份，绝不垫数。
- 八维仲裁：每条观测六腿打分（authority/freshness/calibre/status/corroboration/traceability），矛盾并列呈现 observations[] 永不静默合并，recommended 只是建议并带理由；判定过/待补二分（冲突或缺年份→待补，干净→过）。

## 实数

- 首跑（只有值冲突+陈旧规则）：precision 0.8182、recall 0.5625（漏口径差、无年份、估计值三类，误报陈旧两例）。
- 通用修复后：24 案例 precision **1.0**、recall **1.0**（tp16/fp0/fn0/tn8）；留出 8 案例 precision **1.0**、recall **1.0**（tp5/fp0/fn0/tn3，含「德国人口无年份但值接近」只报缺信号不误报冲突）。
- 缺信号明示覆盖 9/24 案例；全部案例矛盾并列、推荐带八维分数与理由。

## 实物

- `arbitration.py` 20,655B sha256 `5541d6bd…9e22`，可复跑（`python3 arbitration.py`）。
- `results.json` 47,817B sha256 `4d394edf…64f`，逐案例观测/冲突/缺信号/八维分/判定/推荐。
- `verify_readback.py` 独立读回（见运行输出）。

## 诚实边界

- 24 案例集参与了规则修复（过拟合风险），留出集仅 8 条且同源同指标族；1.0 不是完美证明，须扩指标族/源对与两席盲测标注复核。
- authority 权重与容差/陈旧阈值是手工先验，未经疗效学习；推荐源偶有争议（如印度失业率推荐 IMF 而非 ILOSTAT，因 corroboration/status 腿），推荐只作建议、矛盾并列才是正文。
- 观测抽取只覆盖 11 个数值源的手写映射，未接检索结果包自动对齐（实体/指标归一仍靠映射表）；无 embedding（通道 DEGRADED，未冒充）；未接 gw 检索门/阿拉丁，未部署，真数未翻，不冒充检索完美。
- 下一格：检索结果包自动喂仲裁（results[]+conflicts+missing 合同）、指标/实体归一扩面、容差与权重按盲测疗效学习。
