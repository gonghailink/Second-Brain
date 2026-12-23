# aladdin-daily 备路稿（2026-12-20，五线二十一批第2线）

## 现行正路（一手实查 yml）
`.github/workflows/aladdin-daily.yml`（2026-11-20 钦定 12h 档）：
- 触发：schedule UTC 00/12（北京 08:00/20:00）+ workflow_dispatch 全量；push heartbeat.json 只跑 ingest 单源 coingecko 快验。
- job1 harvest：checkout 私仓 `gonghailink/aladdin-data`（GH_PAT）→ node harvest.mjs → metrics commit 回仓（无新点不虚账；push race 已有 rebase 重试 3 次）。FRED/CFTC 等源 Actions 侧 0 点属正常，CF 引擎管道兜底。
- job2 ingest：25 源逐源独立 invocation curl `aladdin.333200.xyz/ingest?source=<src>`（ALADDIN_TOKEN），源间 sleep 3、单源超时 150s、fail_flag 汇总。18 源全量行读约 5–8 万行（yml 注释，2026-11-22 口径），per-source 结构与源清单不因省行读裁剪。

## 备路触发条件（已发生）
- Actions 被禁用：dispatch 报 422 "Actions has been disabled"（六弟 LIUDI027 转述层），末次运行停 00:05Z，permissions 仍 enabled=true，最疑额度/账单层（batch10/actions-disabled.md，判定待补）。
- 影响面不止 CI：aladdin-daily、aladdin-adsb、aladdin-weekly、brain-backup、GBA 同仓 workflow 全停。今日北京 08:00 档疑已受影响，20:00 档在险；harvest 无 metrics commit、ingest 无点火即采集断档，须以 aladdin-data 仓最新 harvest commit 时间 + 引擎湖新鲜度实查确认断档长度，不凭感觉。
- heartbeat push 扳机同属 Actions，禁用期一并失效，不是备路。

## 备路设计（两段拆开，各走最合适的路）

### 段一 ingest 点火 → 引擎自点火（长期备路，推荐）
- aladdin-engine Worker 加 scheduled trigger（北京 08:00/20:00 对应 UTC cron），内部逐源调用与 `/ingest?source=` 同一处理函数，25 源独立 invocation 语义不变、源清单不变。
- 好处：不依赖 GitHub、不需外部持有 ALADDIN_TOKEN、与引擎写闸（70k 预警/90k 熔断）同进程好控 D1 预算。
- 约束：单 invocation CPU/时长上限内分批（沿批次5 per-source 架构，一源一 invocation 或小批），失败源记录待下档补点，不整批重跑。
- 神经口径：属引擎本体定时器官，不新开平行通道；触发登记进 gw cron 台账只读对账（防双点见下）。

### 段二 harvest 农场 → 席位本地定时（临时备路）
- harvest 本质是 node 脚本 + git commit 回私仓，Worker 内做不了。备路：指挥官或六弟席本地 cron（北京 08:10/20:10，错开 ingest 10 分钟）在 aladdin-data 本地克隆跑 `node harvest.mjs`，commit 后 rebase-retry push（照 yml 现行句式），无新点不 commit。
- 凭证：push 用现有仓凭证通道，值不入脚本/日志；本地克隆路径与 node 版本（yml 为 22）开工前实查登记。
- 定位：临时桥。Actions 恢复后 harvest 回正路，本地定时自动停（见防双点）；长期若 Actions 额度成常态问题，再议 harvest 迁 CF 容器/独立农场，不在本稿擅定。

### 不选的路
- gw cron 外部 curl 点火：能做但多一跳神经、token 要进 gw secret、D1 记账叠加；引擎自点火更短。仅当引擎 scheduled 受限时作第二备选。
- 手工点火：只作断档补点的一次性动作，不作常态备路（自动化两问第0闸）。

## 防双点（与 GBA 防双点 v2 同构）
1. 单触发源原则：任一时档只有一个触发源生效。备路启用须先确认 Actions 禁用实证（422 或档后 30 分钟无 run 记录），不是与正路并行常开。
2. 档键幂等：以北京日期+时档（08/20）为键，ingest 前查引擎本档已点火记录、harvest 前查 aladdin-data 本档 harvest commit，已有即跳过。引擎侧 INSERT…WHERE NOT EXISTS 已有点 0 写入，双点主要防行读与农场重复跑。
3. 自动退场：Actions 恢复（dispatch 成功或 schedule run 出现）后，备路下一档起自动停用并报一包；退场判据写死，不靠人记。
4. 分账标记：备路产生的 commit/点火记录带 fallback 标记，与正路分账对账。

## D1 预算
- 全量 25 源行读量级照 yml 口径预估，启用首档前后各跑一次 d1_usage_check.py 对账（analytics 口径），超预期先查源级行读再谈裁剪——源清单与 per-source 结构是红线，不因备路裁剪。
- 写闸沿用引擎现行 70k/90k，备路不另设阈值。

## 验证五证（齐才算备路过）
1. 断档实数：aladdin-data 最新 harvest commit 时间 + 湖内最新数据时间，断档长度落数。
2. 备路首档：harvest commit 哈希（或无新点证明）+ 25 源逐源响应清单。
3. D1 对账：首档前后用量差在预估量级内。
4. 防双点试拦：同档键二次触发被跳过的记录。
5. 退场演练：模拟 Actions 恢复信号，备路停用记录。

## 保留域与待补
- Actions 额度/spending limit 调整属钱保留域，呈掌舵人；备路不替代根因处置。
- ALADDIN_TOKEN 与 GH_PAT 现行存放层未在本稿核查，施工前查密钥库登记，不猜。
- 引擎 scheduled trigger 施工、席位本地 cron 挂载均未执行，本稿只备设计；施工序：先段二本地桥止血（当日可挂），段一引擎自点火随后施工验收。
- aladdin-adsb（小时采样）与 aladdin-weekly 同病，备路口径同构，另单排期不在本稿展开。

判定：**待补**——设计备齐，未施工未验证；断档实数与首档五证齐才转过。
