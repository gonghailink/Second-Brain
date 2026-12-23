# batch552 附条件落地（conditional landing）

判定：**条件机器闸落地过 / 注册表付费合格未翻转（待法律审核+指挥官裁）**。非法律意见，未部署未接支付。

底账：注册表 v5（83 源）license_gate basis 含 conditional 共 **32 源**（一手读，2026-12-20）。

## 四类处置
- **A 闸可落地 13**：wb-wdi（指标 CC BY 白名单）、oecd（逐 dataflow 核+署名透传）、un-comtrade（仅实质衍生禁原始记录）、eurostat-trade（geo 过滤）、ecb（免费站提示+标改动）、sec-edgar（排第三方附件/评级/指数/CUSIP）、frankfurter（仅混合衍生）、ilo（2023-05-03 后发布、无受限微数据）、noaa-climate（仅 US/CC0 子集）、unesco-uis（衍生 CC BY-SA）、noaa-ibtracs（版本无限制）、eia-steo（自有预测排授权输入）、eurostat-macro（EU/EFTA/候选 geo）。
- **B 仅事实衍生 5**：gov-policy-cn、sem-cn-tax、sem-cn-court、sem-cn-health（事实+自有分析，禁原文）、iea-critical-minerals（仅报告文本/图表，禁数据集）。
- **C 须书面许可 13（保留域）**：imf-gdd、tic、wto、iea、opec、iaea-pris、imo、iata、adsb、scfi、rbi、shfe-lme、wmo。
- **D 逐件核 1**：semantic-legal。

## 实物
- conditional_gate.py：check(source, req) 逐源条件闸，C/D/未知一律 fail-closed，B 禁原文/raw，A 逐条件校验。
- test_conditional_gate.py：18/18 过（本席实跑）。
- candidate-patch.json：A scoped eligible + B facts-only 候选补丁，merge_requires=legal_review+commander_ruling。

## 纪律
注册表正本未改，32 源 paid_api_eligible 仍 false；闸落地不等于法律放行。合并候选补丁前须法律审核，C 类许可申请走保留域。炼金七指标最严组件口径不变（仍仅粮食 1/7 直接可售，A 类落地后须逐指标重算组件）。
