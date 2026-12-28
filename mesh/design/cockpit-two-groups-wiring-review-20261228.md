# 驾驶舱两群接线复核（2026-12-28 夜 S1）

判定：待补——本地接线齐，生产回读欠。facade_ready=false、sellable=0 不变。

## 亲核实数（sb434 本地）
- 核：`internal-groups-gw-core.ts` 8,425B（真源 gw mesh 账本 mesh_read/mesh_publish，浏览器不见 gw 地址/token）、`internal-groups-route-core.ts` 9,968B、UI `public/js/internal-groups.js` 2,177B。
- 路由接线：`src/routes/cockpit-auth.ts:48-49` import、`:655-671` `/cockpit/api/groups/messages` 分发，限流+effectiveSession 重读（冻结账号 403、后端故障 503），list/send 均接 gw 核。
- 端点白名单：`cockpit-endpoint-guard-core.ts` ALLOWED_ENDPOINTS 含 `/cockpit/api/groups/messages`。
- UI：`public/index.html:1775` 内部两群面板（data-internal-only、public 不可见），日常群成员 掌舵人/指挥官/六弟/军师引擎，开发群 指挥官/六弟/军师引擎；默认只看、有情况才报、@成员才回话文案在位；发送无@前端拦截，POST 同源接口，失败明说未伪造已发。
- 渲染：internal-groups.js 同源 GET、去重、daily/dev 分流（group 字段优先、标题前缀次之、关键词兜底），失败诚实空。
- fail-closed：非 admin 403 internal_only 无标题、跨源 403、写面缺失/故障 503 groups_write_unavailable、读面故障 503 groups_backend_unavailable、无 token 核抛错转 503。
- 令牌面：`MESH_ANNOUNCE_TOKEN` 在 env.ts 声明为可选 secret，核内缺失即抛错；生产是否已配未回读（凭证保留域，不读值）。

## 欠项具名
1. 生产部署+回读：两群面未部署验证，无 token/非 admin/真消息三态生产回读欠。
2. 成员名单写死在 HTML，未接真源（成员变动须改页面）；军师引擎在名单内但 @回话按钮只有指挥官/六弟。
3. UI 分流关键词兜底（开发|交付|施工|代码|验收）可能误分日常消息，group 字段齐后应删兜底。
4. 只看默认/@回复为文案+前端闸，服务端只验 @格式（route 核），无成员级 @校验回读。
5. internal-groups 无专用 test 文件命中（grep *.test.ts 零），靠核内逻辑与路由闸，未跑专项测试不冒充绿。

## 下一步
部署窗口：配 token（保留域）→部署→三态回读（无票403/无token503/真消息200分流）→截图呈指挥官验收。未部署、未改代码。
硬闸：sellable=0、charging=false、三锁 0/19、facade_ready=false。
