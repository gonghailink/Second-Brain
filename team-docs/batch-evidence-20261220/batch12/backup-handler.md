# 备份 Handler 施工稿：`internal://brain-backup-drive-sync`

状态：施工稿，未部署、未登记 secret、未插 cron、未删任何包。  
依据：`backup-production-2026-12-20/PLAN.md` 2026-12-20 一手盘点；生成链每日北京 05:30 出包，R2 `NexusPrime/brain-cold/` 当时仅 2026-12-17 一包，落后 GitHub 2 天；gw 尚无 handler、secret 登记与 cron 行。

## 1. 目标与边界

把 GitHub `gonghailink/Second-Brain/backups/` 最新 2 个 `brain-YYYY-MM-DD.json.gpg` 幂等同步到 R2 网盘 `NexusPrime/brain-cold/`，上传后拉回验 sha256；只报 keep-2 待删清单，**永不自动删除**。不生成备份、不解密、不碰备份口令、不改 GitHub 包；真包解密复验是独立人工/夜巡流程。所有神经走 gw 总线，不新开平行通道；凭证值不进代码、文件、日志、信件。

## 2. 接口契约

- 注册名：`internal://brain-backup-drive-sync`，仅 gw cron 内部调用，POST，无外部入参；可选内部参数 `{dry_run:boolean=false, keep:2}`，`keep` 只许 2，防误改保留数。
- 成功返回：`{ok:true, dry_run, source_latest:[{name,size,sha256}], actions:[{name,action:"skip|upload|would_upload",remote_size,remote_sha256,verified}], delete_candidates:[name], started_at, finished_at}`。
- 失败返回非 2xx：`{ok:false, stage, code, message}`；message 只含阶段与公开文件名/大小，不含 token、签名 URL、请求头或上游原始响应。
- 同名同大小且拉回哈希一致才 `skip`；同名异哈希视为冲突，停止该包并报 `remote_conflict`，不覆盖、不删除，待指挥官裁。

## 3. 配置与 Secret（只登记名字）

| 名 | 用途 | 要求 |
|---|---|---|
| `BACKUP_GITHUB_REPO` | 源仓，固定 `gonghailink/Second-Brain` | 普通变量可 |
| `BACKUP_SOURCE_DIR` | `backups` | 普通变量可 |
| `BACKUP_REMOTE_DIR` | `NexusPrime/brain-cold` | 普通变量可 |
| GitHub 只读凭证 | 读 backups 目录与包内容 | 经 gw 已分钥匙/批准通道登记 secret；最小只读权限 |
| `nexuscloud-drive` 总线钥匙 | list/stat/upload/download | 走 gw 注册行；写权限单独档，不给 delete/share |

施工前先核真实生效层：proxy 环境 secret、gw 注册行、cron 行三处分别回读；写错层等于没写。网盘 25 工具全开须同批收紧：handler 只需 list/stat/upload/download，delete/share 不进白名单。

## 4. 执行流程

1. **取源清单**：经 GitHub API 读 `backups/`，只收正则 `^brain-\d{4}-\d{2}-\d{2}\.json\.gpg$`，按日期取最新 2 包；少于 2 包报 `source_insufficient`。记录 name、size、blob sha；下载后本地算 sha256，大小须与清单一致。
2. **新鲜度闸**：最新包日期应为当日或昨日（北京时区）；更旧报 `source_stale` 并失败退出，先查 05:30 Actions，不拿旧包冒充同步成功。
3. **远端对账**：总线 `nexuscloud-drive__list` 列 `NexusPrime/brain-cold/`；同名包再 stat。施工时先核 upload/download 实参 schema，禁止照草案字段盲传。
4. **逐包同步**：缺包才 upload（现包约 0.53MB，可 base64 内联；超过上游 inline 上限则停报 `pack_too_large`，另议分片，不截断）。dry-run 只列 `would_upload`。
5. **拉回验真**：每包 upload/skip 后都 download 拉回算 sha256，与源包逐字对版；不一致报 `verify_mismatch`，不删远端、不重试覆盖。
6. **keep-2 清单**：远端超出最新 2 包者列 `delete_candidates` 只报告；删除须指挥官另批、另行执行并留痕。
7. **落账**：结果写 cron 运行日志的结构化摘要（包名、大小、哈希前 12 位、动作、判定）；不写包内容与凭证。D1 只写 cron 既有日志行，不新增逐包表；上线前算读写预算，防备份活挤爆 D1 生存线。

## 5. 幂等、并发与重试

- 幂等键：`name+sha256`；同日重跑、cron 重触发结果不变，已对版包全 skip。
- 单飞锁：同一时刻只跑一例；并发触发第二例直接返回 `already_running`，不排队叠跑。
- 重试：仅网络/5xx 类瞬时错，指数退避最多 3 次；冲突、哈希不一致、源陈旧、权限错不重试，当场报卡点。
- 超时：单包下载/上传/拉回各设上限，总运行超时后失败退出；下轮靠幂等续跑，不留半成品标记。

## 6. Cron 挂载

handler 部署 + secret 登记回读后，才插 `cron_jobs` 行：`brain-backup-drive-sync`，`10 22 * * *` UTC（北京 06:10，出包后 40 分钟），target `internal://brain-backup-drive-sync`，POST，enabled=1。草案 SQL 见 `backup-production-2026-12-20/cron-mount.sql`；执行面走批准通道。回滚：`enabled=0` 停挂，handler 保留不删，远端包不动。

## 7. 测试清单（上线前全过）

1. 单元：文件名过滤、最新 2 包选取、陈旧闸、冲突判定、keep-2 清单、日志脱敏。
2. 假上游：缺包上传、已对版 skip、同名异哈希停报、拉回哈希不一致停报、dry-run 零写。
3. 幂等：连跑两次，第二次全 skip、远端零新增；并发两触发只一例执行。
4. 权限：无 delete/share 权限仍全流程绿；凭证缺失时明确报 stage，不垫话。
5. 生产验收五证：当日 Actions 包在位；网盘最新 2 包与 GitHub 哈希对版；cron enabled 且手动触发成功行；真包解密 entries 实数+抽查（独立流程）；登记正本回读。缺一不销账。

## 8. 施工序

1. 核 nexuscloud-drive upload/download schema 与 proxy internal handler 注册方式（查实物，不猜）。
2. 写 handler + 单元/假上游测试，本地全绿。
3. 经批准通道登记 secret 并回读生效层；收紧网盘工具白名单。
4. 部署 proxy，dry-run 手动触发对账。
5. 正式手动触发一次，拉回哈希对版；再插 cron 行并回读。
6. 次日 06:10 观察自动跑与日志；登记《数据源总台账》备份节 + MAINTENANCE_LOG，回读字数入销账信。

判定：**待补**——稿成，handler/secret/cron/真包解密四件未落地，不称自动同步已通。
