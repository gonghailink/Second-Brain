# A+A+A 接线施工图 · 逐面代码位（2026-12-24，图纸行:备份0/4，只本地，price=null）

指挥官裁定 2026-12-24 15:20（`WIRING-DECISIONS.md` 末节）：
**A+A+A**——来源中转面、回执冷存同桶异前缀、告警现行面经
gw 总线。新增凭证 0，只登记 `BACKUP_BUCKET` 绑定
（保留域点头后）。接线顺序 **面5 → 面1+2 → 面3 → 面4**。
口径正本 `../SYNC-APPROVAL.md` 五步，接口正本 `INTERFACE.md`，
接线清单 `WIRING-PLAN.md`。

**本图只定施工位：未部署、未接 cron、未登记绑定/凭证、
未连远端、未改出包链，四证仍 0/4。** 绑定只写名称不写值；
步2 名称登记主席亲手，步3 cron+部署保留域点头，本图不跳步。

## 代码位总表

| 面 | 注入点（现有骨架位） | A 案实现落点 | 前置闸 |
|---|---|---|---|
| 面5 告警 | `handler.pseudo.js:119-124 alert()` 占位；包装 `alert-seam.mjs:28 alertSafely / :47 guardWithAlert` 已绿 | `alertFn(env,payload)` 经 gw 总线调现行告警器官（函数名施工时核 gw 实物，本图不编造） | 无新凭证；器官入口名核实 |
| 面1 清单 | `handler.pseudo.js:94-100`；解析 `manifest-seam.mjs:60 readLatestPackageManifest(env,fetchManifest)` | `fetchManifest` 读中转前缀清单对象 | 出包链中转写入先行（下节） |
| 面2 包体 | `handler.pseudo.js:102-108`；收齐验长 `body-seam.mjs:118 readPackageBody(env,name,bytes,fetchBody)` | `fetchBody` 读中转前缀同名包体 | 与面1 同源同批 |
| 面3 冷存 | `handler.pseudo.js:53 head / :67 put / :72 head 回读` 已写死 | 登记 `BACKUP_BUCKET` → R2 `nexuscloud`，只 head/put | 绑定登记保留域点头 |
| 面4 回执 | `handler.pseudo.js:110-117`；校验序列化 `receipt-seam.mjs:79 writeReceipt(env,obj,putReceipt)` | `putReceipt` 写同桶 `backup-sync-run-receipt/<key>` | 面3 绑定在位 |

生产落点说明：`handler.pseudo.js` 是本地骨架正本，不是生产
文件。正式施工第一步先在 gw 仓核 scheduled 入口实物位
（现行命中 0，SYNC 步1），把四缝语义文件
（manifest/body/receipt/alert-seam）与下述注入实现一并落到
该入口同目录；入口位未核实前不预写生产路径，不编造文件名。

## 面0（A 案新增）出包链中转写入——面1+2 的前置

来源 A 的代价在出包链：`brain-backup.yml` 每日 05:30 出包
完成后多一步只增写入。施工位在出包链现行 gpg 步骤之后、
任何清理步骤之前（具体 step 名施工时核 workflow 实物）：

1. 先写包体：`NexusPrime/brain-cold-staging/<name>`
   （前缀名裁定件示例，施工时定版后回填本图与 INTERFACE）。
2. 后写清单：`NexusPrime/brain-cold-staging/latest-manifest.json`，
   内容恰四键 `{name, bytes, sha256, completed:true}`。
   **清单最后写 = 提交点**：包体未齐时清单仍指上一包，
   handler 永远读不到半包；清单与包体同批同源，
   换代竞态由此封死。
3. 只增不删：中转旧包清理归 keep-2 同类保留域，
   出包链与 handler 都不删。
4. 凭证：复用出包链现行写冷存所需凭证（若现行链已有）；
   施工前核名称清单，不预设、不新增。核出缺口即停，
   名称进 SYNC 步2 主席亲手，子席不碰值。

验收：中转清单回读与本地最新包对平（12-23 包 528,796B，
sha256 `cddf3d11…66478`）；出包本身回归不受影响
（本地包照常产出）；清单四键缺一即施工不合格。

## 面5 告警投递（先接，失败可见性先行）

- 代码位：替换 `handler.pseudo.js:119-124` 的 `alert()` 占位，
  实现为 `alertFn(env, payload)`；入口改走
  `alert-seam.mjs:47 guardWithAlert(env, startedAt, fn, alertFn)`
  或保留骨架入口 try/catch + `alertSafely`，二选一，
  不许两套包装并存。
- 实现形态：经 gw 总线调现行告警器官（含已有去重件），
  payload 恰三键 `kind="backup_sync_failed"` / `started_at` /
  `reason`（错误码），不含凭证值与包内容；器官入口函数名
  施工时核 gw 实物回填，不新开平行通道、不自造去重节律。
- 失败语义不变：投递抛错归 `alert_failed` 挂原始错误
  `suppressed`，原始错误同一对象重抛（`alert-seam.mjs:28-44`
  已绿 6/6，接线后对真投递面复跑）。
- 验收：注入必失败同步，告警面收到一条三键 payload 且
  reason 码对；注入告警面必失败，原始错误仍同一对象抛出；
  骨架 `alert_failed` 占位 grep 消失。
- 回滚：revert 单提交，`alert()` 恢复抛 `alert_failed` 占位。

## 面1 清单来源（与面2 同批）

- 代码位：`handler.pseudo.js:94-100` 改为注入实现——
  `readLatestPackageManifest(env, fetchManifest)`，
  解析语义复用 `manifest-seam.mjs:22 parseLatestPackageManifest`
  与 `:60` 注入壳，不重写解析。
