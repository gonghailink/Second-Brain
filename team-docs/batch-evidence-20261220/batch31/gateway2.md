# 网关备份二：gw D1 导出脚本规格与首包验收（2026-12-20）

状态：施工规格，未执行导出、未读生产行、未碰任何凭证值、未部署。
承接：`batch30/gateway1.md`（盘点+设计）；本件把「导出脚本+首包+恢复演练」拆成可施工规格。gw 存在本身为对外商业秘密，备份包同级保密，只进私仓/R2 冷存。

## 1. 一手实查（本地迁移文件，2026-12-20）

- 迁移文件 46 个（`gw-build/packages/core/migrations-d1/`，最高 `0046_minimax_image_legacy_operation.sql`），`CREATE TABLE` 去重 38 张表。
- **纠正第一件一处假设**：并非所有令牌只存哈希。迁移原文可见 `api_keys.api_key TEXT NOT NULL`、`provider_api_keys.api_key TEXT NOT NULL` 两列为明文钥匙列。推论：整表原样导出 = 把上游钥匙与用户钥匙打包外带，**禁止**。导出必须逐列脱敏（见 §3），包内零明文的验收闸因此是硬闸不是抽查项。
- 生产表清单/行数未一手实查（本件只查本地迁移）；施工第一步先对生产 `sqlite_master` 与本表清单对版，差表停报不导。

## 2. 表分级（38 张，按迁移清单）

| 级 | 表 | 处置 |
|---|---|---|
| A 注册表全备 | providers、models、model_routes、model_surfaces、model_tags、route_pools、mcp_servers、mcp_server_items、system_config、cron_jobs、users、admin_users、admin_roles、admin_role_permissions、oauth_apps、oauth_clients、mesh_threads | 逐行导出；敏感列按 §3 脱敏 |
| B 钥匙表脱敏备 | api_keys、provider_api_keys、admin_api_keys、mesh_seat_credentials、oauth_access_tokens | 只备元数据（id/归属/状态/限额/指纹），钥匙列替换为 `REDACTED`+指纹；恢复后全量重铸 |
| C 状态表只备结构 | admin_sessions、oauth_authorization_requests、mesh_presence、route_pool_sticky_bindings | 不备行（会话/黏性态可重建），manifest 登记表名与行数 |
| D 日志/事件不备行 | api_key_request_logs、cron_run_logs、user_audit_logs、admin_rbac_audit、admin_rbac_revision、mesh_events、mesh_docs、mesh_doc_receipts、mesh_event_status | 只备结构+行数；mesh 事件以 GitHub 账本为备份（178 信零丢失已对账），日志防包膨胀与 D1 读预算 |
| E 迁移中间表 | model_routes__kind、providers__kind、route_pool_sticky_bindings__kind | 不备，manifest 登记存在即可（迁移重跑自生） |

A17+B5+C4+D9+E3=38，与迁移清单对平。生产若有清单外表（如 FTS 虚表、d1_migrations），归 D 级只登记，虚表跳过（wrangler export 拒导先例）。

## 3. 脱敏规则（逐列，写死在脚本不靠人工）

1. 列名命中 `api_key|token|secret|password|credential|private`（大小写不敏感）→ 值替换 `REDACTED`，另加 `<col>_fingerprint`=sha256 前 12 位，供恢复对账认领。
2. `system_config` 值列逐键审：键名命中上式同脱敏；其余原样（配置是恢复主体）。
3. 脱敏后自检：对导出 JSON 全文跑高熵串扫描（长 base64/hex 串、已知钥匙前缀形态），命中即整包作废停报，不许「先上传再修」。
4. 脚本日志只打表名/行数/字节，永不打行内容。

## 4. 导出脚本规格（`gw-export.mjs`，施工件）

- 通道：D1 HTTP API 逐表 `SELECT`（FTS 虚表跳过先例）；凭证经 gw 总线已分钥匙/批准通道注入进程，不落文件、不进参数、不打日志。所有神经走总线，不新开平行通道。
- 分页：按主键 `LIMIT/OFFSET` 或游标分批（单批 ≤1000 行），A/B 级表逐批脱敏后落临时 JSONL；读量计入当日哨兵读数，D1 读超 70% 档当日跳过报偏差（生存线优先）。
- manifest：生成时间（北京）、迁移最高号、生产 version id、仓 commit、逐表 {级、行数、脱敏列数、sha256}、包总 sha256；任一 A 级表行数为 0 或较上包 ±50% 突变 → 停报不封包（防空库冒充）。
- 封包：`gw-YYYY-MM-DD.json.gpg`，与大脑包同加密形态；上传 R2 `NexusPrime/brain-cold/gw-cold/`，拉回验 sha256 对版；keep 最新 2 包，旧包只报待删永不自动删（删除保留域）。
- 幂等：同日重跑同名包哈希一致则 skip，异哈希停报不覆盖；单飞锁防并发叠跑。
- 节律：每日北京 06:20（错开 05:30 大脑出包、06:10 同步），handler+cron 行挂载前先手动首包；cron 行回读后才称自动。

## 5. 首包与恢复演练验收（五证，缺一不销账）

- [ ] 首包在 R2 `gw-cold/`，字节+sha256 拉回对平，manifest 38 表齐（备/不备分级标注）
- [ ] 包内零明文：脱敏自检扫描报告+人工抽查 B 级五表，`api_keys/provider_api_keys` 钥匙列全 `REDACTED`
- [ ] 隔离恢复演练：新 D1 跑迁移至 0046→灌 A 级+ B 级元数据→注册表/cron/路由三回读对版，行数对 manifest
- [ ] 重铸清单齐：B 级五表逐行认领表（指纹→归属→重铸责任席），演练中模拟重铸一枚回读
- [ ] 登记《数据源总台账》备份节+维护日志，回读字数入销账；每日节律挂载或手动节律登记在册

## 6. 待补/保留

- 生产表清单与行数、system_config 键清单、admin_api_keys/mesh_seat_credentials/oauth_access_tokens 三表列名未一手实查，施工前对表，脱敏列清单以实查为准补全。
- secret 重登记与钥匙重铸属凭证亲手件，指挥官执行不派单；旧包删除、spending limit 属掌舵人保留域。
- 判定：**待补**——规格过（分级与脱敏纠正第一件假设），脚本/首包/演练未落地，不称网关已备份。
