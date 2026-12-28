# 驾驶舱两群成员正本施工准备（2026-12-28 夜 S1）

判定：待补——施工图备齐，未施工。承成员真源准备件（commit 2de94847）A 路。
facade_ready=false、sellable=0、charging=false、三锁 0/19 不变。

## 施工前亲核（sb434 本地 23:20 CST）
- `config/` 目录不存在，正本文件未落；仓内无 resolveJsonModule 命中，JSON import 路径未证实——正本形态二选一须施工首步实测（见下）。
- route 核 `internal-groups-route-core.ts`：`INTERNAL_GROUPS_MESSAGES_PATH` 常量在位；publish 校验序为 bad_json→group/body→`@(\S+)\s+` 格式（mention_required）→sendMessage 缺失 503，无成员校验插入点现成位置在 mention 格式闸后、sendMessage 前。
- 端点白名单 `cockpit-endpoint-guard-core.ts:11` ALLOWED_ENDPOINTS 含 messages 路径，members 路径未加；动态尾规则（:63 前缀+`/`）意味着 `/cockpit/api/groups/messages/...` 已放行，members 不在其前缀下，必须显式加行。
- UI `public/js/internal-groups.js` 2,177B 只拉 messages；HTML 写死成员三处（日常 4/开发 3/@按钮 2+2）承前件亲核。

## 正本形态（施工首步实测后定，不预断）
- 首选 TS 正本 `src/lib/internal-groups-members-core.ts`：成员表以 `as const` 冻结导出，零 JSON import 风险、与现有 *-core.ts 同族、校验核同文件。代价：改成员须改代码推仓（内部个位数成员，可接受）。
- 备选 `config/internal-groups-members.json`：须先实测构建链 JSON import + 部署打包是否带入；测不过不硬上。
- 两形态契约一致：`{daily:[...],dev:[...]}`，成员 `{id,label,role,mentionable,reply_policy}`；id=james/commander/liudi/junshi，label=掌舵人/指挥官/六弟/军师引擎；mentionable 现状 commander/liudi=true、james/junshi=false（定版待指挥官，不擅自开通）；reply_policy：james=view_only，其余 on_mention。
- 日常群 4 人、开发群 3 人（无 james），与 HTML 现状逐件对版，施工不增删成员。

## 校验核规格（同文件纯函数）
- `validateInternalGroupsMembers(input)`：未知 group 键、空成员数组、重复 id（同群内）、id 非 `^[a-z][a-z0-9-]*$`、label 空/超 32 字、mentionable 非 boolean、reply_policy 非枚举、view_only 且 mentionable=true 自相矛盾——任一命中 fail-closed 具名 defect，不回部分名单。
- `mentionableLabels(group)` / `isMentionableMember(group, mention)`：mention 匹配 label 或 id 均可（UI 发 label，API 容 id），大小写敏感不模糊。
- sellable/purchasable 不进正本（与售卖面无关，防混面）。

## 接线四步（单提交可整退）
1. 正本+校验核+专项 test（现 internal-groups 零 test）：schema 正/负例、mention 判定、view_only 矛盾拒。
2. members 接口：route 核增 `INTERNAL_GROUPS_MEMBERS_PATH=/cockpit/api/groups/members`，GET only（非 GET 405），照 messages 面 admin 闸（非 admin 403 internal_only 无名单），正本校验不过 503 groups_members_unavailable；白名单 ALLOWED_ENDPOINTS 加行同提交。
3. UI：internal-groups.js 拉 members 渲染名单+mentionable 生成 @按钮，删 HTML 写死 `<li>`/@按钮三处；拉取失败诚实空+明说成员面未接通，不回退写死名单。
4. 服务端成员校验：publish 格式闸后查 `isMentionableMember`，不在册/不可@ 400 mention_not_member 具名（不区分「不存在」与「不可@」，防枚举内部席位）；在册照旧 publish。

## 验收数（施工轮逐项实跑）
- test 全绿：schema 负例 ≥6、members 接口三态（非 admin 403/正本故障 503/真名单 200 日常4开发3）、@不在册 400、@军师引擎（mentionable=false）400、@指挥官 200 本地核、UI 渲染 @按钮数=mentionable 数（每群 2）。
- grep：HTML 写死成员名（掌舵人/指挥官/六弟/军师引擎作 `<li>`/按钮文案）=0，正本外无第二份名单。
- 推仓回读同号、零删除（HTML 删写死行除外，diff 具名）；部署三态回读另等窗口，未部署不冒充已通。
- 回滚：整提交 revert 回写死版，messages 面不受影响。

## 卡点具名
- james/junshi mentionable 与 reply_policy 定版待指挥官；未定前照现状 false/view_only 施工，不阻塞。
- JSON vs TS 正本形态施工首步实测构建链后定；生产部署/token 属保留域/部署窗口。
硬闸：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、facade_ready=false。
