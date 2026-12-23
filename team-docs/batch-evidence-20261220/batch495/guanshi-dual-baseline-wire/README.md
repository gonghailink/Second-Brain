# 观势改指双基线链（batch495，2026-12-20）

承 batch490 待补「观势真接线时以本件为咽喉入口（batch477 注册表面
改指本链）」销账。判定：**改指过**，测试 **85/85** 本席实跑；
batch490 回归 0 fails。未部署未接生产总线。

## 改指内容

- 旧入口 batch477 `guanshi_ask_registry_v4` import batch472 台湾链
  （六咽喉、2025 单基线）。新入口 `guanshi_ask` 改指 batch490
  `guanshi_ask_dual_baseline` 全链真器官（484→476→472→466→461→
  454→449→443 七咽喉双标面板 + 双基线定版 A=2025 日加权近况 /
  B=2022–24 年均中位结构，headline 双比值同出），不重写问答。
- 注册表 provenance 沿用 batch477 器官（富集缓存 TTL300s /
  `_provenance` / 泄漏闸 / `registry_meta`），只换面板链；
  实跑注册表已是 v5 正本（batch485 切换，82 源/25 边/炼金 7），
  未解析组件 0、对齐缺口 2。
- 博斯普鲁斯（batch492 第八咽喉）不在 490 链内，490 链对它只给
  通用油流缺失单面。本件博斯普鲁斯问走 492 真器官（杂货构成面
  41.7% + 油流 missing_verified），再以 490 `dual_baseline()` /
  `gate_panel()` 同法挂双基线：2026-11 45.37 艘/日，
  /2025近况 0.491、/2022–24结构 0.469（usable，两基线一致下行
  非基线假象；下行归因仍待双路核，禁直读封锁）。
- 完整性闸合并：`dual_baseline_gate_problems` 非空或咽喉面板缺
  `dual_baseline` 判待补；纯咽喉面板答（chokepoint_dual，无指标
  answers）`registry_attached=False` 如实，双基线闸结果仍入
  `completeness_problems` 不留空档（修 477 透传 None）。
- 每答带 `panel_chain=batch490-dual-baseline(+batch492-bosporus)`
  标明链路版本，防新旧入口混读。

## 样例锚点（sample-output.json 11 问真跑，八咽喉 gate 全空）

霍尔木兹 0.032/0.030 双基线一致断崖；苏伊士 1.167/0.670 符号
翻转显形；曼德 0.790/0.394；马六甲 0.955/1.018；巴拿马
0.885/0.911；台湾 0.945/0.960；吕宋 1.494/1.244 caution 慎读；
博斯普鲁斯 0.491/0.469。双比值是基线标注，判定归八维。

## 实物

- `guanshi_dual_baseline_wire.py` 6,544B（sha256 `18dd8b8e…223d`）
- `test_guanshi_dual_baseline_wire.py` 3,827B，85/85
- `sample-output.json` 98,312B（11 问真跑）；凭证扫描 0 命中

## 待补

观势真接线（总线/令牌 tier 真值）、其余 20 咽喉面板同法接入自动
带双基线、batch477 旧入口退役标注（消费者改指本件后）、目录卡入
台账（脑嵌入阻断）、生产时点保留域。
