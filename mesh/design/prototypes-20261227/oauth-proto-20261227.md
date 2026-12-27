# OAuth 白名单样机（2026-12-27 S5）

代码 `liudi-oauth-proto-s5-1227`。判定：本地样机建成并亲跑自测 38/38 过；未接生产 gw、未新签/吊销真令牌、未部署、未收费 sellable=0、charging=false。不自销账，待指挥官验收。

## 定版口径（承 James 2026-12-15 + oauth-scope 骨架）
- OAuth 为母舰/驾驶舱主要方式，Token 给公共/开发者用户，双轨并存、OAuth 优先；Gemini 只能标准 OAuth 接入、在 Gemini APP 内接我们的 MCP，不用 Key 对接 APP。
- 工具级 scope 只读起步：唯一可签 `mcp:read`，白名单五件，其余全挡；`mcp:write`/`mcp:admin` 签发与调用两面硬拒；护栏缺一不开，钱相关配额与写权限门槛须报 James。
- `mcp:advise` 为 Gemini 发言权单独面，不混签只读白名单，限速 6/小时、20/日。
- Token 双轨默认关：开关未开时 token 轨签发与调用一律拒（fail-closed），开轨须配置显式打开。
- 凭证值永不进聊天/文件/日志；审计只带 tokenId/轨/scope/工具/判定，序列化含凭证形态即抛错拒写。用户 AI 权限=用户本人同一会员开关，OAuth 只是接口面；军师 API 永不外卖。

## 白名单五件（唯一可签 mcp:read）
second-brain/recall、second-brain/explore_memory、second-brain/brief、exa/web_search_exa、firecrawl/firecrawl_search。

## 样机面（wiki/scripts/oauth_proto.mjs，11,041B，sha256 `2650d6af…9a0`）
- `canIssue` 签发闸：write/admin 硬拒（混签亦拒）、未知轨拒、token 轨默认关拒、scope 恰一且只认 mcp:read 或 mcp:advise、advise 只许 OAuth 轨。
- `canCall` 调用闸（第二闸）：硬拒 scope、吊销拒、过期拒、token 轨关拒、advise 面不达只读工具、非白名单拒；五件放行。
- `visibleTools` 列表闸：活只读令牌恰露五件，advise/token 轨关露空表。双闸缺一不开。
- `AdviseLimiter`：滑动窗 6/小时、20/日，超限拒且不记账，窗过恢复；read scope/Token 轨/吊销/过期全拒。
- `auditLine`：审计序列化硬 scrub，含 oat_/sk-/Bearer 形态抛错。

## 亲跑真数
- begin ack 2026-12-27 08:19:58、taken 08:20:00 北京时间，真延迟 36.21 秒，latency_unknown=false，开工行 08:20:02；sb434 fetch 后 HEAD=origin/main=`dac4c540` 脏 0，与派单仓头一致。
- `node --check` 过；`node scripts/oauth_proto.mjs --selftest` exit 0：`selftest ok pass=38 fail=0 whitelist=5 scope=mcp:read advise=6/h,20/d tokenTrackDefault=off sellable=0`。覆盖签发 11、调用 16（五件放行+写面/未知/硬拒/advise 串面/吊销/过期/token 轨开关）、列表 3、advise 限速 6（6 过第 7 拒小时窗、日帽 20、窗过恢复）、审计 2。
- 旁证 triad all PASS；REFERENCE 24,699B 子弹头 grep 1（canonical 已推 f542821，09:00 窗验根治）。

## 边界
只做本地纯逻辑样机，未接生产 gw、未改仓内本体、未新签/吊销令牌、未部署、未上线、未收费、未推仓、未发信、未碰 D1/凭证、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0，embedding 仍 DEGRADED。扩白名单/开写 scope/开 Token 轨属方向与钱相关门槛，须报 James；入生产须指挥官排格点名唯一操作人。
