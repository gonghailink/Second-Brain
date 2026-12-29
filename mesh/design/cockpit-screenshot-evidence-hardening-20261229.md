# 驾驶舱截图矩阵 evidence 核硬化 stage S1 2026-12-29

判定：待补——硬化超集已施工亲测 9/9，新截图仍 0/6，未部署、未截图、不冒充新截图，`facade_ready=false` 不翻。本地攒批交指挥官统一推，不推仓。待主席验收，不自销账。

## 亲读与缺口
亲读 evidence 对版核（5,988B，六图矩阵 1440×900×4+390×844×2、旧图双闸、逐张判定，旧测 6/6）与供给描述符核（钉 evidence 核 5,988B/`204dbca9`、verify 6/6）。亲核真缺口：
1. 日期松解析：`Date.parse` 放行非 ISO（`Dec 29 2026`）、无时区本地时，且 `2026-02-30` 静默进位到 3 月 2 日——拍摄时点可造假过 stale 闸。
2. `stale_before >= as_of` 窗口倒置不查。
3. deploy_commit 任意非空串可过，六图与登记同填 `tbd` 照样全对版。
4. app.js/index.html 字节负数/浮点两边相等即过（-5==-5）；图 bytes 不安全整数（2^60）可过。
5. fail 根因/操作人空白串、`tbd` 占位可过。
6. old_sha256 空表使旧图闸真空过、重复条目静默去重；shots/old_sha256 数组下标 getter 会被迭代触发。

## stage 两件（`push-stage-s1-screenshot-evidence-hardening/src/lib/`，目标主仓 `src/lib/`，取代 s2 evidence 同名两件只推本版勿双推，同批勿单推测试，推前远端重对齐）
- 核 8,079B `74a7f9da`：严格 ISO 带时区解析+日历回环校验（Feb30 拒）、stale 窗口倒置具名、commit 须 7–64 位 hex（与供给核 COMMIT 同形）、字节正安全整数、根因/操作人去空白拒占位、old 注册表空表 blocker `old_sha256_empty_registry`（旧图 2026-12-27 在册，空表即未供给；真无旧图须指挥官另裁）+重复具名、数组下标描述符读 getter 不触发。其余口径不变：六图矩阵、旧图双闸、同图两用具名、缺图逐张具名、全过只到 `ready_to_present_facade_acceptance`、`facade_ready`/`gap_closed` 恒 false、硬闸回显 sellable=0/charging=false/price=null/purchasable=false。
- 测试 4,894B `915403e9`：旧 6 例保留（commit 样例 6 位改 7 位 `abc1234`）+硬化 3 例。

## 验证
临时落 sb434 vitest 首跑 8/9（旧样例 commit 6 位被新闸具名拒，订正样例后）**9/9 绿**，临时副本已删；未跑全量 tsc 不冒充全绿。合成样例不冒充真截图，新截图 0/6。

## 连带陈旧具名
供给描述符核钉旧 evidence 核 5,988B/`204dbca9`/verify 6/6，本版后须随裁定重钉 8,079B/`74a7f9da`/9/9 才可喂供给；本轮未改供给核判定面。

## 卡点
指挥官裁部署 commit+stale 界+新鲜窗+截图/抽验席 → 推本 stage 两件+供给核重钉 → 白天 12:00–20:00 部署回读 → 主席点名截图席实拍六图 → evidence 随新图重生喂核 → 全过呈门面验收逐缺口签字。真 Key 实测保留域不在本件。硬闸不变：sellable=0、charging=false、三锁 0/19、真数 0/118、facade_ready=false。
