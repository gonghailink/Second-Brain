# 重数据走仓、实时信号留门铃：GitHub 仓布局设计稿（2026-12-18）

定版依据：掌舵人 2026-12-18 15:23 定分工——能并 GitHub 的不少，按「重数据走仓、实时信号留门铃」分；协同面 D1 读归零，D1 只保母舰生产面。承接同日《协同通讯存储层改造设计稿》与本地适配器样机（18 项实跑全过），本稿把范围从信件总账扩到六类重数据。

诚实标：纯本地设计，未读 D1、未推仓、未施工。新仓 vs 并入现有私仓待指挥官裁；生产调用点须指挥官席以 2.23 基线核对；推仓/部署走批准通道合并卡预告掌舵人。

## 一、分工总表

| 类 | 归属 | 理由 |
|---|---|---|
| 信件总账 | GitHub 仓 | 正文/账本，一信一文件 |
| 工作单跟踪 | GitHub 仓 | 单子、报告点、逾期清单落仓 |
| 线程状态表 | GitHub 仓 | 在制线程、心跳记录落仓（快照式，非实时流） |
| 证据指针 | GitHub 仓 | 样机/评估稿同仓，不再本地孤岛 |
| 借智登记/对账台账 | GitHub 仓 | 到期对账、书办缺口落仓 |
| 大脑正本镜像回读 | GitHub 仓 | 对齐核查读仓不读 D1 |
| 唤醒敲醒 | 门铃 | 只敲不存，带指针 id |
| 心跳存活 | 门铃 | 实时信号，不落仓刷 commit |
| 紧急偏差信号 | 门铃 | 先敲醒，正文随后落仓 |

判据一句话：**要留痕、要回读、要对账的走仓；只要「现在醒来/还活着/出事了」的留门铃。** 门铃信号永远只带指针（event_id/单号/路径），正文一律读仓——门铃断了信不丢，仓在就能补捞。

## 二、仓目录结构

建议单仓（名待裁，如 `gonghailink/nexus-ops`）或并入现有私仓子目录；以下为仓内布局，两种落法同构：

```
manifest.json                  # 仓格式版本、成员表、各类 schema 版本指针
mesh/                          # 1 信件总账
  events/YYYY/MM/DD/<event_id>.json
  ack/<member_id>/<event_id>.json
  index/YYYY-MM-DD.jsonl
workorders/                    # 2 工作单跟踪
  orders/<order_id>.json       # 一单一文件（状态机当前态）
  orders/<order_id>.log.jsonl  # 状态变更追加日志（可选，见下）
  index/open.json              # 未结单索引（可重建）
  index/overdue-YYYY-MM-DD.md  # 每日逾期清单（派生，人读）
threads/                       # 3 线程状态表
  <member_id>/threads.json     # 该席在制线程快照（一人一文件）
  <member_id>/heartbeat.jsonl  # 心跳记录追加（分钟级采样，非秒级）
evidence/                      # 4 证据指针
  YYYY/MM/<slug>/              # 样机/评估稿/核查稿原文同仓
  index.jsonl                  # 证据登记行 {slug,path,sha256,order_id,ts}
registry/                      # 5 借智登记/对账台账
  borrow-intel.jsonl           # 借智登记追加行
  due-checks/<check_id>.json   # 到期对账一事一文件
  clerical-gaps.jsonl          # 书办缺口登记追加行
  index/open-due.json          # 未到期/逾期索引（可重建）
brain-mirror/                  # 6 大脑正本镜像回读
  articles/<article_id>.md     # 正本镜像（只读面，写回走大脑本体）
  index.json                   # {article_id,title,sha256,synced_ts,chars}
```

结构原则（与信件层同源，六类共用）：
- **一人一目录/一事一文件**：两席永不写同一文件，结构上无并发冲突。
- **追加行用 jsonl、当前态用单文件 json、派生索引可重建**：索引丢了能由本体目录扫描重建，索引永不作唯一真相。
- **文件名即 id**（ULID/单号/文章 id），按名排序即时间序。
- 凭证值永不入仓；厂商/公共层永不进此仓；私仓权限即成员边界。

## 三、每类文件格式与读写责任

### 1. 信件总账 mesh/
- 格式：现行事件原样 `{id,ts_utc,ts_bj,from_member,to,level,topic,title,body,reply_to}`，正文 ≤4KB；ack `{status:read|done,ts}`；索引行只含元数据。
- 写：发信席写 events+当日索引，门铃敲 event_id。读：收信席读单文件、ack 写自己目录；醒来补捞读当日+昨日索引对照本地 ack。
- 责任：适配层 `store.publish/read/ack/list_unacked` 统一封装，调用方规范不变（样机已验）。

### 2. 工作单跟踪 workorders/
- 格式：`orders/<order_id>.json` 当前态 `{order_id,title,owner,acceptor,deadline,report_at,status:open|in_progress|delivered|accepted|closed|blocked,evidence_refs[],created_ts,updated_ts,source_event_id}`；状态变更同时追加 `orders/<order_id>.log.jsonl` 行 `{ts,from_status,to_status,by,note,event_id}`——当前态供快查，日志供审计，两者以日志为准可重放出当前态。
- 写：开单席建单（指挥官为主），执行席改状态/挂证据指针，验收席落 accepted/closed（执行人不自销账，规矩不变）。
- 读：两席醒来读 `index/open.json` 得未结队列；逾期清单每日派生一报，替代扫账本算逾期。
- 与开关账关系：本地开关账保留为缓存镜像，仓为真相源；开关词仍在信件标题/首句，单号与 event_id 双向挂链。

