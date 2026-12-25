# 八维判定 · 意义引擎第六十九源 data.govt.nz

- 判定：**待补**（官方门被 Incapsula 机器人墙拦，真条目 0，gw/阿拉丁送达亦待补）
- 官方门：data.govt.nz 官方 API 文档明示前缀 `https://catalogue.data.govt.nz/api/action` 返回 JSON、`package_search` 在 `/api/3/action/package_search`；本席描述性 UA 实查 package_search（/api/3 与 /api 两形）与 www 门均 HTTP 200 但回 Incapsula「Pardon Our Interruption」墙页（5996B，sha256 `462622eb…`）非 JSON，organization_list/status_show IncompleteRead/RemoteDisconnected。合法门纪律：不绕墙、不伪装浏览器身份、不换第三方镜像冒充官方门。
- 三角：官方文档门实查（文档 200 载明门址 × 五探针墙/断连 × 文本抓取无可读内容）×活源墙页原文×前六十八源基线（与 data.gov.au 503、datos.gob.es 900、OpenAlex/Semantic Scholar/GDELT 429 同制：零条目如实登记）。
- 缺信号：无真条目/total/组织数/licence 实数；墙只证明此出口此 UA 被拦，不证明源下线或 API 不存在（官方文档与第三方 MCP 清单均示 CKAN 面存在）。补路：换合规出口/官方认可的接入方式（如向门户申请 API 账号或白名单，属保留域只登记）后单发补抓；fetch_true.py 可复跑，JSON 到手自动解析真条目。
- 互补：补新西兰政府数据集总索引面（大洋洲目录面，与 data.gov.au 停机待补互为对照），dataset id/name 作对齐硬键、organization 作机构过滤键。
- 检索加强令对照（掌舵人 2026-12-25 11:35）：本格只是源登记一格，源数量≠检索能力；未接 gw/阿拉丁、未做跨源语义/实体/时间/地理检索与证据排序前，不冒充检索已强。
- 诚实边界：未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账。
