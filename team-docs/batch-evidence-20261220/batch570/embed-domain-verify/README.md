# 代理商网站域名所有权验证（batch570，M17）

判定：**样机过**，测试 **15/15 过**（本席实跑；batch545 嵌入回归 15/15 不破），凭证扫描 0 命中（仅 stdlib `secrets` 模块名）。

承图纸 batch503 第 251 行口径「DNS TXT 或站点文件校验二选一，验证通过才备案 live；换域名重新验证+备案，旧嵌入全失效」，补 batch545 待补「域名所有权验证（DNS/文件校验）」。

## 实物

- `domain_verify.py` 11,298B（sha256 `31ffa35d…43e8b`）——import batch545 `AgentWebsiteEmbed` 真器官，备案/嵌入/结账不重写
- `test_domain_verify.py` 6,896B，15/15
- `sample-output.json` 331B（demo 真跑）

## 机制（单测守）

- **挑战令牌**：平台发令牌绑定 agent+domain+method，明文只回一次给代理商放置，台账只存 sha256 哈希；7 天过期作废、用后一次性作废（天数 `prototype_placeholder_pending_ruling`）。
- **DNS 法**：备案域名加 TXT `nexus-verify=<token>`，真解析器走 Cloudflare DoH JSON（本席实测 example.com TXT 活查回 `v=spf1 -all` 等两条），解析器可注入供测试。
- **文件法**：`https://<domain>/.well-known/nexus-verify.txt` 一行同格式；SSRF 闸——只许 https、终局主机必须等于备案域名（异主机跳转实测拒绝）、响应限 4KB。
- **防冒领**：一域名同时只绑一代理商，他人已验证域名新挑战直接拒绝；转让须平台圈解绑后重新验证+审核，代理商自解绑拒绝。
- **域名规范化**：小写/去尾点/IDN punycode，非法域名拒绝。
- **与 batch545 联动**：`VerifiedEmbedSite` 在 review 放行、make_embed、checkout 前查验证状态——未验证不 live（停 pending）、换域名新域未验证不 live 且旧嵌入已失效、过 30 天复检期降 `stale` 供数切断不静默续命（复检天数占位待定案）。
- 审计哈希链篡改可检；`bus_or_brain_access=false`、`price=null`。

## 待补

- 复检自动调度与 stale 联动下架接 batch545 takedown、真嵌入 JS/结账组件、页面抽查爬取、挑战/复检天数团队定案、零售价落点、支付接线（保留域）、脑内《数据炼金方式》登记待 embedding 恢复、施工时点保留域。未部署未接生产总线。
