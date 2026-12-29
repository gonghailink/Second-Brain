# chosen 快照供给核硬化 stage（S2 真活 2026-12-29，本地攒批交指挥官统一推）

判定：待补——供给核缺口补齐亲测 11/11，三派生仍未裁、
供给仍 0/4、未接线未部署，真数格未翻（本地准备）。
承供给描述符 stage（核 11,802B `6b71e36b…`）。

## 缺口亲核（亲读原核逐项复现）

- 未知字段静默吞：顶层塞 `sellable=1` 照过，只拦
  声称键闭集。
- 占位证据变体 `unknown`/`pending-evidence` 放行；
  证据带控制字符/首尾空白照过。
- 席名别名绕异席：builder `" s2 "`、checker `"S2"`
  判独立；占位席放行。
- ISO 到期日期进位：`2027-02-30T00:00:00Z` 被
  Date.parse 静默进位成 3 月 2 日照过——不存在的
  到期日变成另一天。
- 列派生：`account_version_column_value=2^60` 非安全
  整数照过；writer_stamp 早于最新 choice 行照过
  （last_change 报旧值绕冷却），stamp=null 且零行时
  免证据。
- 同一证据指针复制多面算多份供给；sample now_ms
  晚于 as_of_ms（未来样本）不报；接线小时 14.5
  小数照过；stage md5 钉非 hex 后缀照过。

## stage 两件（`push-stage-s2-chosen-snapshot-hardening/src/lib/`，同批推勿单推测试，硬化超集取代 s2 供给核只推本版，测试依赖读核同批）

- 核 15,338B `6e023855…`：八面闭集字段表未知字段
  逐面具名拒；证据拒占位变体/控制字符/首尾空白；
  席名归一+占位席拒；ISO 日历回环校验拒进位；
  version 列安全整数；stamp 恒须证据且不得早于
  最新 choice 行（具名
  `writer_stamp_before_latest_choice_row`）；证据
  指针全供给互异；未来样本具名；小时整数；
  md5 钉 8–32 位 hex。三派生闭集/未裁具名
  blocker 不编默认、claimed 逐字段对版、判定点恒1
  全未动。
- 测试 7,939B `6d3c0b63…`：原 8 例保留（pin 证据
  指针改逐件互异）+ 硬化 3 例。

## 验证亲跑

临时落 sb434（连读核 stage）vitest **11/11 绿**，
临时副本已删；未跑全量 tsc 不冒充全绿。合成供给
不冒充真裁定/真会员数据。

## 卡点

指挥官一封裁三派生带证据（rows_version
choice_row_count/account_version_column、last_change
max_choice_created_at/writer_stamp_column、expires
paid_term_expires_at_iso/account_expires_at_ms，列
派生另须列落位）→ 推 stage 与 resolver/入口/读核
同批远端重对齐 → resolver 快照补三字段、供给包
喂本核复跑 4/4 → 白天 12:00–20:00 指挥官部署
回读四项。冷却时长/中级配额承重选核另裁；开换选
面/收费归掌舵人。

硬闸不变：sellable=0、charging=false、price=null、
purchasable=false、三锁 0/19、真数 0/118、
facade_ready=false。未推仓、未部署、未改生产。
