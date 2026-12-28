# licence13 B2 证据落卡准备（S6 夜线补位，2026-12-28）

判定：待补——落卡值、必验词、施工顺序与验收数已钉死，但 B 组尚未签批、读卡器未登记 B 组必验词、采集面逐件/路线闸未证实，本件只备施工，未改真卡。待主席验收，不自销账。`sellable=0`、`charging=false`、`price=null`、`purchasable=false`、三锁 0/19、商用双过 0 不变。

## 亲核现状

- 签批：CMD20261228036 只签 A7、openalex hold、C 组不签；B2（nasa-images-api、orcid-public-api）复核判定可签 `conditional_gate`（`licence13-b2c2d1-review-20261228.md`），但指挥官未落字。证据落卡后生效的前提是先签，未签落卡最多到 `awaiting_commander_sign`，不冒充 signed。
- 真卡：`executor/semantic/nasa-catalogue-card.json` 796B（licence 注明 generally not copyrighted、some items may carry restrictions，`sellable=0/price=null`）；`orcid-catalogue-card.json` 1363B（`sellable=0/price=null`）。两卡均无 `licence_evidence`，四项证据字段零命中，`hold_evidence_missing` 属实。
- **ORCID 卡面冲突具名**：卡名/official_gate/licence 仍写 Public API（pub.orcid.org）且称 public API data CC0，与复核口径「Public Data File CC0 商用过、Public/Anonymous API 非商用停门」冲突。只落声明、不改路线=刷绿，施工单必须同单订正卡面路线（见顺序 2/4）。
- 读卡器（远端 `licence13_read_cards.py` blob `bfd4fc9e`）：`REQUIRED_KEYWORDS` 只登记 A8 八源，B 组四字段无闸，按 fail-closed 修复后口径落卡会被 `rejected_evidence` 具名拒收（selftest 已含 nasa 任意串拒收例）；`run()` 只传 `signed_groups={"A"}` + `unsigned_sources={openalex-api}`。先登记闸、后落证据，顺序不可反。

## 一、落卡值（两卡各加 licence_evidence 子对象，共 4 项）

格式同 A7：字符串声明、含必验词，空串/缺词进 rejected 不喂判定。既有字段除 ORCID 路线订正（顺序 4 具名）外一字不动，`sellable/price/deployed/flips*` 不动。

| 卡文件 | 字段 | 落卡字符串（原文粘贴） | 读卡器必验词 |
|---|---|---|---|
| nasa-catalogue-card.json | per_item_restriction_checked | `per-item restriction checked before ingest; third-party or restricted items stop, no blanket licence; insignia/persons/CSDA stop` | restriction + third-party + insignia + CSDA |
| 〃 | attribution_recorded | `Source: NASA Image and Video Library; NASA media generally not copyrighted, attribution requested; third-party items not licensed by this face` | NASA + attribution + third-party |
| orcid-catalogue-card.json | public_file_route_declared | `route=public-data-file only (CC0); Public/Anonymous API noncommercial face stop, not used for commercial supply` | public-data-file + CC0 + noncommercial + stop |
| 〃 | public_fields_only_declared | `public fields only; linked resources and trademarks excluded from CC0, stop; researcher-controlled visibility respected` | public fields only + linked + trademarks |

落卡手法同 A7：文本插入末尾闭合 `}` 前，逐卡 `json.tool` 验解析，diff 只新增（ORCID 路线订正行单独具名，不混进新增口径）。

## 二、采集面闸（声明≠闸已装，落卡前须证实）

1. **NASA 逐件闸**：入湖前逐 item 查 restriction 标记，缺失/含糊/第三方一律停门不入；标识/人物/CSDA 停门；署名随数据向下游传播。验收靠采集面代码/测试证据，不靠卡面声明自证；无闸证据不落 `per_item_restriction_checked`。
2. **ORCID 路线闸**：商用供给只走 Public Data File，Public/Anonymous API 面停门不用；只入公开字段，链接资源/商标排除。路线未切换前不落 `public_file_route_declared`，卡面 official_gate 仍指 pub API 时落卡即假声明。

## 三、读卡器改动（与落卡同一施工单）

1. `REQUIRED_KEYWORDS` 新增 B2 两源四字段必验词（上表），无闸拒收口径不变。
2. selftest 新增：B2 任意串四字段全 rejected；证据齐但 B 未签时两源 `awaiting_commander_sign` 不误翻；NASA 缺 CSDA 词、ORCID 缺 noncommercial 词各一例 rejected。
3. 指挥官签 B 后 `run()` 改 `signed_groups={"A","B"}`，`unsigned_sources={openalex-api}` 不变；若只签 B 中一件，另一件仿 openalex 进 `unsigned_sources` 具名，不整组误翻。

## 四、施工顺序与验收数（一单，唯一操作人）

1. 指挥官落字签 B2 conditional_gate（或逐件签，具名哪件）。
2. 采集面两闸施工+测试证据（NASA 逐件 restriction、ORCID 文件路线），无证据停在待补。
3. 读卡器登记必验词+selftest 增例，亲跑绿。
4. 落卡四项 + ORCID 卡面路线订正（name/official_gate/licence 与文件路线对齐，订正行 diff 具名），单提交推仓。
5. 验收复跑：B2 两源全 `licence_face_signed_conditional_gate`（不是整源 signed）；A7 七件 signed 不变；openalex `hold_evidence_missing`、C2/D1 状态不变；rejected_evidence 空；sellable=0/charging=false/ignited=0/registered=0。
6. 异席抽验 2 件：NASA 抽 restricted item 停门例、ORCID 抽路线非 API 例（抽验席≠施工席）。
7. 回滚：任一验收数不对整提交 revert，不留半套证据。

## 卡点具名

- 指挥官 B 组签批未落字（第一卡点）；采集面两闸证据未见（第二卡点）；ORCID 卡面路线订正须随签批同单，不先改卡冒充已切换。
- 签批生效≠可售≠点火：conditional_gate 只是许可面有条件过，sellable/三锁/首抓/注册/收费各闸不变；NASA 整源永不 blanket，ORCID API 面永不商用供给。

边界：只写落卡准备，未签批、未改真卡、未落证据、未外联、未首抓、未注册、未付费、未部署。待主席验收，不自销账。
