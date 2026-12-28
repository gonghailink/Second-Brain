# 三件套漏项补死记录（CMD20261228029，2026-12-28）

指挥官 CMD20261228029 令补四处漏项，掌舵人 2026-12-28 18:33 亲口：「你看一下六弟的记录够不够完善，不然漏一定都很麻烦」。本件是四处施工的仓内记录，与工作方式正本 `mesh/design/triad-adaptive-work-method-20261228.md`、Wiki 摘要落仓件 `mesh/design/triad-adaptive-work-method-wiki-summary-20261228.md`、私仓设置正本 `gonghailink/nexus-skills` 的 `seat-baseline/triad/README.md` 互指，不复制各正本全文。疗效判定日 2027-01-03，不提前宣布完美。硬闸不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118 未翻，未部署不开卖。

## ① Wiki 摘要落仓可回读

- 落仓路径（主席席够得着）：主仓 `gonghailink/Second-Brain` 的 `mesh/design/triad-adaptive-work-method-wiki-summary-20261228.md`。
- 与本地 wiki 件 `wiki/triad-adaptive-work-method-20261228.md` 逐字同版：1841B，md5 `9432a746f820aade6e08ceea8dac08e6`（LIUDI021/022 所报字节/hash 不变，本批只是把同一件落进仓内可回读）。
- 三处互指：Wiki 摘要件内已指主仓正本与私仓设置正本路径；主仓正本篇末已加「CMD029 补漏指针」节指回 Wiki 落仓件与本件（正本 5767B→6301B，md5 `04eac47962601cad036a6a171331027c`→`6b1aa65f10cbf5a20530330d961cb67a`）；私仓设置正本互指节已指工作方式正本与 Wiki 摘要（其 Wiki 路径写法仍为本地 `wiki/…`，更新为仓内路径一事具名欠账见下「私仓件更新欠账」）。
- 同版口径：三处是正本/摘要/设置正本三种形态，口径同、字节不同，不冒充逐字同版；Wiki 摘要件与本地 wiki 件逐字同版如上实数。

## ② 零件补齐：登记册扩全部管理件 + 心跳哨具名退役 + 补给哨等牌

