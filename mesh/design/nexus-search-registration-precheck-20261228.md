# nexus-search 注册核单准备（2026-12-28，S5 只读核单）

判定：**注册未做、不擅自注册**。本件只把核单清单备齐等指挥官核单；注册动作（建私仓/部署 Worker/写 gw 注册表/持密钥腿开通）全部未执行。sellable=0、charging=false、三锁 0/19 不变。不自销账，待主席/指挥官验收。

## 现状实数（只读亲核）
- 立项口径：掌舵人提议自建聚合搜索、指挥官裁定立项（2026-12-10 调研稿 `nexus-search-research-draft-2026-12-10.md`）；建成验收后注册进 gw MCP 注册表，全队共用一个搜索入口；私仓 `nexus-search`（gonghailink 名下、私有）施工窗才建。
- 本地无 `nexus-search` 仓目录（`~/workspace/repos/*search*` 0 件）；gw 仓 `packages/` 内 grep `nexus-search` 0 命中——**gw 注册表未注册**，与「只上链接层」口径一致。
- 样机在位：`mesh/design/prototypes-20261227/search-proto-20261227.md`，本地纯逻辑 18/18 过；国际六引擎登记（google/bing/duckduckgo/brave/exa/firecrawl）、国内引擎/域名硬拒、链接层/抓取层分离（`facade_ready=false`、抓取层拒 `fetch_layer_not_connected`）、去重排序、来源标签。未接总线、未部署、不真抓取。
- 搜索国际化定版（James 2026-12-13）：取消国内引擎站点，nexus-search 只用国际；样机已照此硬拒。

## 注册核单清单（指挥官核单逐项）
| # | 核单项 | 现状 | 缺什么 / 谁动 |
|---|---|---|---|
| 1 | 私仓建立 | 未建 | 指挥官核单后建 `gonghailink/nexus-search` 私有仓（首建属保留域，等核单） |
| 2 | 引擎名单定版 | 样机六件国际引擎 | 权重/名单定版待指挥官；国内硬拒名单 11 id + 9 域名已备 |
| 3 | 腿选型与许可 | 调研稿三档腿已列 | Exa/Firecrawl 付费腿预算归掌舵人；AGPL/GPL/CC BY-NC-SA 参考只学设计不搬代码，逐件核查 |
| 4 | 持密钥腿 | 未开通 | OpenAlex/Semantic Scholar/Google Books 等密钥属凭证保留域，核单后自签/自取，不进聊天文件 |
| 5 | Worker 部署 | 未部署 | 部署唯一操作人+窗口待指挥官裁；批准通道预检算卡，查配置变量段防冲走 |
| 6 | gw 注册表写入 | 0 命中未注册 | 注册表落点（gw `packages/core/src/mcp/` 一带）与工具命名 `search_<来源>` 待指挥官定版后写入 |
| 7 | 会员开关 | 未挂 | 挂总线受会员开关管辖，默认关 fail-closed；档位/开关名待指挥官 |
| 8 | 抓取层接通 | `facade_ready=false` | 翻转须实测证据（真抓取回读），不冒充已通 |
| 9 | 回读验收 | 未做 | 注册后回读：tools/list 在位、无票 401、链接层结果带来源标签、国内引擎整单拒实测 |
| 10 | 成本护栏 | 未设 | Exa $4–7/千次、Firecrawl credits 熔断与 CF 配额护栏，预算上限待掌舵人 |

## 关键路径
指挥官核单（1/2/6/7 定版）→ 建私仓 → 腿逐条建逐条测 → 部署窗口 → gw 注册写入 → 回读验收 → 抓取层实测翻转。任一步未核单不先行。

## 边界
只读核单：未注册、未建仓、未部署、未开通密钥、未真抓取、未收费；本件落 mesh/design 推仓回读，删除清单=0。
