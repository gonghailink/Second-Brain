# check_four_proofs 适配读桶回执设计（2026-12-24，图纸行:备份0/4）

状态：只本地设计，未改 `check_four_proofs.py`、未连远端、未碰凭证、
未部署，`price=null`。**备份仍 0/4，本件不翻任何一证。**
依据：指挥官裁定 A+A+A（回执冷存同桶异前缀，`handler-skeleton/
WIRING-DECISIONS.md` 末节）、`WIRING-BUILD.md` 面4、`SYNC-APPROVAL.md`
步4/步5、`handler-skeleton/receipt-seam.mjs` 六键语义。

## 一、现脚本与桶落点的三处对不上（实读）

现 `check_four_proofs.py`（8,404B，`--selftest` 15/15）证#1 判定：
`v_sync(handler, cron, receipt("backup-sync-run-receipt"))`，其中
`receipt(name)` 只查本地 `realwork-20261224/<name>` 路径是否存在，
回布尔。A 案落地后三处失效：

1. **落点变了**：回执写 R2 `nexuscloud` 的
   `backup-sync-run-receipt/<key>.json`，本地目录永不出现，
   脚本永远 NOT_PASS——不是没跑，是读错了地方。
2. **单布尔不够**：步5 翻证要**两回执**（部署后首跑 + 次日自动跑），
   现判定一个目录存在即满足 receipt 条件，单回执/手动跑都能翻，
   与「单回执不翻证，手动跑不算定时证」相悖。
3. **不验内容**：目录存在不验六键、不验 sha 对平、不验回执键与
   内容一致；空目录、演练回执、伪造文件都能冒充。缝3 写侧已
   严校验，读侧若只看存在，等于把闸拆了一半。

## 二、适配形态：证据源抽象，判定纯函数不动骨架

- 新增回执证据源三选一，默认仍本地（兼容旧口径，行为不变）：
  - `--receipt-source local`：现行目录存在判定（旧证据兼容）。
  - `--receipt-source bucket`：经只读通道列+读桶内回执（正式口径）。
  - `--receipt-source file:<path>`：离线快照 JSON（列举结果导出件），
    供自测与无网复核；快照须带导出时刻与来源标注，过期明标。
- `v_sync` 签名由 `(handler, cron, receipt_bool)` 改为
  `(handler, cron, receipt_verdict)`，`receipt_verdict` 为结构化结果
  （见四节），missing 文案逐项点名缺哪件，不再一句「dry-run+真跑回执」。
- 其余三证判定函数与 gather 结构不动；证#1 evidence 段扩字段
  （见五节），score 口径不变。

## 三、读桶通道（只读、走总线、不新增凭证面）

- 脚本**不直连 R2、不读任何凭证值、不读 env 密钥**。读桶经 gw
  总线只读器官（与面5 告警同纪律：复用现行面、不新开平行通道）；
  器官入口名施工时核 gw 实物回填，本设计不编造。
- 只读面恰两法：`list(prefix="backup-sync-run-receipt/")` 与
  `get(key)`；无 put/delete/list 其他前缀。权限取最小：只读、
  只此一前缀（冷存包 head 对平若启用，另加 `NexusPrime/brain-cold/`
  head 只读，见四节第 5 条，可选开关默认关）。
- 列举分页必须跟完（continuation token 循环），截断未跟完判
  待补不判过——回执在第二页被漏读与伪造同害。
- 通道不可用/超时/权限拒绝：一律 fail-closed，证#1 保持
  NOT_PASS，missing 写「桶回执不可读:<原因类>」，不回落本地
  目录冒充、不拿旧快照顶替（快照源须显式选 file 才读）。
- 频率纪律：翻证复核是低频人工/日报动作，不逐包写 D1、
  不建轮询；单次列举+逐回执 get，回执数天然小（每日一轮）。

## 四、回执验收规则（读侧镜像写侧，逐条写死）

1. **形态镜像缝3**：每件回执恰六键
   `started_at/package_name/bytes/sha256/remote_key/outcome`，
   多键少键、包名形态、sha 64 位小写 hex、bytes 正整数、
   started_at 带时区 ISO、outcome 两值枚举、
   `remote_key == NexusPrime/brain-cold/<package_name>`，
   与 `receipt-seam.mjs validateReceipt` 逐条同表。任一不符：
   该件记 malformed 并点名键，不静默跳过、不计入两回执。
2. **键内容对平**：对象键须恰为
   `backup-sync-run-receipt/<started_at 去冒号点>-<package_name>.json`
   （`receiptKey` 同式）；键与内容对不上记 malformed——
   防改名复制一件回执冒充两轮。
3. **dry-run 隔离**：步4 演练回执**不许**落
   `backup-sync-run-receipt/` 前缀（缝3 拒多键，演练标记无处放，
   落同前缀与真跑不可分辨）。演练另走
   `backup-sync-dryrun-receipt/` 前缀、独立八键形态，本脚本
   永不读该前缀。指挥官 2026-12-24 15:29 裁案A
   （`DRYRUN-RECEIPT-PREFIX-DECISION.md`）；SYNC-APPROVAL
   步4 落点文案已同批回填对版。
