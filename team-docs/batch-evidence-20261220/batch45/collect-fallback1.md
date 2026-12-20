# 采集备路一（2026-12-20 11:59 CST，五线四十五批第4线）

承 batch21《aladdin-daily 备路稿》与 batch43 下午储备批51 第1线口径。本件不重写设计，只做一手复核 + 今晚 20:00 档可执行判定树。判定先行：**待补**——备路未施工、未验证；但 batch21 的一处前提已被一手实查修正，施工量比原稿小、风险点也换了位置。

## 一手复核（本席实查，2026-12-20 11:59 CST）

| 项 | 实数 | 来源层级 |
|---|---|---|
| 正路触发 | schedule UTC 00/12（北京 08:00/20:00）+ dispatch + heartbeat push 单源快验 | yml 原文 |
| 正路 ingest 源数 | SRCS 逐源点火 **25 源**（本席计数） | yml 原文 |
| 引擎 scheduled 处理器 | **已存在**：`scheduled(event, env)` → `runAll(env)` + `reaper(env)`（worker.js:2253，文件 151,915B） | 引擎源码原文 |
| 引擎解析器面 | runAll 分派 **30 个** source id；yml 25 源全有解析器，另多 ust/imf/wayback/customs/forbes 5 个不在 yml 点火清单 | 源码正则计数 |
| 引擎写闸 | WRITE_WARN=70,000 / WRITE_FUSE=90,000，熔断只停衍生写（基线/事件/缺席），点位照落 | 源码原文 |
| 本地 aladdin-data 克隆 | **无**（~/workspace/repos/ 下无此仓） | 本地实查 |
| collect6 治理样机 | 本席复跑 **12/12 过**（源双审/退役/通知/公开面/检查点） | 实跑输出 |
| Actions 禁用 | dispatch 422、末次运行停 00:05Z | 转述层（LIUDI027），本席未一手复验 |

## 对 batch21 的修正（重要）

1. **段一不用写代码**。batch21 写「引擎加 scheduled trigger、内部逐源调用同一处理函数」——处理器与 runAll 早已在生产源码里。真缺口只剩两件：①CF 侧 cron trigger 是否已挂、挂的什么节律（源码 /health 里有 "cron 3/5 used" 字样，但那是写死字符串，**不算 trigger 已挂的证据**）；②挂载前源面对账（下条）。
2. **新风险：scheduled 跑的不是 yml 那 25 源**。runAll 无 only 参数时跑 D1 `aladdin_sources WHERE enabled=1` 全部启用源。启用表里若含 ust/imf/wayback/customs/forbes 等 yml 清单外源，cron 一挂就多跑 5 源、行读与写量口径全变。挂 trigger 前必须先读启用清单与 yml 25 源逐项对平，多出的源是「已启用该跑」还是「历史残留」逐源定性，不许盲挂。
3. **单 invocation 全量 vs 逐源 invocation**：正路是 25 次独立 curl（单源超时 150s、源间 sleep 3）；scheduled 是单 invocation 内串行跑全部源。CPU/时长上限与单源慢拖全批的风险在 scheduled 面真实存在，首档须实测总时长，超限则改分批 trigger（同节律多 cron 错峰分源组），不改源清单。
4. **段二 harvest 本地桥今天挂不了**：本机无 aladdin-data 克隆，克隆 + 凭证通道 + node 22 环境三件未备。今晚 20:00 档 harvest 只能二选一：六弟席若有克隆由其挂桥（须其回执实证），或诚实记断档、Actions 恢复后补跑（harvest 是 metrics 农场，补跑可追，断档长度以仓内最新 harvest commit 时间落数）。

## 今晚 20:00 档判定树（照此执行，不临场 improvisation）

- **19:30 前**：查 Actions 是否恢复（dispatch 探活或 schedule run 出现）。恢复 → 正路跑，备路不动，只记一包。
- **未恢复 + CF cron trigger 已挂且源面对平**：scheduled 自点火即备路生效，档后查引擎 last_run 与逐源结果，harvest 按上条二选一。
- **未恢复 + trigger 未挂**：不临时盲挂。走一次性手工点火保档（逐源 curl 同 yml 句式、带 fallback 分账标记），同时把 trigger 挂载排成正式施工单（源面对账 → 挂载 → 首档实测 → 防双点试拦），手工只保今晚一档，不变常态（自动化两问第0闸）。
- **任一路径**：档前档后各跑一次 d1_usage_check.py（analytics 口径）对账；写闸 70k/90k 沿用引擎现行值，备路不另设阈值。

## 防双点（承 batch21，补 scheduled 面）

1. 单触发源：Actions 与 CF cron 不许同档双开。cron 挂上之日即须定版谁是正路——建议 CF cron 转正、Actions ingest 退为手动补点，harvest 仍归 Actions/本地桥；定版前两边节律错开且档键（北京日期+08/20）幂等查 last_run，已点跳过。
2. 已有点 0 写入（INSERT…WHERE NOT EXISTS）只防写放大，防不了行读与农场重跑，双点试拦仍须实证一次。
3. fallback 分账标记：备路点火记录与 harvest commit 带标记，与正路分账。

## 施工单（分工写死）

- 六弟：①CF 侧 aladdin-engine cron trigger 现状一手回读（挂没挂、节律、与 gw cron 台账对账）；②D1 启用源清单导出与 yml 25 源对平表（多出 5 源逐源定性）；③其席 aladdin-data 克隆有无回执。
- 指挥官：trigger 挂载裁定（源面对平后）、20:00 档路径终裁、验收五证销账。
- 保留域：Actions spending limit（钱）呈掌舵人，备路不替代根因处置；凭证值不入脚本/日志/信件，施工前查密钥库登记。

## 验收五证（齐才转过，承 batch21 并更新）

1. 断档实数：aladdin-data 最新 harvest commit 时间 + 湖内最新数据时间。
2. 备路首档：逐源响应清单（25 源或对平后定版源数）+ scheduled 总时长实测。
3. D1 对账：首档前后用量差在预估量级内（analytics 口径）。
4. 防双点试拦：同档键二次触发被跳过记录。
5. 退场/转正定版：Actions 恢复后谁正谁备一纸定版 + 台账登记回读。

判定：**待补**——修正与判定树备齐，trigger 现状、源面对平、首档五证均未落地；不称采集备路已通。今晚 20:00 档按判定树走，档后一包实报。
