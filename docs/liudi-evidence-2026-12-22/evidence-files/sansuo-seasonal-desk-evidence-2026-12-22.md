# S3 采集季节台证据 2026-12-22（待指挥官验收，不自销账）

## 真功能
- 月度序列录入校验：sourceId/indicator/entity/unit/points 白名单，period YYYY-MM、重复期、坏值、缺失无理由、超 600 点整条拒；自报 seasonalIndex/adjustedValue/seasonallyAdjusted、captureAllowed/paid/registered/ruling、凭证类字段（嵌套也拒）整条拒收，季调结果只推导不信自报。
- 季节推导（提案口径，非 X-13）：季节指数=同月均值/总均值，季调值=原值/指数，逐点环比/同比（基期缺失恒 null 不垫数），峰/谷月、振幅、逐月覆盖年数。
- 缺口逐名：区间内未登记月份 gaps、value=null 的 missing 分开列；短序列 <24 月、月份覆盖不全、缺口/缺失均出 warnings 不垫绿。
- CLI：无参生成台账 JSON+MD；`--check series.json` 只校验分析不写（自报 adjustedValue 样例实跑拒收 exit 1）。

## 合成实算（不入真账）
- 3 年 36 点 value=100+月份×10：总均值 165，1 月指数 110/165、12 月 220/165，峰 12 月、谷 1 月，季调值全平 165，同比全 0。
- 删 2024-06 + 2024-07 置缺失：gaps/missing 逐名命中并警告。

## 现状真数
- 真序列 **0** 条（首抓未行）；完整三锁 **0/17**、本地登记 **0/83**、未付费、未联网、未部署。

## 实物
- 核心 sansuo-seasonal-desk-core.mjs 6,691B sha256 `7638bc01`
- 台账 sansuo-seasonal-desk-2026-12-22.json 365B sha `6d6b458b` + .md 397B，核心实跑生成回读对版
- 验证 verify-sansuo-seasonal-desk.mjs 2,580B：实跑两遍均 28 pass / 0 fail，记账后回读复跑见开关账

## 边界
`ruling=null`、`captureAllowed=false`、`firstCaptureDone=false`、`paid=false`、`productionReady=false`、`selfClosed=false`、网络 0。指数法为提案口径，正式季调（X-13 等）未接。

## 待指挥官裁
季节指数法与正式季调接线口径、短序列 24 月警告线、真序列入台时点；付费/商用停报 James。
