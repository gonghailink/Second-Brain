# 巴拿马双标接入（batch454/guanshi-panama-dual，2026-12-20）

承 batch453 待补「观势双标面板接巴拿马油流面」。
判定：**样机过（测试 19/19 本席实跑；batch449 回归 16/16、batch453 回归 7/7 不破）/ 待补（ACP 原文、真接线）**。未部署未接生产总线。

## 接法
import batch449 `guanshi_ask_suez_dual` 真器官不重写（霍尔木兹 IEA 面、苏伊士
SUMED 合并面、马六甲面均不回归）；仅咽喉=巴拿马时把 `oilflow` 面从 missing
换成 batch453 EIA 原文架，其余透传（非咽喉无面板污染、未知 tier 拒答）。

## 纪律（写死为闸，测试守）
- scope=`products-dominated+method-break`：成品油占 92.9%–96.7%、原油仅
  3.3%–6.2%，巴拿马是成品油咽喉不是原油咽喉，禁与霍尔木兹/苏伊士同构套用；
  headline 必带成品油与 method break 标签（闸实测拦截篡改 scope/去标签）；
- 源切换断点：现行 Vortexa 估计、此前 EIA 数据来自 ACP，拼接标 method break；
- LNG Bcf/d 与油流 mb/d 分行不混算（0.3→1.1 约 3.7 倍小基数）；
- ACP 通航/干旱限航统计未直取原文标 missing 不入数值；
- 船数 `ais-visible` ≠ 油流禁互推，单标结论词闸承 batch443/449。

## 样例真跑（sample-output.json，6 问）
巴拿马双标：AIS 可见 2026-11 **27.53 艘/日**（2025 基线 31.13，比值 0.884；
油轮 12.23）≠ 油流 EIA 3Q26 **3.0 mb/d**（成品油 2.9 占 96.7%、原油仅 0.1；
季面 2Q25 2.5 → 2Q26 3.2 → 3Q26 3.0 六季全列；LNG 3Q26 1.1 Bcf/d 单列）。
船数低于基线而油流季面高于 2Q25——两面方向不一致正是双标价值，
通航判定归八维仲裁，本面不冒充。

## 文件
- guanshi_panama_dual.py（读 batch453 货架，进程内缓存）
- test_guanshi_panama_dual.py 19/19
- sample-output.json 6 问真跑

## 待补
ACP 年度报告原文直取入架；观势真接线（总线/真鉴权 tier 来自令牌）；
目录卡入《数据源总台账》（脑嵌入阻断）；其余咽喉油流源过冲突审计后同法接入；
生产时点属掌舵人保留。
