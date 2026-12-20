# 苏伊士双标接入（batch449/guanshi-suez-dual，2026-12-20）

承 batch443 待补「苏伊士油流面 missing」、batch447 待补「观势双标面板接入」。
判定：**样机过（测试 16/16 本席实跑；batch443 回归 10/10、batch447 回归 6/6 不破）/ 待补（SCA 原文、真接线）**。未部署未接生产总线。

## 接法
import batch443 `guanshi_ask_dual` 真器官不重写七指标/双标；仅咽喉=苏伊士时
把 `oilflow` 面从 missing 换成 batch447 EIA 原文架，其余咽喉原样透传
（霍尔木兹 IEA 面不回归、巴拿马仍 missing 诚实、非咽喉无面板污染）。

## 纪律（写死为闸，测试守）
- 油流标 `suez+sumed-combined`：苏伊士运河+SUMED 管道合并量不可拆，
  headline 必带 SUMED 标签，禁冒充运河单体（闸实测拦截篡改 scope）；
- LNG 运河单体 Bcf/d 与油流 mb/d 分行不混算；
- 年度 relay 行（2023 年 8.8 / 2024 年 4.8 mb/d）标 relay-layer，
  与季面 vintage 分行不平均；SCA 通航统计未直取原文标 missing 不入数值；
- 船数 `ais-visible` ≠ 油流禁互推，单标结论词闸承 batch443。

## 样例真跑（sample-output.json，5 问）
苏伊士双标：AIS 可见 2026-11 **44.97 艘/日**（2025 基线 38.52，比值 1.167；
油轮 15.27）≠ 油流 EIA 3Q26 **7.1 mb/d**（运河+SUMED 合并，原油凝析 4.8 +
成品 2.3 对平；季面 2Q25 5.1 → 3Q26 7.1 六季全列；LNG 3Q26 2.3 Bcf/d 单列）。
船数回升而油流仍低于 2023 年 relay 8.8——两面方向不一致正是双标价值，
通航判定归八维仲裁，本面不冒充。

## 文件
- guanshi_suez_dual.py（读 batch447 货架，进程内缓存）
- test_guanshi_suez_dual.py 16/16
- sample-output.json 5 问真跑

## 待补
SCA 年度报告原文直取入架；EIA 年度页原文替换 relay 行；观势真接线
（总线/真鉴权 tier 来自令牌）；目录卡入《数据源总台账》（脑嵌入阻断）；
巴拿马等其余咽喉油流源过冲突审计后同法接入；生产时点属掌舵人保留。
