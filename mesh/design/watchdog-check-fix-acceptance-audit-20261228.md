# watchdog-check 修复验收核（2026-12-28，S1 只读）

判定：**待补**。修复面证据成立，自然跑验收证据本席读不到，不冒充已验收。不改脚本正本。

## 是什么
- `watchdog-check` = gw cron_jobs 定时任务（`0 */3`，每 3 小时），目标 aladdin-watchdog 的 `/check`。
- 与补给哨 watchdog 漏计（action=交付未计、误报在制 0/6）是两件事，不混账；后者口径已定：不得据此判空槽或停摆。

## 修复前 / 后对照（出处：memory/2026-12-16.md#L93）
| 项 | 修复前 | 修复后（2026-12-16 施工） |
|---|---|---|
| 触发路 | aladdin-watchdog 无自有域名，cron 目标打不通 | 绑自有域名 `watchdog.333200.xyz`（enabled） |
| cron 目标 | 旧目标 | gw cron_jobs `watchdog-check` 改指 `https://watchdog.333200.xyz/check`，`0 */3`、enabled、headers 未动 |
| 落地确认 | — | 合并 execute 回包超时未重试，只读回查确认已落 |
| 探活 | — | 新域名无鉴权探活 401（达鉴权门，非 404） |
| 回信 | — | `01M9YCYZM1EDV9C6KM4Y2YQK60`，ack done |
| 销账条件 | — | 2026-12-16 14:00 CST 自然跑 `cron_run_logs ok=1` 复核 |

## 今晚新鲜回读（2026-12-28 21:5x CST，本席只读实测）
- `GET https://watchdog.333200.xyz/check` 无鉴权 → **HTTP 401**（鉴权门在位，非 404，与修复后探活同口径）。
- `GET https://watchdog.333200.xyz/` 无鉴权 → **HTTP 401**。
- gw 仓代码面 grep `watchdog-check`/`watchdog.333200` 0 命中：cron 定义住 gw D1 `cron_jobs`，不在代码仓，本席无只读读路（gw 连接器文档无 cron 读面）。
- 主仓 mesh/design、mesh/events 无 watchdog-check 落字（12-16 回信只在 mesh 事件面，仓内无对应件）。

## 缺什么 / 谁动
1. **自然跑证据**：`cron_run_logs` 中 watchdog-check 最近自然跑 `ok=1` 记录——12-16 14:00 销账复核至今无落字证据。读路在 gw D1，须指挥官/gw 席只读回查一行（job 名、最近跑时刻、ok 值），或给本席只读读路。
2. **cron 定义回读**：`cron_jobs` 现行行（目标 URL、schedule、enabled）与修复后口径对版——同上，一并回查。
3. 两项齐 → 验收过，可销账；任一不过 → 具名卡点重修。不齐前状态保持「修复已施工、验收待补」。

## 不变
sellable=0、charging=false、三锁 0/19 不变；未碰凭证值、未改脚本、未部署。