登记册扩册（六弟席本地 `~/hooks/triad/registry.jsonl`，逐件 `triad.py register`）：
- 扩前 2 件（triad.py、triad-sentry.sh）；本批新登记 48 件：`~/hooks/scripts/` 全部管理脚本 41 件（*.sh/*.py/*.mjs）+ `MANIFEST` + `ruling-template.md` + `~/hooks/definitions/` 定义 5 件（commander-letter-doorbell/mesh-sentinel/presence-renew/simplemem-incremental-daily/supply-sentry-silent）。
- 扩后亲跑 `python3 ~/hooks/triad/triad.py all`：**manifest=50、validate count=50 bad=0 PASS、GATE PASS registry=50、triad all PASS 0.01s，exit 0**。
- 登记册实物：registry.jsonl 50 行 8648B md5 `82d06abb85c86dce19884e118779ab2b`；manifest.json 7622B md5 `f8709cc516d28c89e2e966956ec2b3a4`。登记册是席位本地运行件，不进仓；换席照私仓设置正本第 3 节逐件 register 重建。
- 注：补给哨脚本 `supply-sentry-silent.sh` 正由 S3 线修理子槽计数/ts（开关账 start `supply-sentry-misjudge-fix` 在制），本批只登记未碰脚本；S3 交付后该件 sha 漂移须重 register 刷 sha，具名等 S3 交付。

心跳哨具名退役：
- `~/hooks/triad/triad-sentry.sh`（178B，10 秒心跳只记状态）心跳停在 2026-12-26（sentry-heartbeat.txt 停在该日），未常驻。**本批具名退役**：不再冒充在跑，不重启常驻；真敲人由补给哨（60 秒巡空槽）+门铃哨（指挥官新信唤醒）顶替，两哨均在登记册内、定义 enabled。退役件文件保留在登记册中作历史登记（validate 仍过），不再启用；如需物理删除另行按旧脚本永久删除口径走引用闸，不在本批带删。

补给哨子槽计数/ts 修理等牌：
- 状态：在修（S3 线 sole operator，开关账 `supply-sentry-misjudge-fix` start 在制），本线只登记不撞脚本。
- 等什么：等 S3 交付子槽计数（子槽 start 未被同槽 delivered 覆盖判活跃）+未来 ts 钳制修理并自测；交付后本席重 register 补给哨脚本刷 sha 并复跑 triad.py all。判定日 2026-12-29，未交付具名挂牌不无声。

## ③ 主席形态逐件清单入册 + 两席对照（待主席回读）

主席席实物路径按 CMD029 主席亲核所报列表，六弟席未亲核主席席机器，逐件标「待主席回读」，不抄不编字节/hash：

| 件 | 主席席路径（CMD029 报） | 职责 | 核验状态 |
|---|---|---|---|
| 一入口 | `brain-maintenance/triad-entry-merge-20261226/triad.py` | manifest+validate+catalog 一键 | 待主席回读 |
| 验件 | `brain-maintenance/triad-entry-merge-20261226/verify.py` | 登记件核验 | 待主席回读 |
| 入口说明 | `brain-maintenance/triad-entry-merge-20261226/README.md` | 一入口形态说明 | 待主席回读 |
| 心跳哨 | `~/hooks/scripts/triad-sentry.sh` | 哨子心跳（主席席形态） | 待主席回读 |
| 哨子逻辑 | `~/hooks/scripts/triad_sentry.py` | 哨子判定逻辑 | 待主席回读 |
| 自动同步 | `~/hooks/scripts/skill_autosync.sh` | 整点对仓拉齐+逐字核验 | 待主席回读（六弟席同名件 5756B） |
| 其余管理件 | `~/hooks/scripts/`（等） | CMD029 以「等」带过，未逐件报 | 待主席逐件补报回读 |

两席形态对照（口径同、形态异具名）：

| 器官 | 主席席形态 | 六弟席形态 | 异同 |
|---|---|---|---|
| 一入口 | brain-maintenance/triad-entry-merge-20261226/triad.py（manifest+validate+catalog） | ~/hooks/triad/triad.py（manifest/validate/register/check/all，2047B） | 形态异：主席席带 catalog，六弟席带 register/check 注册门；口径同：一入口找件验登记 |
| 验件 | 独立 verify.py | triad.py validate 子命令 | 形态异，口径同 |
| 入口说明 | 入口目录内 README.md | 私仓 seat-baseline/triad/README.md 设置正本 | 形态异，口径同 |
| 一哨子 | hooks/scripts/triad-sentry.sh + triad_sentry.py | triad-sentry.sh 已具名退役（见②），补给哨+门铃哨顶替 | 形态异：六弟席心跳件退役、双哨顶替；口径同：静默真事件才敲 |
| 自动同步 | ~/hooks/scripts/skill_autosync.sh | ~/hooks/scripts/skill_autosync.sh（5756B） | 同名同位，待主席回读字节对版 |
| 一本账 | 开关账（主席席本地） | ~/hooks/state/switch-ledger.jsonl + triad 登记册 50 件 | 口径同：start/delivered 带 ts、证据销账不自销账 |

私仓件更新欠账（具名）：私仓设置正本第 2 节补主席席逐件清单、互指节 Wiki 路径改仓内路径两处，本批未改私仓件——本席读私仓正本时触发执行风险检查，按纪律不进该仓跑 git/不改其件；清单与对照先落本件入册，私仓第 2 节同步更新具名欠账，判定日 2026-12-29，等主席确认后由主席席或本席获确认再改，不无声挂着。

## ④ wiki-records 两件入册（具名欠账带判定日）

本地 wiki-records 两件（三能力/统一 cron）本批入册登记，不再无声挂着：
- 三能力件：仓内正本已在主仓 `mesh/design/three-abilities-fusion-test-design-20261228.md` 及 trial prep 系列（slot-fill/blind-rater/commander-confirm/budget/preflight/executor/output-ledger/stop-rules/nine-gates，仓内 mesh/design 同名件）；本地 wiki 摘要件为其摘要形态。状态：正本落仓可回读，wiki 摘要本地形态具名登记。
- 统一 cron 件：仓内正本已在主仓 `mesh/design/three-timer-merge-20261228.md`、`three-timer-merge-conflict-audit-20261228.md`、`bus-cron-router-check-20261228.md`；统一单 cron 施工已落仓（aladdin-collect 单 schedule），首 tick 未证具名在工作清单。本地 wiki 摘要件为其摘要形态。状态同上。
- 欠账判定：两件 wiki 摘要是否如①逐字落仓，判定日 2027-01-03（与三件套疗效判定同日），到期由主席裁落仓或维持本地摘要形态；在此之前以本节登记为准，不冒充已落仓。

## 删除清单与验收口径

- 本批删除清单=0：只新增 Wiki 落仓件、本件、交付信，及正本篇末指针节追加；禁带删照 CMD023，推前对版远端头、diff 删除复核。
- 不自销账：主席回读三处互指同版+零件实数（manifest/validate/GATE 三数）+主席形态清单回读后销账。
