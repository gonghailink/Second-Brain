# 苏伊士油流源核验（batch447/suez-oilflow，2026-12-20）

承 batch443 待补「苏伊士等油流源过冲突审计接入」。判定：**过（EIA 原文源核实+落架）/ 待补（观势双标面板接入、SCA 原文直取）**。未部署未接生产总线。

## 一手源：EIA STEO Global Energy Security Data（2026-11-16 发布）Table 5

原文直取 https://www.eia.gov/outlooks/steo/report/energysecurity/article.php （2026-12-20 实抓）：

| mb/d（LNG Bcf/d） | 2Q25 | 3Q25 | 4Q25 | 1Q26 | 2Q26 | 3Q26 |
|---|---|---|---|---|---|---|
| 苏伊士运河+SUMED 管道总油流 | 5.1 | 5.6 | 5.9 | 5.7 | 5.8 | **7.1** |
| 原油+凝析 | 2.9 | 3.1 | 3.6 | 3.2 | 3.6 | 4.8 |
| 成品油 | 2.2 | 2.5 | 2.3 | 2.5 | 2.2 | 2.3 |
| LNG（仅运河） | 0.8 | 2.1 | 1.6 | 1.8 | 1.5 | 2.3 |

分项和逐季对平总油流（本席复算 6/6）。方法学原文：苏伊士+SUMED 量基于 Vortexa，
非 lightered 的 SUMED 量以埃及 Sidi Kerir 港净装载量估计；日期按货物进入咽喉日。

## 冲突审计（接入闸）

- **运河与 SUMED 不可拆**：EIA 只给合并量，SUMED 产能约 2.5 mb/d（转述层）；
  面板必须标 `suez+sumed-combined`，禁冒充运河单体油流。LNG 行是运河单体，与油流不同口径。
- **船数面 ≠ 油流面**：PortWatch 苏伊士 2026-11 船数 44.97 艘/日（batch424 货架本席实读，
  油轮 15.27、集装箱 14.43），与 EIA 3Q26 油流 7.1 mb/d 分标并列，禁互推。
- **SCA 通航统计 ≠ 油流**：SCA 转述层 2023 年 26,434 艘/净吨 15.683 亿 → 2024 年
  13,213 艘/5.245 亿 → 2025 年 12,758 艘/5.221 亿（多源转述一致，未直取 SCA 原文，
  入架前须原文核）；这是全船型通航面，与油流面分标。
- **年度背景（转述层标 relay）**：EIA 年度表苏伊士+SUMED 2023 年 8.8 → 2024 年 4.8 mb/d
  （−45.5%，本席复算），1H25 4.9；3Q26 的 7.1 仍比 2023 年低 19.3%——恢复未回战前，
  与船数面（集装箱仍绕行）方向一致但不可混算。年度行已标 relay-layer，生产引用前直取 EIA 年度页。

## 落架

`shelf/suez-oilflow.jsonl.gz` 30 行（EIA 季表 24 + 年度 relay 6），823B，
sha256 `05033c09…`，manifest 对平；`test_suez.py` **6/6 过**（本席实跑）；
`suez_query.py` 实跑通。每行带 source/vintage/period/calibre/conflict_label/url。

## 待补

观势双标面板接苏伊士油流面（标 combined）；SCA 年度报告原文直取；
EIA 年度页原文替换 relay 行；目录卡入台账（脑嵌入阻断）；节律随 EIA STEO 季更。
