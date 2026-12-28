# licence13 C2/D1 证据准备（S6 夜线补位，2026-12-28）

判定：待补——证据落卡值、必验词、施工顺序与验收数已钉死，但 C 组 CMD036 已裁不签维持 hold、D 组整源停确认未落字、开放衍生面未建，本件只备施工，未改真卡、未落证据。待主席验收，不自销账。`sellable=0`、`charging=false`、`price=null`、`purchasable=false`、三锁 0/19、商用双过 0 不变。

## 亲核现状

- 签批：CMD20261228036 只签 A7、openalex hold、C 组不签维持 hold；B/D 未落字。复核件 `licence13-b2c2d1-review-20261228.md`：C2 `hold_share_alike_open_derivative_unruled`、D1 `hold_whole_source_per_dataset_only`，无一件可整源放行。
- 真卡（本地亲核）：`openfoodfacts-catalogue-card.json` 1,132B（licence 注 ODbL attribution+share-alike、产品图 CC BY-SA）；`unesco-catalogue-card.json` 814B（CC BY-SA 4.0）；毛里求斯同 source_id 三卡 `datagovmu/datagovmu120/datagovmu194-catalogue-card.json` 1,201/1,130/1,139B（per-dataset，抽样 cc-by/isopen，逐数据集验）。五卡均无 `licence_evidence`、`sellable=0/price=null`，证据未落卡属实。
- 判定正本：`licence13_sign.py` C 组证据字段 openfoodfacts=`three_layer_labels_recorded`、unesco-uis=`attribution_with_extract_date_recorded`；D 组无证据字段，整源永不 blanket（四组全签+证据全齐 D 仍 hold，ignition_ready=false）。
- 读卡器：`REQUIRED_KEYWORDS` 只登记 A8（B2 准备件已钉新增），C2/D1 无闸；按 fail-closed 修复口径未登记字段落卡会被 rejected 具名拒收。先登记闸、后落证据，顺序不可反。且 C 未签时证据齐也只能到 `awaiting_commander_sign`（仿 openalex `unsigned_sources`），不误翻 signed。

## 一、C2 落卡值（两卡各加 licence_evidence，共 2 项）

格式同 A7/B2：字符串声明含必验词，空串/缺词进 rejected。落卡前提是指挥官二选一落字（选②开放衍生面）或明确只登记停门（选①则不落卡、只登记排除）；未落字不落卡冒充已选。

| 卡文件 | 字段 | 落卡字符串（原文粘贴） | 读卡器必验词 |
|---|---|---|---|
| openfoodfacts-catalogue-card.json | three_layer_labels_recorded | `three layers labelled separately: database ODbL share-alike, individual contents DbCL, product images CC BY-SA; closed exclusive sale face stop, open derivative only` | ODbL + DbCL + CC BY-SA + share-alike + open derivative |
| unesco-catalogue-card.json | attribution_with_extract_date_recorded | `CC BY-SA 4.0; attribution UNESCO-UIS with extract date recorded per extract; share-alike, closed exclusive sale face stop, open derivative only` | CC BY-SA 4.0 + UNESCO-UIS + extract date + share-alike |

注：unesco 卡 licence 只写 CC BY-SA 4.0/attribution，未写提取日期与 share-alike 处置，落卡声明须与采集面实际记录对版（每批提取日期真记录），无记录不落。

## 二、D1 证据形态（不落整源证据，逐数据集入选单）

D1 无整源证据字段可落，准备的是逐数据集入选证据形态，整源停确认落字后另单施工：

1. 入选清单逐行：dataset_id / license_id 原值 / isopen / 判定（CC BY 入选、CC BY-SA 只进开放衍生面、其余/缺失/含糊停）/ 核验日期 / 出处指针。抽样 cc-by 不代表整源，清单外数据集一律停。
2. 三卡同 source_id（49 多卡源设计内）：证据合并口径同读卡器 multi_card 具名，不静默取首卡；入选清单只一份正本，三卡指针同指。
3. 若将来给 D 加读卡闸，必验词建议：`per-dataset` + `license_id` + `never blanket` + `stop`，且判定状态恒 `hold_whole_source_per_dataset_only`，证据齐不翻 signed、不翻 ignition。
4. 验收数：入选清单行数=逐件核过数、停门行具名、CC BY-SA 行不进闭源售卖面、sellable 恒 0；异席抽验 ≥3 行 license_id 原值对版。

## 三、采集/供给面闸（声明≠闸已装）

1. **C2 share-alike 隔离闸**：C2 数据只进开放衍生面（open_derivative_ready 现 0 未建），与闭源独占售卖面物理/逻辑隔离，衍生库同许可分发、署名（含 UIS 提取日期）随数据传播；隔离面未建前 C2 停门外，不入湖不供给。
2. **OFF 三层分标闸**：数据库/单条/产品图三层标签随记录走，图片面单独 CC BY-SA 不混入数据库面。
3. **D1 逐件闸**：入湖前逐数据集验 license_id，清单外/变更即停，定期复核 license_id 漂移。

## 四、施工顺序与验收数（指挥官落字后一单，唯一操作人）

1. 指挥官落字：C 二选一（①停门外登记 / ②开放衍生面）+ D 整源停确认。选①则 C2 只登记排除、不落证据，本单只做 D 清单。
2. 选②先建开放衍生面+隔离闸+测试证据，无面不落 C2 证据。
3. 读卡器登记 C2 两字段必验词+selftest 增例（任意串 rejected、缺 share-alike 词 rejected、C 未签 awaiting 不误翻、D 证据齐仍 hold）。
4. 落卡 C2 两项（选②时）+ D 入选清单落仓，单提交推仓，diff 只新增。
5. 验收复跑：C2 状态与落字一致（选②且签后才 signed、选①维持 hold 具名）、D1 恒 hold、A7 signed/B2 状态不变、openalex hold、rejected 空、sellable=0/charging=false/ignited=0/registered=0。
6. 异席抽验：OFF 三层标签一例、UIS 署名含提取日期一例、毛里求斯 license_id 三行（抽验席≠施工席）。
7. 回滚：任一验收数不对整提交 revert。

## 卡点具名

- 指挥官 C 二选一未落字（CMD036 维持 hold，第一卡点）；开放衍生面未建（选②前置）；D 整源停确认未落字；UIS 提取日期真记录未证实。
- 签批/证据≠可售≠点火：share-alike 面永不进闭源独占售卖，毛里求斯整源永不 blanket，首抓/注册/收费另闸等掌舵人。

边界：只写证据准备，未签批、未改真卡、未落证据、未外联、未首抓、未注册、未付费、未部署。待主席验收，不自销账。
