# 马六甲双标接入（batch461/guanshi-malacca-dual，2026-12-20）

承 batch459 待补「观势双标面板接马六甲油流面（标 crude-dominated + AIS-supplemented）」销账。判定：**样机过**，测试 **22/22 过**（本席实跑；batch454 回归 19/19、batch459 回归 7/7 不破）。未部署未接生产总线。

## 接法

import batch454 `guanshi_ask_panama_dual` 真器官不重写；仅咽喉=马六甲时把 oilflow 面从 batch443 总量面（冲突标签串 hormuz-oilflow 名、无分项无 LNG）换成 batch459 EIA Table 3 原文架全貌，霍尔木兹/苏伊士/巴拿马不回归、非咽喉无污染、未知 tier 拒答。

## 纪律闸

- scope=`crude-dominated+ais-supplemented`：原油占 68.9%–72.4%、八咽喉油流最大者，与巴拿马成品油占九成相反，禁同构套用；headline 必带原油+AIS补充标签（篡改 scope/去标签闸实测拦截，成品油咽喉/主导 claim 拦截）。
- AIS 补充估算：起讫港/航线补充 obfuscated 货量，引用带 vintage 2026-11-16。
- 咽喉量不可加总作全球分母；LNG Bcf/d 分行；船数≠油流禁互推。

## 样例锚点

马六甲 AIS 可见 2026-11 **224.03 艘/日**（2025 基线 234.39、比值 0.956）≠ 油流 EIA 3Q26 **19.4 mb/d**（原油 13.6 占 70.1%、成品油 5.8，六季 23.9→16.7→19.4 全列，LNG 5.5 Bcf/d 单列）——船数近基线而油流低于 4Q25 的 25.0，两面不一致正是双标价值，判定归八维。

## 待补

观势真接线（总线/令牌 tier）、目录卡入台账（脑嵌入阻断）、曼德/台湾海峡等同法接入、生产时点保留域。
