# licence13 读卡器 fail-open 漏洞修复（S6 夜线，2026-12-28）

承 `licence-openalex-three-evidence-check-20261228.md` 两处接线漏洞，本件施工堵死，未落 openalex 证据、未签批、未首抓、未注册、未外联。待主席验收，不自销账。

## 漏洞复现（修前实算）

- `licence13_read_cards.py` 的 `REQUIRED_KEYWORDS` 只登记 A7 七源；openalex 三字段取 `keywords=[]`，`all([])` 恒真，任意非空字符串被接受为证据：亲跑 `collect_evidence` 输入 `x/y/z` 三件全 accepted、rejected 空。B/C/D 源与未知字段同病（无闸字段一律放行）。
- 读卡器以 `signed_groups={"A"}` 调判定，openalex 属 A 组；CMD036 只签 A7，三证据一旦落卡 openalex 自动变 `licence_face_signed`，绕过指挥官单独签批。

## 修复（2 件脚本）

1. **补必验词**：openalex 三字段登记必验词——`card_note_updated`→`CC0`+`metadata only`；`fetch_evidence`→`entries_fetched`+`licence`，且须含数值型 `entries_fetched=<正整数>`（只含词不算真抓记录）；`fulltext_split_declared`→`per-work`+`NC`+`bronze`+`no pooling`。
2. **根因 fail-closed**：无登记必验词的字段一律进 `rejected_evidence` 具名、不喂判定，永不默认空词表。B/C/D 证据在登记各自必验词前落卡会被拒收具名，属预期（先登记闸、后落证据）。
3. **签批排除具名**：判定器 `evaluate` 新增 `unsigned_sources`（组签批不覆盖被单独压下的源，未知名字具名 `unknown_unsigned_sources`）；读卡器以 `UNSIGNED_SOURCES={"openalex-api"}` 调用并在输出具名。openalex 证据齐也只到 `awaiting_commander_sign`，等指挥官单独签批后由施工席改这一处常量。

## 验证（亲跑）

- 修后复现输入 `x/y/z`：三字段全 rejected、accepted 空。
- `licence13_sign.py --selftest`：pass=27（原 22，新增 unsigned 排除/未知具名 5 例）。
- `licence13_read_cards.py --selftest`：pass=13（原 5，新增任意串拒收、fetch 无数值拒收、证据齐不误翻 signed、未知字段/无闸源拒收 8 例）。
- 真卡实跑（远端 main 15 件候选卡：A8+B2+C2+毛里求斯 3 卡）：A7 七件 `licence_face_signed`、openalex `hold_evidence_missing` 缺三证据、rejected 空、`multi_card_sources={data-gov-mu-mauritius-open-data: 3}`、`unsigned_sources=[openalex-api]`。

## 边界

签批生效≠可售≠点火：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、商用双过 0 不变。openalex 落卡顺序不变：指挥官单独签批→首抓真记录（掌舵人保留域）→落三证据（fetch 值须写 `entries_fetched=<真数>` 并与抓取记录对版）→复跑验收→异席抽验。
