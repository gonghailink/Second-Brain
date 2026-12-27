# OAuth 追踪表（2026-12-27 S5）

代码 `liudi-oauth-track-s5-1227`。判定：唯一可签 `mcp:read`、白名单五件口径在仓内样机与本体注释面一致，未扩权；生产 gw 双闸未亲核，不冒充已上线。不自销账，待指挥官验收。

## 亲核真数
- begin ack 2026-12-27 09:48:55、taken 09:48:56 北京时间，真延迟 29.82 秒，latency_unknown=false，开工行 09:48:57。
- 仓头亲核：sb434 fetch 后 HEAD=origin/main=`05dfc3f2`，与派单仓头一致，工作树干净。triad all PASS；REFERENCE 24,699B 子弹头 grep=1。
- 样机仓内复跑：`node mesh/design/prototypes-20261227/scripts/oauth_proto.mjs --selftest` exit 0，`pass=38 fail=0 whitelist=5 scope=mcp:read advise=6/h,20/d tokenTrackDefault=off sellable=0`。
- 本体面 grep：`src/`+`public/` 内 `mcp:write|mcp:admin` 命中 0、`mcp:advise` 命中 0；`mcp:read` 在 cockpit-account-security-core / add-device-core 等注释与常量面（ADD_DEVICE_SCOPES 恰 ["mcp:read"]），无写 scope 签发面。

## 追踪表（定版口径承 James 2026-12-15）
| 件 | 口径 | 现状证据 | 状态 |
|---|---|---|---|
| 唯一可签 scope | 只签 `mcp:read`，其余全挡 fail-closed | 样机 ONLY_SCOPE + 签发/调用双闸 38/38 | 本地样机过，生产未亲核 |
| 白名单五件 | second-brain/recall、explore_memory、brief、exa/web_search_exa、firecrawl/firecrawl_search | WHITELIST 冻结五件，列表闸恰露五件 | 待指挥官验收 |
| 硬拒 scope | `mcp:write`/`mcp:admin` 签发与调用两面硬拒，混签亦拒 | 样机 HARD_DENIED_SCOPES；本体 grep 0 | 未扩权 |
| Gemini 发言权 | `mcp:advise` 单独面不混签，限速 6/小时、20/日，只许 OAuth 轨 | 样机 AdviseLimiter 自测过；本体 grep 0 | 未接生产 |
| Token 双轨 | 公共/开发者轨默认关，关时签发调用全拒 | tokenTrackDefault=off 自测过 | 未开轨 |
| 审计 scrub | 只带 tokenId/轨/scope/工具/判定，含凭证形态抛错拒写 | auditLine 自测过 | 本地样机 |
| 扩权门槛 | 扩白名单/开写 scope/开 Token 轨/钱相关配额须报 James | 本单未动 | 保留域未碰 |

## 下一步
指挥官验收样机并排格：生产 gw 双闸亲核路径（只读）、唯一操作人、入生产回读（签发拒写/admin、五件放行、非白名单拒、advise 限速）。扩权任何一件先报 James，不先施工。

## 边界
只读追踪+仓内复跑，未扩权、未新签/吊销令牌、未接生产 gw、未改本体、未部署、未收费、未推仓、未发信、未碰 D1/凭证、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。