- `fetchManifest(env)` 实现：`env.BACKUP_BUCKET.get(
  "NexusPrime/brain-cold-staging/latest-manifest.json")`
  读回 JSON 原样交缝内解析；对象不存在/读抛错返回空或抛错，
  缝内归 `manifest_unavailable`（保留 cause）；
  四键缺失/`completed=false`/缺 sha 缝内归
  `manifest_incomplete`。不猜最新包、不回落旧包、
  不列目录找包（清单是唯一真相，list 面不引入）。
- 验收：真中转清单与 12-23 包对平；变异两码各一必抛对码；
  `not_implemented_skeleton` 从缝1 消失；manifest 自测 11/11
  不回归。

## 面2 包体来源（与面1 同批）

- 代码位：`handler.pseudo.js:102-108` 改为
  `readPackageBody(env, latest.name, latest.bytes, fetchBody)`——
  注意骨架现调用 `:66` 未传 bytes，施工时必须补传清单
  bytes（`body-seam.mjs:118` 四参形态），三参不验长形态
  禁止用于正式接线。
- `fetchBody(env, name)` 实现：`env.BACKUP_BUCKET.get(
  "NexusPrime/brain-cold-staging/" + name)`，name 已过
  包名闸（`handler.pseudo.js:126-130`）；只读不改中转包；
  对象不存在/断流缝内归 `package_body_unavailable`（保留
  cause），收齐字节与清单不符归 `package_bytes_mismatch`
  写前停跑、冷存零写入。
- 验收：真拉 12-23 包实读 528,796B 对平；截断变异必抛
  mismatch 且假冷存计数证明零写入；body 自测 11/11 不回归。

## 面3 冷存绑定（保留域闸）

- 代码位：handler 侧已写死，无新代码——
  `handler.pseudo.js:53` head 幂等查、`:67-69` put 带
  `customMetadata.sha256`、`:72` head 回读；键
  `NexusPrime/brain-cold/<name>`（`:10 COLD_PREFIX`）。
  全程只 head/put/get 三法（get 供面1/2 中转读），
  无 delete/list 路径。
- 配置位：gw 侧登记 R2 绑定名 `BACKUP_BUCKET` 指向
  `nexuscloud`。登记属配置/凭证域：保留域点头后主席亲手
  或督导执行，子席只备本清单；改配置先确认生效层，
  改后回读实物，不以「已提交」为生效。
- 语义不变：sha 一致 `skipped_same_sha`、不一致
  `remote_sha_mismatch_no_overwrite` 绝不覆盖、回读不符
  `readback_sha_mismatch` 不记成功回执。
- 验收：`check_only_add.py` 对真 handler 干净（0 删除调用）；
  同包连跑两轮第二轮 skipped、远端对象数不变；
  回读 customMetadata.sha256 对平才记回执。
- 分离纪律：本面接通 ≠ 证#3 keep-2 过；删旧包永不进 handler。

## 面4 回执落点（最后闭环）

- 代码位：`handler.pseudo.js:110-117` 改为
  `writeReceipt(env, receiptObj, putReceipt)`，校验序列化
  复用 `receipt-seam.mjs:48 validateReceipt / :70 receiptKey /
  :75 serializeReceipt / :79` 注入壳；回执恰六键，
  多键拒绝不剥掉。
- `putReceipt(env, key, serialized)` 实现：
  `env.BACKUP_BUCKET.put("backup-sync-run-receipt/" + key,
  serialized)`——与冷存同绑定、前缀隔离、只增不删；
  键确定性 started_at+包名（`receipt-seam.mjs:32
  RECEIPT_PREFIX` 已定）；落写抛错缝内归
  `receipt_write_failed`，不假装整轮成功；不逐包写 D1。
- 可见性代价（裁定件已明说）：回执不在账本面，靠面5 告警
  + 日报汇总带回执摘要；`check_four_proofs.py` 翻证须适配
  读桶回读证据（施工项，不许为迁就脚本改落点）。
- 验收：真落点写一条回读六键逐字节对平；同轮重试同键
  同内容、不同轮键不同；receipt 自测 11/11 不回归。

## 施工顺序与总验收

1. 面0 出包链中转写入（回归出包本身）→ 面5 告警 →
   面1+2 来源同批 → 面3 绑定登记（保留域）→ 面4 回执。
   注：面1/2/4 代码可先落本地全绿，真读真写验收等面3
   绑定在位；绑定未登记前不冒充接通。
2. 每面接通跑该缝自测 + `chain-sim.mjs` 全链复跑
   （现 10/10）；五面全接后 `not_implemented_skeleton`
   与骨架 `alert_failed` 占位全仓 grep 为 0，
   `check_only_add.py` 对真 handler 干净。
3. 步1 总验收照 SYNC-APPROVAL：测试全绿 + handler 命中
   grep 由 0 变 ≥1，证据落档。之后才进步2 名称登记
   （主席亲手；A+A+A 新增凭证 0，名称清单只
   `BACKUP_BUCKET` 绑定一行 + 出包链复用核对结果）→
   步3 cron 错开 05:30（保留域）→ 步4 dry-run →
   步5 两回执（首跑+次日自动跑）翻证。
4. 单面接通、本地全绿、中转回读对平都不翻证；
   四证保持 0/4 直到步5 两回执齐 + 脚本自动翻牌。

## 回滚

任一面打红现行面：revert 该面单提交、注入点恢复抛
`not_implemented_skeleton`/`alert_failed` 占位；面0 回滚
只撤中转写入步，出包主链不受影响；cron 未接前无生产
影响；已写中转/冷存/回执对象只增不删，靠本地原件 sha
人工对平，删除仍走证#3 保留域。
