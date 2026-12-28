# 许可 openalex 三证据核查（S6夜线补位，2026-12-28）

判定：**不过/待补——三证据 0/3 落卡，openalex 维持 `hold_evidence_missing`，不随 A7 生效。** 本席亲读远端 main `77633b85` 真卡与读卡器原文核查，未改卡、未落证据、未签批、未首抓、未注册。待主席验收，不自销账。`sellable=0`、`charging=false`、`price=null`、`purchasable=false`、三锁 0/19、商用双过 0 不变；签批生效≠可售≠点火。

## 亲核实物（远端原文，不采信自报）

- 真卡 `executor/semantic/openalex-catalogue-card.json`（blob `2fa51d63`，755B）：`source_id=openalex-api`，`licence="OpenAlex data CC0 per source docs; per-work licence still to verify on fetch"`，`evidence=[]`，`entries_fetched=0`，`attempt_result="HTTP 429 rate limited on first fetch attempt; hard stop, no retry in this task"`（2026-12-25），无 `licence_evidence` 子对象，`sellable=0`、`price=null`、`deployed=false`。
- 判定正本 `mesh/design/prototypes-20261227/licence13-sign-20261227.md`（blob `d457523d`）：openalex-api = CC0（元数据），签前证据 `card_note_updated、fetch_evidence、fulltext_split_declared`，义务「全文逐件许可分流（NC/ND/SA/bronze 停）；一应用一钥匙不 pooling；卡注过期须更新、抓取证据另补」。
- A8 复核（`licence13-a8-review-20261228.md`）：附条件可签、风险中（A 组最高），三证据先落卡、未齐不生效；CMD20261228036 只签 A7，openalex hold 不随组。

## 三证据逐项核

| # | 证据 | 现状亲核 | 缺什么 | 谁动 |
|---|---|---|---|---|
| 1 | `card_note_updated` | 卡注仍是旧注「per-work licence still to verify on fetch」，未更新为「CC0 仅元数据」口径 | 卡注更新落卡（声明件，可备稿） | 指挥官签 openalex 后唯一操作人落卡 |
| 2 | `fetch_evidence` | `entries_fetched=0`、`evidence=[]`，唯一抓取记录是 2026-12-25 首抓 HTTP 429 硬停，真条目 0 | 一次成功抓取的证据（真条目+许可字段回读）；须 polite pool mailto 或免费 key，属注册/首抓保留域 | 掌舵人放行首抓/注册后施工席抓取留证 |
| 3 | `fulltext_split_declared` | 卡面无全文分流声明 | 「全文逐件许可分流，NC/ND/SA/bronze 停；一应用一钥匙不 pooling」声明落卡（声明件，可备稿） | 同 #1 |

三项无一可凭现有实物判过；#2 是硬缺口——没有成功抓取就没有抓取证据，不拿 429 记录冒充、不重试撞限流。

## 两处接线漏洞（本轮新核，落卡前须堵）

1. **读卡器对 openalex fail-open**：`licence13_read_cards.py`（blob `8d43abf5`）`REQUIRED_KEYWORDS` 只登记 A7 七源，openalex 三字段无必验词；`collect_evidence` 取 `keywords=[]` 时 `all(...)` 恒真（本席实算验证），即任一非空字符串都会被接受为证据——A7 的「空串/缺词不刷绿」闸对 openalex 不成立。落卡前须先给三字段登记必验词，建议：`card_note_updated`→[`CC0`,`metadata only`]、`fetch_evidence`→[`entries_fetched`,`licence`]（且数值须与真抓记录对版，不能只含词）、`fulltext_split_declared`→[`per-work`,`NC`,`bronze`,`no pooling`]。
2. **落卡即误翻 signed**：读卡器调用 `evaluate(signed_groups={"A"})`，openalex 在判定表属 A 组；CMD036 只签 A7，但脚本口径是整组 A 已签——三证据一旦落卡，openalex 会自动变 `licence_face_signed`，绕过指挥官对 openalex 的单独签批。故顺序钉死：指挥官单独签 openalex（或脚本先加 openalex 排除）→ 补必验词 → 落三证据 → 复跑验收；未签前零落卡。

## 下一步（具名）

1. 指挥官：openalex 附条件签批落字与否（A8 已备复核，风险中）。
2. 掌舵人：首抓/免费 key 注册放行（保留域），放行后抓取留 `fetch_evidence` 真记录。
3. 施工席（签后）：读卡器补三字段必验词+openalex 签批口径对版，单提交落卡，复跑验收数 = openalex `licence_face_signed`、rejected 空、sellable=0 不变，异席抽验。

边界：只读核查 + 本件落仓，未改真卡、未落证据、未签批、未外联、未首抓、未注册、未付费、未部署。待主席验收，不自销账。