4. **两回执规则**：合格回执中须存在两件，`started_at` 的
   CST 日期不同且相差 1 天（首跑日 + 次日），包名日期不倒退；
   同日两件、隔多日两件均不翻（隔多日说明 cron 中断过，
   重新攒连续两日）。outcome 两件均须为
   `synced_readback_ok` 或第二件 `skipped_same_sha`
   （次日包未更新时幂等跳过是真跑证据）；首件 skipped 不算
   首跑同步证据。
5. **包对平（可选开关 `--cross-check-package`，默认关）**：
   对两回执的 `remote_key` 做 head，customMetadata.sha256 与
   回执 sha256、对象字节与回执 bytes 逐一对平；对不上整证
   NOT_PASS 点名。默认关因需多授一前缀 head 权限，主席裁后开。
6. **手动跑分辨（诚实缺口）**：六键无触发来源字段，读侧无法
   从回执本身分辨 cron 自动跑与手动触发。现行防法组合：
   handler+cron 行证据（现判定前两项）+ 次日回执 started_at
   落在 cron 预定时刻 ±30 分钟窗内（窗宽施工时按 cron 行定版
   回填）。窗外次日回执判待补不翻。根治法（回执加 trigger 键）
   会破六键冻结，须主席裁后缝3 与本脚本同批改，不在本设计擅动。

## 五、evidence 输出形态（--json 扩字段）

证#1 evidence 改为：
`receipt_source`（local/bucket/file）、`receipts_listed`、
`receipts_valid`、`receipts_malformed`（键+原因类清单）、
`two_day_pair`（两件键名或 null）、`second_in_cron_window`
（true/false/null）、`package_cross_check`（off/pass/fail）。
missing 文案示例：「桶内合格回执 1 件，缺次日自动跑回执」
「回执 malformed 1 件:<键> 六键不符」「次日回执不在 cron 窗内」。
数带来源与时刻：bucket 源附列举时刻，file 源附快照导出时刻。

## 六、自测矩阵（施工时同批落，夹具明标 synthetic）

纯函数判定先行，网络注入假 fetcher，自测零联网：

| 情形 | 期望 |
|---|---|
| 无回执 / 列举为空 | NOT_PASS，缺两回执点名 |
| 单件合格 | NOT_PASS，缺次日件 |
| 同日两件合格 | NOT_PASS |
| 连续两日、次日在窗内 | receipt 条件过（handler/cron 另判） |
| 连续两日、次日在窗外 | NOT_PASS 待补文案 |
| 隔 2 日两件 | NOT_PASS，重新攒 |
| 多键/少键/sha 形态坏/remote_key 错 | malformed 点名，不计件 |
| 键与内容对不上（复制改名） | malformed |
| dry-run 前缀有件、真前缀无件 | NOT_PASS（永不读演练前缀） |
| 列举分页两页、回执在第二页 | 跟完后判过 |
| 通道抛错/权限拒绝 | fail-closed NOT_PASS，不回落本地 |
| 首件 skipped、次件 synced | NOT_PASS（首跑证据不足） |
| 首件 synced、次件 skipped 在窗内 | 过 |
| 包对平开：head sha 不符 | NOT_PASS 点名 |
| local 源旧目录存在 | 行为与现行一致（兼容回归） |

现行 15 项自测保留，新增矩阵全绿才许切默认源。

## 七、施工顺序与回滚

1. 纯函数层：`validate_receipt`（镜像缝3）+ 两回执判定 +
   自测矩阵，零网络，先绿。
2. file 源：快照格式定版（列举清单+逐件内容+导出时刻），
   用 synthetic 快照验全链。
3. bucket 源：核 gw 只读器官实物入口名回填 → 接 fetcher →
   真桶只读列举回读（此时桶内应无回执，验空形态不误翻）。
4. ~~SYNC 步4 落点文案回填 dry-run 独立前缀~~ 已回填
   （2026-12-24 五处文案对版，裁案A 15:29）。
5. 默认源切换 local→bucket：须步5 两真回执已在桶内且本脚本
   bucket 源实跑翻牌回读后，主席裁切换；切换前双源并跑对账。
- 回滚：默认源切回 local 一行；判定纯函数保留不删；
  桶内回执只增不删，回滚不动数据。

## 八、诚实边界

- 本设计不证桶内已有回执（现应为空）、不证只读器官已存在、
  不证 cron 时刻窗宽已定——三处施工时核实物回填。
- 证#3 keep-2 的远端包数将来可复用同一只读器官列冷存前缀，
  但权限面与判定另案，不在本设计顺手扩。
- 翻证条件不变：handler+cron+两真回执三齐，脚本自动翻牌；
  本件落地前四证保持 **0/4**。