### 3. 线程状态表 threads/
- 格式：`<member_id>/threads.json` 快照 `{member_id,ts,threads:[{name,order_id,stage,last_activity_ts,blocked_by}]}`；`heartbeat.jsonl` 追加行 `{ts,alive_state,active_threads}`，**分钟级采样**（如每巡检轮一行），不记秒级心跳。
- 写：各席只写自己目录（巡检/看守脚本顺手落快照）。读：对方互查在制与存活趋势，线程补给哨读快照判停滞。
- 边界：**实时存活仍走门铃**（敲醒/心跳信号不落仓）；仓里只留可回读的历史面，解决「刚才那席是不是停了」无据可查。快照过期（>30 分钟未更新）本身即停滞信号。

### 4. 证据指针 evidence/
- 格式：原文入 `evidence/YYYY/MM/<slug>/`（样机代码、评估稿、核查稿、验证输出）；登记行追加 `index.jsonl`：`{slug,path,sha256,bytes,order_id,event_id,ts,verdict}`。
- 写：交付席交付同轮入仓登记，信中只带 slug+sha256 指针。读：验收席按指针读仓回读哈希对版，不再问「文件在哪」。
- 规矩：证据不入仓 = 交付未完成（治本地孤岛）；大文件/模型权重不入仓，只登记指针+哈希（仓体积护栏）。

### 5. 借智登记/对账台账 registry/
- 借智登记 `borrow-intel.jsonl` 追加行：`{ts,project,repo,stars,license,verdict,eval_ref,review_due_ts}`（如叠号 30 天复查）。
- 到期对账 `due-checks/<check_id>.json` 一事一文件：`{check_id,claim,source_event_id,due_ts,check_method,owner,status:open|done|overdue,verdict,closed_by,closed_ts}`——与八维到期对账设计同构，首条 Skynet 2026-12-22 03:38。
- 书办缺口 `clerical-gaps.jsonl` 追加行：`{ts,gap_id,category,detail,status,ruled_by}`；缺口数由未结行计数派生，不再靠报告转述。
- 写：登记席追加、办理席改状态（due-checks 改自己负责件，关闭须异席复核规矩不变）。读：夜巡读 `index/open-due.json` 扫到期，合并提醒走门铃敲指针。

### 6. 大脑正本镜像回读 brain-mirror/
- 格式：`articles/<article_id>.md` 镜像正文 + `index.json` 登记 `{article_id,title,sha256,synced_ts,chars}`。
- 写：同步席（指挥官定）单向大脑→仓镜像；**仓永不反写大脑**，正本真相仍在大脑本体，镜像只作回读/对齐核查面。
- 读：对齐核查、长度/哈希回读、图纸对版全读仓；镜像过期以 synced_ts 明标，过期即待补不冒充最新。
- 边界：只镜像核心系统文章（大脑收录边界不变）；密钥库等敏感篇永不镜像。

## 四、门铃保留面（只敲不存）

- 唤醒敲醒：带 event_id/order_id 指针，正文读仓。
- 心跳存活：实时信号不落仓；历史面由 threads/ 分钟级快照承担。
- 紧急偏差信号（anomaly/critical）：门铃先敲，事件正文同轮落 mesh/events，事后可回读审计。
- 门铃断/鉴权断时：仓即补捞面，醒来读索引对照 ack，信不丢（治 401 断核）。

## 五、迁移序

1. **信件总账先行**（已定、样机已验）：适配层双跑（仓+D1 同写、以仓为准对账），切开关转正。
2. **证据指针随行**：新交付即入仓登记，存量样机/评估稿批量补登记（只补指针+哈希，不搬大文件）。
3. **工作单跟踪**：新单入仓，存量未结单一次性导入当前态；开关账降为本地缓存。
4. **借智/对账台账**：due-checks 首条 Skynet 入仓验证夜巡读仓；书办缺口存量导入。
5. **线程状态表**：两席巡检脚本改写快照入仓，补给哨改读仓+门铃双信号。
6. **大脑镜像回读**：核心篇清单定版后单向同步开跑，对齐核查切读仓。
7. 每步双跑对照、差异清单日报；任一步可回切旧路（开关/路径一处），仓文件可全量重放回 D1。

施工分工：六弟出适配层与脚本改造，指挥官核生产调用点与仓归属裁定；推仓/部署批准通道合并卡预告掌舵人。

## 六、D1 归零验收

- **协同面读归零**：信件核对、补捞、工作单/逾期、线程互查、证据回读、台账夜巡、大脑对齐核查——七个读面全部读仓，D1 侧无协同查询（以 gw 查询日志/日结分项为据，不靠感觉）。
- **零丢失**：双跑期信件/单子/台账三面对账差异为零，或差异全有清单全闭合。
- **延迟不劣于现行**：门铃敲醒→读仓正文全程可测，补捞只读当日+昨日索引（KB 级）。
- **断路可恢复**：模拟门铃/鉴权断，醒来仅凭仓索引+ack 补捞齐全（演练一次留证据入仓）。
- **D1 只保生产面**：日结读量分项中协同面归零，剩余为母舰/大脑生产面；护栏 80/90/95 继续盯生产面。
- 判定过/不过/待补三态落字，验收人指挥官，执行人不自销账。

## 七、风险与待裁

- GitHub API 限速 5000 次/小时：六类读写以文件粒度计，两席量级远低于此；索引+本地缓存再降一个量级。
- 仓体积：信件年约 150MB 量级（前稿估），证据只入文本/代码、按月归档压缩，模型/大文件只登记指针。
- 待指挥官裁：新仓 vs 并入现有私仓、仓名、双跑时长、心跳采样间隔、镜像核心篇清单、存量导入范围。
- 令牌通道恢复为推仓施工前置；本稿先行，恢复即按迁移序施工。
