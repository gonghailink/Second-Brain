# 采集方式 / 轮数 / 原因 —— 记录到采集源（batch481）

2026-12-20。掌舵人令：「采集方式和轮数和原因记录到采集源里面」；同日 18:16:45 亲令：「如果限制的有必要,可以调整为三轮」。

## 落点（采集源正本）
- 注册表 v4 正本 `batch466/registry-v4-switch/source-registry-v4.json`：189,523B，sha256 `a90bc7a307363609fdadc8feaad835414cae61455fe5cffb5a396563010b452d`，82 源 / 25 边 / 炼金 7。
- 顶层新增 `collection_schedule`：采集方式、默认 4 轮时刻、三轮 fallback 授权与触发、为什么 4 轮（时区/分档/预算/降轮闸四条原因）、600 分钟采集档预算、80/90/95 降轮、点火门、实测复核。
- 逐源新增 `sources[].collection_schedule`（82/82）：lane / method（采集方式）/ rounds_per_day / rounds_cst / eligibility / reason（该源为何进或不进 4 轮）/ region_assignment / basis。
- 侧表 `batch478/collection-4round-schedule/schedule.json` 逐源分档与正本同源，registry sha256 指针已同步。
- 快照 `source-registry-v4.pre-collection-schedule.json`（118,943B，sha256 `071e06fc…2564`）可回滚。

## 采集方式
快慢分档：日频及更快（freshness SLA ≤2 日）已登记已授权源进每日 4 轮增量变更检查（GitHub Actions ubuntu-slim 优先、逐件验工具、只抓刚发布/变更、timeout 封顶）；周/月/季/年/版本慢数据按官方发布日历采，不进每轮。授权/三锁未过不首抓，本记录只定节奏不定放行。

## 轮数与原因
- 默认 **4 轮/日**，北京时间 **10:00 / 17:00 / 22:00 / 02:00**，卡亚洲/欧洲/美东/美西官方早上发布后。2 轮不漏数据但迟半天，4 轮把迟滞压到一个时区段内。
- 分档：快道 15 源（已采可增量 12；eia/iaea-pris/wfp 未采待授权只登记不进轮），慢道 67 源（周历 5 + 官方日历 62）按官方日历，免空跑烧额度。
- 预算：采集档 600 标准等效分钟/月不调档，600÷30÷4=5/轮，ubuntu-slim 单价 1/3 即 ≤15 实际分钟/轮；增量只抓变更，验不过降轮不挤 CI 档。
- **三轮 fallback（掌舵人亲令授权）**：限制有必要时可调为 3 轮（10:00 亚洲 / 17:00 欧洲 / 02:00 美洲合并，美东迟约 4 小时不漏数据），每轮预算放宽至 6.67 标准等效 / 20 slim 实际分钟；触发与决策权见正本 `collection_schedule.fallback_3round`。阶梯：4 轮默认 → 3 轮（必要时）→ 90% 档降 2 轮 → 95% 停轮保 CI/备份。
- 12 月余 11 天实测每轮真实分钟，月底以实数复核档位。

## 待补
地域逐源归轮待六弟逐件验；slim 工具清单与额度证据件待六弟回信入仓；目录卡入脑内台账 5356d4c6 待 embedding 恢复（注册表正本先行登记，不冒充已入脑）。
