# 任务路由补丁副本（2026-12-27）

判定：任务接口入路由补丁副本实测 12/12 过；本体未改、真数未翻，sellable=0、charging=false。

- 开关账 begin ack 2026-12-27 13:58:53、taken 13:58:55 北京时间，延迟 26.71 秒，ledger_start 13:58:57 两行齐；交付行未投不冒充。
- 现状亲核（仓头 d467603a）：前端 `membership-task-center.js` 读 `/api/membership/tasks`，后端会员窄路只有 status/intent/webhook 三路且前缀是 `/cockpit/api/membership/`——路径对不上、路由不存在，任务中心永远诚实空。
- 补丁副本 `/tmp/task-route` 三处：①防火墙 `MEMBERSHIP_ROUTES` 加第四窄路 GET `/cockpit/api/membership/tasks`（kind=tasks、无会话 401、跨源 403、POST 404 不漏结构）；②路由核 `handleMembershipSessionRoute` 加 isTasks 面——每用户 60/分刹车在账号行重读前、冻结账号 403、会员开关 `task_center` 关则 locked 空列表不漏标题、开则 `listTasks(effective)` 只读自己任务、未接 listTasks 诚实空、后端故障 503 fail-closed；③前端 fetch 改同源正确路径 `/cockpit/api/membership/tasks`。
- 副本实测 12/12：路由表 4 路、防火墙放行/无会话/POST/跨源、开关关 locked 空、开关开自己任务、未接诚实空、故障 503、冻结 403、限流 429、未知路 null；前端 node --check 过。
- 补丁 `scripts/task_route.patch` 4,430B sha256 `885895aa…0828`；干净副本 git apply 后三文件与补丁副本逐字节 cmp 一致。
- 本体三文件哈希前后一致未动（firewall fa3b804c…、routes-core f466f900…、task-center e8950f72…）。

缺口谁动：唯一操作人套补丁入本体→typecheck/会员路由测试→membershipDeps 接 listTasks 真源（自己任务、会话作用域）→部署后真任务回读+截图才销账；掌舵人不用动手。

边界：只补丁副本实测+落件，未改本体，未部署收费，未推仓发信，未碰生产/D1/凭证，未删件。请主席整批推仓。
