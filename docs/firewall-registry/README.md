# 防火墙登记册

> 掌舵人 2026-12-22 19:25 令：我们在哪里设置了防火墙都要记录好，不然到时不知道怎么回事。
> 本册是防火墙位置、作用、状态、验收的唯一登记。新增/修改/部署防火墙，必须同步更新本册；大脑文章待 embedding 恢复后由指挥官亲写回读，登记入脑前不冒充已入脑。

## 总口径

- 母体自带：防火墙 + 支付系统 + 总线系统 + 主大脑母舰 + 数据总线。
- 会员/套餐藏在母体里面，只拉一条线到母体驾驶舱；不把会员系统暴露到外面，防黑客攻击。
- 开关归会员件；总线不设数据开关，只验票、路由、审计。
- 当前真状态（2026-12-22 19:25 核）：下列新防火墙代码已入仓/本地提交，但母体与 gw 新版尚未部署，生产仍是旧版；`price=null`、`sellable=0`、真支付未开。

## 一、母体面（second-brain 仓）

| 位置 | 文件 | 做什么 | 提交 | 状态 |
|---|---|---|---|---|
| 母体全站安全头 | `src/lib/security-headers.ts`、`public/_headers`、`src/index.ts` 唯一出口 | CSP、X-Frame DENY、nosniff、Referrer no-referrer、Permissions 全关、HSTS（https） | `9b604ecf` | 已推仓，未部署；生产根页安全头仍缺 |
| 会员防火墙闸 | `src/lib/membership-firewall.ts` | 对外只放三条窄口：驾驶舱建购买意图、看本人会员状态、渠道签名 webhook；内部面 grant/admin/db/orders/direct_grant 通用 404，不泄存在性；客户端塞权益字段拒绝；探针路径 404；限流刹车（表有界，防 IP 喷洒涨内存）；body 上限按实际字节流测量，不信 content-length（chunked/无头不可绕）；intent 大小写路径同扫塞字段；塞字段扫描大小写/分隔符归一+无深度上限（深嵌套/改拼写不可绕）、含 user_id/workspace_id 身份绑定字段；intent body 严格白名单只许 `package_id` 一个字段（coupon/channel/discount/__proto__/未知字段拒绝不忽略，闸与路由双层）；content-type 精确匹配；会员前缀带边界不误伤兄弟路由；intent 按会话用户限流 10/分（IP 限流之外，防一账号多 IP 刷结账意图、NAT 连坐）；会员拒绝响应私有 no-store 且不带 CORS（共享 json 助手带 `Access-Control-Allow-Origin: *` 会让任意源读拒绝预言机）；intent 必须带与母体一致的 Origin（缺 Origin 不跳过跨源检查，浏览器 POST 必带、缺失即非驾驶舱调用，CSRF 头仅存在性不够） | `e2816f90`，挂入口 `852abd1d`，body 实测上限/限流有界 `66349645`，字节上限加固与 intent 白名单见本册同批提交 | 已推仓，未部署 |
| 会员三条窄口路由 | `src/lib/membership-routes-core.ts`、`src/routes/cockpit-auth.ts` | status 只回本人；intent 目录空/价 null/无渠道 503 fail-closed，不发权益；webhook 在会话门前但无签名/无验签器 fail-closed；env 渠道名白名单净化（未知/拼错渠道不反射 status、不建 intent，新增渠道须连同验签器登记入码）；apply/canUse 依赖抛错私有 no-store 503 fail-closed，不冒未兜底 500；目录价非正/NaN/Infinity 同价 null 一样 503 fail-closed，不建免费/荒谬结账意图；status 按会话用户限流 60/分（status 逐 feature 扇出 canUse 后端读，只靠 IP 刹车一账号换 IP 可无限刷权益后端/D1 读）、features 去重后扇出（配置重名不放大后端读）；status/intent 回查 users 行取有效会话（7 天会话快照不作数：冻结/移除账号 403 不读状态不建意图、被降级 admin 快照角色在 canUse 前失效，与取票面回查同口径，解析故障私有 503 fail-closed）；按人刹车在回查 users 行之前查（回查本身是 D1 读，刹车查在它之后等于那次读可被一会话换 IP 无限刷，key 用会话绑定 userId、角色/冻结仍以回查为准）；权益最新事件按 feature 在 SQL 内过滤只取最新 1 行（`src/lib/cockpit-ui-backends-batch10.ts` latestEntitlement，status 与取票亮灯同吃 can_use：旧版取跨 feature 最近 50 条再 JS 筛，有效 grant 被 50 条新事件挤出窗口静默失效、每 can_use 读 50 行；rowid 决胜同毫秒/时钟偏移排序，json_valid 守卫畸形 payload 不抛错） | `fd7b5588`，渠道白名单/依赖 fail-closed 见本册同批提交 | 已推仓，未部署 |
| Stripe webhook 验签 | `src/lib/stripe-webhook-verify.ts`、`src/env.ts` 的 `STRIPE_WEBHOOK_SECRET` 声明 | HMAC-SHA256、300 秒容忍、多密钥轮换、常时比较；无密钥/错签/过期全拒；验签在原始字节上做（解码字符串会让非法 UTF-8 塌缩碰撞，验后才 fatal 解码）；签名头 ≤1024 字符、v1 ≤8 防洪水耗 CPU | `cca99bea` | 已推仓，未注密钥，未部署；apply 未接，webhook 仍 503 |
| 驾驶舱登录面 | `src/lib/cockpit-gate-core.ts`、`src/routes/cockpit-auth.ts` | 登录 POST 必须同源 Origin + application/json（缺失/跨源/简单请求 text/plain 一律统一 invalid_token，防登录 CSRF 把攻击者会话种进受害者浏览器）；body 按实际字节流上限 4KB、严格单字段 `token` 白名单、token ≤512 字符（原版 `request.json()` 无上限读入、任意字段忽略，巨型 body/token 直达哈希与 D1 身份查询）；登录成功响应 private no-store；每 IP 10 次/10 分钟 KV 刹车不变；登出面同批：POST 必须同源 Origin（跨源简单请求登出 CSRF 拒 403、非 POST 405 不落资产面）、响应 private no-store | 见本册同批提交 | 已推仓，未部署 |
| 驾驶舱通用 API 面 | `src/lib/cockpit-ui-api-core.ts`、`src/routes/cockpit-auth.ts` | 通用 call 面可达改状态白名单方法（会员 set_entitlement/set_data_permission、erp advance 等），原版信 7 天会话快照（冻结账号/被降级 admin 快照角色可继续调，set_entitlement 只看快照 role）、POST 无 Origin/content-type 检查、body `request.json()` 无上限、未知字段忽略；现 call 必须同源 Origin + application/json（缺失/跨源/text/plain 403 不进后端）、body 按实际字节流上限 64KB、顶层严格白名单只许 column/method/args、args 须数组且 ≤16、响应 private no-store；路由层进通用 API 前回查 users 行取有效会话（冻结/移除 403、role 以库为准、解析故障 503 fail-closed，与取票/会员面同口径）；通用面按会话用户刹车 call 60/分、读（columns/panel）120/分双桶且刹车在回查 users 行之前查（status/intent/取票已有按人刹车、通用面原漏：一会话换 IP 无限调改状态白名单方法/刷读，每刷烧回查+后端 D1 读） | 见本册同批提交 | 已推仓，未部署 |
| 驾驶舱静态资产面 | `src/lib/cockpit-gate-core.ts`、`src/routes/cockpit-auth.ts` | admin 面按解码归一路径判定（资产层会解 %61/点段，原版原始拼写判定下 `/cockpit/%61dmin`、`/cockpit/x/../admin` 可绕 member 禁入；`administrator` 边界不误伤）；资产面只许 GET/HEAD（写方法穿过 API 面不带 body 转发资产层，405）；导航请求回查 users 行取有效会话（冻结/移除 403、被降级 admin 不再开 admin 页、解析故障 503 fail-closed，与数据面同口径；子资源无数据不烧 D1 读）；转发资产层剥 cookie/authorization（会话凭证不进静态层） | 见本册同批提交 | 已推仓，未部署 |
| OAuth 面（authorize 密码 + 动态注册 + token 换发） | `src/lib/oauth-firewall.ts`、`src/oauth/authorize.ts`、`src/oauth/register.ts`、`src/index.ts` | authorize 密码 POST 收 AUTH_TOKEN/任意成员令牌，原无刹车（驾驶舱登录面有每 IP 刹车、OAuth 密码面漏了：无限在线猜、每试烧 D1 身份查询）、formData 无上限读入；现每 IP 10/分刹车在 KV/D1 之前、body 按实际字节流上限 4KB、密码 ≤512 字符拒不截断；/oauth/register 未鉴权且每接受写一条永不过期 KV 客户端记录，原无刹车、body 无上限；现每 IP 10/分刹车在 KV 之前、body 上限 16KB 超限 413（读原请求不读 clone，tee 分支取消会挂）；/oauth/token 换码/刷新未鉴权（凭证在 body 里）原直达 provider 无刹车、body 无上限（无限猜码/刷新令牌/客户端密钥喷洒、每试烧 KV 查询）；现每 IP 30/分刹车在 KV 之前（合法换码一次、刷新小时级，NAT 多客户端留足余量）、body 按实际字节流上限 16KB 超限 413、字节保真重建（解码往返会把非法 UTF-8 塌缩、改掉被验的凭证）；拒绝面 private no-store、429 带 Retry-After、不带 CORS | 见本册同批提交 | 已推仓，未部署 |
| AUTH_TOKEN-only 面（revoke-all + migration） | `src/lib/http.ts`（`requireAuth`/`isAuthorized`）、`src/lib/membership-firewall.ts`（limiter `isBlocked` peek） | `POST /oauth/revoke-all`（断开全部 AI 工具）与 `/migration/*`（reembed/reset）只认部署级 AUTH_TOKEN，原无刹车（驾驶舱登录/OAuth authorize 密码面都有每 IP 刹车、唯独它漏：部署密码可无限在线猜）、`===` 非常时比较泄前缀长度、拒绝面带共享 CORS `*`；现每 IP 失败 10/分刹车（只数失败：migration reembed 是合法循环调用、成功永不计数；失败花完后正确令牌也等窗口，否则猜测从未被真正限住）、常时比较、拒绝面 private no-store 不带 CORS、429 带 Retry-After，401 仍 `invalid_token` 形状不变 | 见本册同批提交 | 已推仓，未部署 |
| MCP 静态令牌面 | `src/index.ts`（`resolveExternalToken`）、`src/lib/oauth-firewall.ts`、`src/lib/identity.ts`（`secretEquals`） | /mcp 静态 bearer 收 AUTH_TOKEN 或任意成员令牌，原是最后一个无刹车的密码面（驾驶舱登录/OAuth authorize/AUTH_TOKEN-only 面都有每 IP 刹车、唯独它漏：部署密码与成员令牌可无限在线猜、每试烧一次 D1 身份查询）、`===` 非常时比较；现每 IP 失败 30/分刹车（只数失败：正常 MCP 客户端高频调用永不计数；失败花完后正确令牌也等窗口，拒绝在 D1 之前）、常时比较（与 REST 身份层同吃 `secretEquals`）、令牌 ≤512 字符拒不查库；同批补 body 帽：/mcp 不经默认处理器、REST 写面 2MiB 帽盖不到它，provider 直达 apiHandler 无上限解析 JSON-RPC body（成员令牌可把任意大 body 灌进 isolate 内存、128KB 内容上限根本轮不到），现 POST body 按实际字节流上限 2MiB（与 REST 写面同帽、字节保真重建、超限 413 private no-store 不带 CORS；GET SSE/DELETE 会话面无 body 不帽） | 见本册同批提交 | 已推仓，未部署 |
| REST 身份面 | `src/lib/identity.ts`（`requireIdentity`/`requireAdmin`）、`src/lib/oauth-firewall.ts` | 全部 REST 路由（entries/capture/recall/admin 等）收 AUTH_TOKEN 或任意成员令牌，原是 MCP 静态令牌面上刹车后剩下的无刹车密码面（无限在线猜、每试烧 D1 身份查询+失败分类读、令牌长度无上限）、401 带共享 CORS `*` 任意源可读拒绝预言机（含 suspended/removed 分类）；现每 IP 失败 30/分刹车独立桶（只数失败、成功永不计数、无令牌请求不计数防 NAT 连坐；失败花完后正确令牌也等窗口，拒绝在 D1 之前）、令牌 ≤512 字符拒不查库、401/429 拒绝面 private no-store 不带 CORS、429 带 Retry-After，401 形状不变（REST/MCP 同吃 authFailureResponse 一并对齐） | 见本册同批提交 | 已推仓，未部署 |
| REST 写面 body 帽 | `src/lib/rest-body-cap.ts`、`src/routes/index.ts` 默认处理器 | 密码面全上刹车+body 帽后，requireIdentity 后的 REST 写路由（capture/append/update/chat/admin 等）仍 `request.json()` 无上限读入：成员令牌或未鉴权洪水可把任意大 body 灌进 isolate 内存、且先烧一次 D1 身份读，字段级上限（内容 ≤128KB）根本轮不到；现默认处理器路由前按实际字节流上限 2MiB（最大合法写是 /chat 带 5 篇全长记忆）、超限 413 private no-store 不带 CORS、字节保真重建；已有更紧帽的 /cockpit/*、/oauth/* 豁免；/mcp 不经默认处理器不在本帽内（已在 MCP 行单独上帽）；同批补 /import 专属帽：整文件重发分页契约不能吃 2MiB、但原豁免使它成为最后一个无上限写面（帽在身份解析之前，未鉴权洪水也可把任意大 body 灌进 isolate 内存与 JSON 解析器），现按实际字节流上限 32MiB（整脑导出宽余量、超限 413 private no-store 不带 CORS，更大恢复可拆多个 import 文件、按 id 插入跳过已存在） | 见本册同批提交 | 已推仓，未部署 |
| 昂贵全扫读面刹车 | `src/lib/expensive-read-firewall.ts`、`src/routes/entries.ts`、`src/routes/projects.ts`、`src/routes/admin.ts`、`src/routes/standing.ts`、`src/routes/recall.ts`、`src/routes/graph.ts`、`src/mcp/server.ts` | 密码面全上失败刹车、写面全上 body 帽后，已鉴权全扫读面仍无刹车：`GET /export` 三条无界 SELECT 整脑导出、`GET /tags?counts=1` 扫至多 5,000 行、`GET /projects?counts=1` 扫至多 5,000 行项目标记条目（同为 5,000 行扫描、上一批只刹了 tags 漏了 projects）、`GET /stats/graph` 边表全表分组扫描且 `?deep=1` 深审计再加四次全扫+逐边两次端点寻址（约 80 万边时约 500 万行访问＝D1 全日免费额度，路由注释明写手动审计勿轮询却无任何强制）、`GET /stats` 三次全库扫描（全库汇总聚合+两次 json_each 标签展开）再加至多十次 LIKE 探针（graph 面上一批已刹、stats 本面漏刹）、`GET /stats/recalled` 无 recall_count 索引两次作用域扫描（ORDER BY recall_count 全集排序+同集 SUM，路由注释只接受每开驾驶舱一次的成本却无任何强制，stats 面上一批已刹、recalled 本面漏刹）、`GET /stats/activity` 按 source×day 分组扫至多 365 天窗口内作用域全部条目（索引只定位工作区、窗口内每行仍逐行访问分组，stats/graph/recalled 兄弟面已刹、activity 本面漏刹；/stats/night 读 KV 廉价不刹）、`GET /standing` 以 `instr(lower(tags), …)` 找 standing:active（标签索引服务不了该谓词，LIMIT 前逐行访问作用域内全部条目，再批量读 standing KV 缓存，stats 家族上一批已刹、standing 本面漏刹）、`POST /chat` 每调用跑一次完整 LLM 推理（env.AI.run 流式、memories 由调用方自带，全扫读面逐个上刹后推理面漏刹，一成员令牌循环即以重连速率烧 Workers AI 额度）、`GET /recall` 每调用嵌查询向量+语义/关键词搜索+默认 LLM 合成（chat 上刹后同形推理面漏刹，一成员令牌循环烧 embedding/LLM 额度与 D1 读）、`GET /digest` 每调用跑 LLM 压缩且写合成条目、标记来源 rolled-up（带写的推理面漏刹）、`GET /graph` 无 seed 时全表扫描排序 edges（weight 无索引，LIMIT 只界返回行不界读行）再水合至多 1,500 节点（/stats/graph 直方图已刹、图视图本面漏刹）、admin 批量 AI 面（`POST /vectorize-pending`/`/classify-pending`/`/insights/accrue`、`GET /insights/dry-run`、`POST /jev/run` 每调用至多约 25 次模型调用——embedding/分类/配对推理/判决，图视图上刹后批量面漏刹，一 admin 令牌或失控 priming 脚本循环即以重连速率烧 embedding/LLM 额度）、`GET /extract/dry-run` 每调用至多 10 次 judgeCommitment LLM 判定（admin 批量五面上刹后同形第六面漏刹，轮换六面可放大额度）、MCP `recall` 工具每调用嵌查询向量+语义/关键词搜索（REST /recall 已刹、MCP 同形面漏刹，轮换两面可放大额度）、MCP `brief` 工具每调用跑来源/天/标签聚合加十余条作用域分节查询（会话开局调一次的工具、MCP recall 上刹后同面漏刹，一成员令牌循环烧 D1 读）、REST `GET /brief`（lean 与 full）跑同一简报计算（MCP brief 上刹后 REST 同形面漏刹，轮换两面可放大额度）、prompt capsule 两面（REST `/prompt-capsules/*` 与 MCP `get_prompt_capsule` 缓存命中只读一行 revision 加 KV 看似廉价，但调用方自选 project id 空结果永不缓存，循环任意 id 强制缓存未命中、每调用扫一遍工作区 capsule 标记候选行，brief 上刹后同面漏刹），一成员令牌循环调用即以重连速率烧 D1 读（生存线）、换 IP 不受 per-IP 失败刹车约束（每请求都鉴权成功）；现按身份（userId）刹车在扫描之前查（身份解析只是一次索引读、贵的是扫描）：export 10/分（显式备份动作、重试与多设备备份余量足）、tag-counts 60/分、project-counts 60/分（随驾驶舱导航刷新、余量宽，一次导航可合法同取两者）、graph-stats 直方图 60/分（随驾驶舱导航刷新）、graph-deep 深审计 10/分（手动显式动作同 export 口径）、stats 全库汇总 60/分（随驾驶舱导航刷新）、stats-recalled 60/分（随驾驶舱导航刷新）、stats-activity 60/分（随驾驶舱导航刷新）、standing 60/分（随驾驶舱导航刷新）、chat LLM 推理 30/分（真人对话节奏）、recall 语义+合成 60/分（驾驶舱/agent 常用，REST 与 MCP recall 共用一桶防轮换放大）、digest LLM 压缩 10/分（手动显式动作同 export 口径）、graph 图视图 60/分（随驾驶舱导航刷新）、admin 批量 AI 六面共享一桶 10/分（手动/priming 显式动作同 export 口径，合法 drain 循环受自身批量延迟所限、十批/分余量足；共享一桶防轮换六面放大额度）、brief 两面共享一桶 30/分（会话开局/压缩后调一次，同身份多 agent 并行余量足，共享防轮换 REST/MCP 放大额度）、prompt capsule 两面共享一桶 120/分（网关 ETag 复验稳定提示前缀余量宽，共享防轮换 REST/MCP 放大额度），十六桶互不消耗（admin 六面同桶、recall 两面同桶、capsule 两面同桶、brief 两面同桶）；project-counts 刹车在项目列表与 tally 扫描之前查（参数校验之后，坏参数不烧额度）；graph-deep 刹车在直方图扫描之前先查（被拒的深审计连直方图扫描都不烧、深审计不吃直方图额度）；stats-recalled 刹车在参数校验之后、扫描之前查（坏参数不烧额度）；stats-activity 刹车在参数校验之后、扫描之前查（坏参数不烧额度）；standing 刹车在参数校验之后、配置/缓存/扫描之前查（坏参数不烧额度）；chat 刹车在 body 校验之后、配置/AI 推理之前查（坏参数不烧额度）；recall 刹车在参数校验之后、搜索/合成之前查（坏参数不烧额度，项目/配置读仍在刹车前；MCP recall 同桶同序，拒绝回 rate-limited 错误文本）；digest 刹车在参数校验之后、项目解析/压缩之前查（坏参数不烧额度）；graph 刹车在参数校验之后、项目读/边表扫描之前查（坏参数不烧额度）；admin 批量刹车在鉴权之后、任何模型调用之前查（insights/extract 两 dry-run 在参数校验之后，坏参数不烧额度）；brief 刹车在参数校验之后、简报计算之前查（坏参数不烧额度，MCP 拒绝回 rate-limited 错误文本、REST 拒绝 429 private no-store）；capsule 刹车在参数校验之后、构建之前查（REST 坏 project id/方法/workspace 参数不烧额度，MCP 拒绝回 rate-limited 错误文本）；拒绝面 429 private no-store、Retry-After、不带 CORS；缓存词表 /tags 无 counts、普通 /projects 列表不刹车 | 见本册同批提交 | 已推仓，未部署 |
| 驾驶舱取票面 | `src/lib/panel-ticket-core.ts`、`public/js/panel-ticket-client.js` | 母体服务端签 5 分钟能力票，面板只拿短票；亮灯 = 会员开关 ∩ gw 角色，防假亮；取票回查 users 行，冻结/移除拒发、role 以库为准不信 7 天会话快照；取票按会话用户限流 30/分且刹车在回查 users 行之前查（status/intent 已有按人刹车、取票面原漏：一会话换 IP 无限重签，每签烧 users/workspace 回查+can_use 扇出 D1 读；合法面板约 4 分钟一签）；驾驶舱 jsonError 拒绝面 private no-store（原 no-cache，票面/会员拒绝不进任何缓存层）；取票 POST 必须同源 Origin + application/json 且 body 恰 `{}` 上限 1KB（原无 Origin/content-type 检查、body 不读：跨源简单请求骑会话 cookie 可铸票并烧回查/can_use 读，塞 caps/role 字段忽略；现检查在密钥/刹车/D1 之前，面板客户端同批改发 JSON `{}`） | `e81ee53c`、`27d9136b`、`6fecd5db` | 已推仓，未部署；`CAPABILITY_TICKET_SECRET` 未注入母体+gw |

## 二、总线面（octafuse-gateway 仓，分支 upgrade-2.23-20261218）

| 位置 | 文件 | 做什么 | 提交 | 状态 |
|---|---|---|---|---|
| gw proxy 安全头 | `packages/proxy/src/middleware/security-headers.ts` | API 默认 CSP `default-src 'none'`、frame-ancestors none、X-Frame DENY、nosniff、Referrer、Permissions、https HSTS；错误/404/CORS 预检同带；自设头不覆盖；101 不改头 | `684f8403` | 本地提交，未推仓，未部署；生产 gw 仍 `1dbea6a0` 版 |
| gw-admin 安全头 | `packages/admin/lib/security-headers.ts`、`packages/admin/worker.ts`、`packages/admin/next.config.mjs` | 后台 CSP、frame-ancestors none、X-Frame DENY、nosniff、Referrer、Permissions、https HSTS；剥 `x-powered-by` 框架指纹 | `cf58cc97` | 本地提交，未推仓，未部署；生产 admin 安全头仍缺 |
| gw 验票寿命天花板 | `packages/proxy/src/routes/engines.ts` | 票寿命 ≤10 分钟、恰两段、caps 类型/数量校验、未来 iat 拒、畸形票拒 | `61084a3a` | 本地提交，未推仓，未部署 |
| MCP 会员闸 | `packages/proxy/src/routes/engines.ts`、`mcp.ts` | MCP 面高级模块按会员开关闸，`MEMBERSHIP_GATE_MODE=off\|shadow\|enforce` 默认 off；enforce 无权益拒，team/admin 绕过 | 未提交（工作树） | 代码已测 28/28，未提交未部署；会员迁移后先 shadow 对账再 enforce |
| gw 票面工作区绑定 | `packages/proxy/src/routes/engines.ts` | 票面 `ws` 必须验 `sub` 是该工作区成员，非成员 403；semantic 按票面工作区收窄 | `9b6c6afd` | 本地提交，未推仓，未部署 |

## 三、还没设的（明标，不冒充）

- Cloudflare 边缘 WAF / HSTS / 限流规则：账号级设置，指挥官亲手，未设。
- `CAPABILITY_TICKET_SECRET`：母体+gw 同值注入，指挥官亲手，未注；票面未通前 API key/MCP 面不受影响。
- `STRIPE_WEBHOOK_SECRET` 与真支付：保留域，未注、未开；定价未定，目录空。
- 母体部署：须用 v3 个人部署模板填 DB/OAUTH_KV 两 ID 后 `sh deploy-personal.sh`，裸 `npm run deploy` 不许；未部署。
- gw 分支推仓：走 workflow 权限凭证，指挥官亲手；未推。

## 四、部署后验收（逐项打勾才算生效）

1. 母体根页/cockpit 五安全头齐全；取票客户端 200；未登录取票非 404。
2. 登录取票 200 → semantic 真调用带 execution.hash → locked 403 → 伪造/过期/长命票 401 → 他人工作区票 403。
3. 会员内部面 grant/admin/db/orders/direct_grant 外网仍通用 404；intent 未登录拒；webhook 无签名拒、无验签器 503。
4. gw `/health`、`/engines` 安全头齐全；gw-admin 引擎器官栏目安全头齐全、`x-powered-by` 消失、页面不破版。
5. 验收探针全过后，更新本册状态为已部署，并登记版本号与回滚点。

## 五、维护律

- 新增防火墙：先登记本册（位置/文件/作用/提交/状态），再施工；部署后回读生产并更新状态。
- 改防火墙：同批更新本册，不许代码与登记漂移。
- 本册与大脑正本对齐：embedding 恢复后指挥官亲写大脑文章并回读销书办。

## 六、文章归位（掌舵人 2026-12-22 19:26 问，指挥官裁）

- **另建一篇**《防火墙登记册》为脑内正本文章，不塞进现有文章全文。理由：防火墙横跨母体/会员/总线/后台三面，位置与状态会持续变，塞进任一现有文章都会臃肿且难找；独立正本一篇查全。
- 现有母体/会员/总线文章只加一行指针链接到《防火墙登记册》，不复制全文，防两处漂移。
- embedding 未恢复，脑写排队；恢复后指挥官亲写新文章、给现有文章加指针、D1 回读验收后才算入脑。本登记册先入仓为证据与草稿正本。
