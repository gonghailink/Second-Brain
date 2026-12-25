# 八维判定 · UNICEF SDMX API（意义引擎第二十二源）

- 判定：**过**（源可达/结构真）/ **待补**（gw/阿拉丁送达、逐数据集 licence 复核）
- 三角：官方 SDMX 结构文档（GLOBAL_DATAFLOW DSD 实查：REF_AREA/INDICATOR/SEX 三维，指标册 834 条）× 活源响应（HTTP 200，CME_MRY0T4 五岁以下死亡率，5 国 × 2020–2023 共 20 条，单位 D_PER_1000_B 每千活产）× 前二十一源基线（官方门/无 auth/目录卡/读回同规矩）。
- 缺信号明记：无逐条 licence 字段（源级 UNICEF 数据条款署名、逐数据集 conditional）；OBS_VALUE 为 UN IGME 模型估计带上下界，非登记终值；2024 年值未回（该指标最新至 2023）；SEX 须钉 _T 总计口径。
- 本源补全球数据儿童生存面，与 WHO 预期寿命、UNESCO 教育面互补。
- 诚实边界：未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账。
