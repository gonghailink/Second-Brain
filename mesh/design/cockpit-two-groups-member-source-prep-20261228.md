# 驾驶舱两群成员真源接线准备（2026-12-28 夜 S1）

判定：待补——准备可施工，未施工。承两群接线复核欠项2（成员名单写死 HTML）。
facade_ready=false、sellable=0、charging=false、三锁 0/19 不变。

## 现状亲核（sb434 本地，2026-12-28 23:19 CST）
- 写死三处：`public/index.html:1778` 日常群成员 4（掌舵人/指挥官/六弟/军师引擎）、`:1780` 开发群成员 3（指挥官/六弟/军师引擎）、`:1784-1789` @按钮每群仅 2（指挥官/六弟）。
- 不一致具名：军师引擎在两群名单内但无 @按钮；掌舵人在日常群名单内无 @按钮（主持只看，是否可@未定版）。
- 服务端不验成员：`internal-groups-route-core.ts:150-152` 只验 `@\S+\s+` 格式，@不存在的人也放行 publish。
- UI 渲染件 `public/js/internal-groups.js` 2,177B 只拉消息，不拉成员；成员面零接口。
- 现成真源不适用：`/team/roster`、`/team/members`（team-admin.ts）是用户 workspace 成员（users/memberships 表），不是团队席位（指挥官/六弟/军师引擎），混用会把用户名单漏进内部群面，禁用。
- gw mesh 账本 `from_member` 只能证「说过话的人」，沉默成员/引擎缺席，不能当成员真源（缺信号≠不在群）。

## 真源三路（推荐 A）
- A 仓内席位登记正本（推荐先行）：`config/internal-groups-members.json` 单一正本，构建/路由同读；成员变动改一处，UI 名单、@按钮、服务端校验三面同源。零新表、零新服务。
- B gw 总线席位登记接口（后续）：总线挂席位器官，驾驶舱同源代理读；A 转回退。须 gw 侧先有登记面，现无，不阻塞 A。
- C D1 新表（不推荐）：内部两群成员个位数，建表+迁移+管理面过重，且与「内部少设权限」相悖。

## 契约钉死（A 路）
- 正本 schema：`{groups:{daily|dev:{members:[{id,label,role,mentionable,reply_policy}]}}}`；id 稳定英文（james/commander/liudi/junshi），label 中文显示，mentionable 布尔，reply_policy=on_mention|view_only。
- 新同源接口 `GET /cockpit/api/groups/members`：只回两群成员契约，不回 gw 地址/token；非 admin 403 internal_only（照 messages 面闸），正本缺失/校验不过 503 groups_members_unavailable，fail-closed 不回写死名单冒充真源。
- 端点白名单：`cockpit-endpoint-guard-core.ts` ALLOWED_ENDPOINTS 增该路径，与 messages 面同轮。
- UI：删 HTML 写死 `<li>` 与 @按钮，internal-groups.js 拉 members 渲染名单+按 mentionable 生成 @按钮；拉取失败诚实空+明说成员面未接通，不伪造名单。
- 服务端：route 核 publish 前按 group 查正本验 mention ∈ mentionable 成员 label/id，不在册 400 mention_not_member 具名；格式闸保留。
- 军师/掌舵人 mentionable 定版待指挥官：未定前正本照现状（指挥官/六弟 true，军师/掌舵人 false）不擅自开通@回话。

## 施工顺序+验收数
1. 正本落仓+schema 校验核（重复 id/未知 group/空成员 fail-closed）→ 2. members 接口+白名单 → 3. UI 删写死改拉真源 → 4. route 成员校验 → 5. 测试 → 6. 推仓回读 → 7. 部署窗口三态回读（非 admin 403/正本故障 503/真成员 200 名单对版）呈指挥官验收。
- 验收：HTML 写死成员名 grep=0（正本外）；日常 4/开发 3 名单与正本逐件对版；@按钮数=mentionable 数；@不在册 400、@在册 200（本地核）；members 故障 UI 诚实空不显旧名单；专项 test 新增（现 internal-groups 零 test 文件）覆盖 schema/接口闸/成员校验/UI 渲染四面。
- 回滚：单提交整退回写死版，消息面不受影响。

## 卡点具名
- 军师引擎、掌舵人 mentionable 与 reply_policy 待指挥官定版；B 路 gw 登记面未建不阻塞 A。
- 生产部署+token 配齐属保留域/部署窗口，未部署不冒充已通。
硬闸：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、facade_ready=false。
