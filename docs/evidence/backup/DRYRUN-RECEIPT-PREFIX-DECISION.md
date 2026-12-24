# dry-run 回执前缀裁决包（2026-12-24，图纸行:备份0/4）

状态：只本地裁决包，未改 `SYNC-APPROVAL.md`、未改缝3/检查脚本、
未连远端、未碰凭证、未部署，`price=null`。
**备份仍 0/4，本件不翻任何一证、不授权 dry-run 执行。**
子席只施工不控线：下文推荐不等于已裁，文末裁决栏留主席勾选。

依据实物（本轮实读）：

- `SYNC-APPROVAL.md` 步4：回执落 `backup-sync-run-receipt/`
  （dry-run 标记明写）；步5：首跑+次日两真回执同落该前缀翻证。
- `handler-skeleton/receipt-seam.mjs`（4,386B）：回执恰六键
  `started_at/package_name/bytes/sha256/remote_key/outcome`，
  多键拒绝不剥掉；`RECEIPT_PREFIX="backup-sync-run-receipt/"`，
  `receiptKey()` 已含前缀；outcome 仅
  `synced_readback_ok|skipped_same_sha`；
  `remote_key` 须恰为 `NexusPrime/brain-cold/<package_name>`。
  本轮复跑自测 **11/11 pass**。
- `CHECK-BUCKET-RECEIPT-DESIGN.md` §四.3：已提出演练另走
  `backup-sync-dryrun-receipt/`、检查脚本永不读该前缀，
  并要求回填 SYNC 步4 文案；本包把该条展开成可裁决件。
- `check_four_proofs.py --selftest` 本轮复跑 **15/15 ALL PASS**
  （现脚本仍本地目录口径，读桶适配未施工）。
- 全目录 `backup-sync-run-receipt` 命中 26 处（md/mjs/py/js），
  改前缀口径须逐处对版，不许只改一处留漂移。

## 一、冲突在哪（不裁就施工必撞）

步4 旧文案与现行六键语义三处互斥，任一硬套都出假证据：

1. **标记无处放**：dry-run 标记若作第七键，缝3 多键拒绝、
   落写失败；若施工时为过闸把标记剥掉，演练回执与真跑
   回执同形同前缀，步5 两回执判定无从分辨——正是缝3
   注释明禁的冒充路径。
2. **outcome 说假话**：dry-run 只读演练、未写冷存，
   `synced_readback_ok`（已同步且回读对平）与
   `skipped_same_sha`（远端已有同 sha 故跳过）两值
   对演练都不成立；硬填任一都是回执内容撒谎，
   撞团队铁律判定句（没实物不说完成）。
3. **remote_key 说假话**：演练拟同步差集里的包尚未落
   `NexusPrime/brain-cold/<name>`，六键却强制 remote_key
   恰为该值；回执自证的远端位置在演练时不存在。

结论：dry-run 回执不能复用真跑六键原样落真前缀。
要么隔离落点，要么改回执形态，要么不落回执——三选一
须主席裁后才许步4 施工，子席不自行定案。

## 二、候选案

### 案 A 独立前缀 + 独立形态（子席推荐，纵深两层）

- 落点：`backup-sync-dryrun-receipt/<started_at 去冒号点>-<package_name>.json`
  （与真前缀同桶 `nexuscloud`、同 `BACKUP_BUCKET` 绑定，
  新增凭证 0；键式与真回执同构便于对账，靠前缀隔离）。
- 形态：独立 schema，不复用六键。建议字段：
  `started_at/package_name/bytes/sha256/planned_remote_key/
  remote_existing/diff/outcome`，其中
  `outcome` 恒 `dryrun_planned`（或 `dryrun_no_diff`），
  `planned_remote_key` 明标「拟」不冒充已落，
  `diff` 记拟同步/已存在/不一致三态。字段集施工时
  在 INTERFACE 另节定版，校验函数与真回执分开
  （`validateDryrunReceipt`），多键同样拒绝不剥。
- 读侧：`check_four_proofs.py` 读桶适配永不 list/get
  dryrun 前缀（CHECK 设计 §四.3 已写死）；翻证只认
  真前缀两回执，演练件在场与否不影响判定。
- 写侧：模式须显式入参（如 `mode:"dryrun"|"real"`，
  无默认、未知值停跑告警）；dryrun 路径禁止冷存 put，
  只许 head/list 只读 + dryrun 回执 put。步4「只读演练」
  文案须澄清为「对冷存只读，仅写演练回执一对象」。
- 代价：多一套 schema+校验+自测（小）；桶内多一前缀
  长期留存（见四节保留口径）；SYNC 步4/INTERFACE/
  WIRING-BUILD 三处文案回填。

### 案 B 同前缀 + 第七键标记（不推荐）

- 回执改七键加 `dry_run:true/false`，真/演练同落
  `backup-sync-run-receipt/`，读侧靠标记过滤。
- 破六键冻结：缝3、INTERFACE、CHECK 读侧镜像、
  既有自测全批改；且 outcome/remote_key 说假话
  问题不解决（标记只说「这是演练」，字段仍声称
  已同步已落位），须再加 outcome 新值才自洽，
  改动面继续扩大。
- 风险形态最差：任一读侧漏过滤标记，演练即冒充
  真跑翻证；隔离靠每个读者自觉，不靠结构。

### 案 C 同前缀 + outcome 新值（不推荐）

- 六键不变，outcome 加 `dryrun_planned`，读侧只认
  两真值计件。
- 比 B 少一键改动，但 remote_key 仍声称已落位；
  且真/演练混列一前缀，列举分页、malformed 点名、
  两回执配对全须先过滤，任一处漏过滤即污染判定。
  结构隔离弱于 A，省的只是一个前缀名。

### 案 D 不落回执，只出演练报告（备选）

- 步4 只产本地/账本面报告（差集清单+时刻），桶内
  不写任何演练对象；真前缀永远只有真回执。
- 最干净、无新前缀无新 schema；代价是演练证据不在
  桶内与真回执同面留痕，事后复核靠报告件本身，
  且「演练跑过」与「真跑首跑」之间无桶内时序证据。
  若主席认为步4 证据等级只需报告级，D 成立。

### 明禁的第五条路

同前缀同六键、靠文件名加 `-dryrun` 后缀或靠
started_at 时刻猜演练：键式被破坏（CHECK 键内容
对平判 malformed），或分辨靠约定不靠结构，
一律不许。

## 三、对照表

| 维 | A 独立前缀+形态 | B 七键标记 | C outcome 新值 | D 不落回执 |
|---|---|---|---|---|
| 冒充翻证风险 | 结构隔离，读侧永不读 | 靠读侧过滤，漏即翻 | 靠读侧过滤，漏即污染 | 无演练件可冒充 |
| 回执内容真实性 | planned 明标，不说假话 | outcome/remote_key 仍假 | remote_key 仍假 | 报告自述，无假字段 |
| 六键冻结 | 不动 | 破，全批改 | outcome 枚举扩 | 不动 |
| 新增凭证 | 0（同绑定） | 0 | 0 | 0 |
| 施工面 | 新 schema+校验+三处文案 | 缝3+读侧+自测全改 | 缝3 枚举+读侧过滤 | 步4 报告形态定版 |
| 证据留痕 | 桶内同面、可时序对账 | 桶内混列 | 桶内混列 | 桶外报告 |
| 回滚 | 停写该前缀，旧件只增不删 | 标记件已混入真前缀难分拣 | 同 B | 无回滚面 |

## 四、案 A 落地细节（裁 A 后照此施工，不另议）

1. **前缀名单一来源**：`DRYRUN_RECEIPT_PREFIX` 与
   `RECEIPT_PREFIX` 同文件常量定义，键函数各含
   自家前缀，调用方禁止再拼前缀。
   ⚠️ 顺带核出既有隐患：`WIRING-BUILD.md` 面4 写
   `put("backup-sync-run-receipt/" + key)`，而
   `receiptKey()` 返回值已含该前缀，照抄即双前缀
   `backup-sync-run-receipt/backup-sync-run-receipt/…`，
   读侧列举将读不到。施工时面4 文案须改为
   `put(key, serialized)` 原样，验收加断言：
   键中前缀恰出现一次。此隐患与本裁决同批修，
   不等真跑才发现。
2. **模式闸**：handler 入口 mode 显式必填；
   dryrun 分支与真跑分支代码路径分离，dryrun
   分支静态 grep 无冷存 put/delete 调用
   （`check_only_add.py` 同法验）；mode 与回执
   前缀/schema 不一致（如 dryrun 模式试图写
   真前缀）停跑告警，不自动纠正落点。
3. **保留口径**：演练回执只增不删（与冷存/真回执
   同纪律）；步4 为一次性演练、非 cron 例行，
   件数天然小（每演练一轮一件 JSON）；重复演练
   同轮重试同键幂等、不同轮不同键留痕。
   清理若将来要做，走证#3 保留域另批，
   handler 永不自带删除。检查脚本不读该前缀，
   件数增长不影响翻证判定与列举成本。
4. **存量迁移**：现 handler 未施工、桶内应无任何
   回执（真/演练皆无），无存量可迁；施工验收时
   若真前缀列举出 outcome 非两真值或形态不符件，
   按 malformed 点名隔离判定、不删除、不计件，
   并报主席查来源——不许为过验收先删后报。
5. **文案回填清单**（裁后同批，逐处对版）：
   - `SYNC-APPROVAL.md` 步4：落点改
     `backup-sync-dryrun-receipt/`、删「dry-run
     标记明写」改独立形态一句、澄清只读范围。
   - `handler-skeleton/INTERFACE.md` 缝3：删
     「dry-run 标记步4 演练时另加」，加 dryrun
     回执独立小节（字段/前缀/模式闸）。
   - `handler-skeleton/WIRING-BUILD.md` 面4：
     修双前缀拼法（上条 1）+ dryrun 落点一句。
   - `handler.pseudo.js`/`receipt-seam.mjs` 注释：
     「标记另加」类措辞改独立前缀口径，
     防后人照旧注释施工。
   - `CHECK-BUCKET-RECEIPT-DESIGN.md` §四.3：
     已是 A 口径，裁后只补裁定日期引用。
6. **验收矩阵**（施工同批自测，夹具明标 synthetic）：
   - dryrun 合格件落 dryrun 前缀、键前缀恰一次；
   - dryrun 件喂真回执校验必拒（outcome/字段集不符），
     真回执喂 dryrun 校验必拒；
   - mode 缺失/未知值停跑、零落写；
   - dryrun 分支冷存 put 调用计数 0（注入假件验）；
   - 检查脚本 bucket 源：dryrun 前缀有件、真前缀
     无件 → NOT_PASS（CHECK 矩阵既有行）；
   - 真前缀两回执翻证判定不受 dryrun 件数影响；
   - 既有缝3 自测 11/11、check 自测 15/15 不回归。

## 五、与相邻缺口的关系（不顺手扩）

- 触发来源缺口（CHECK §四.6，手动/自动不可分辨）
  与本件同源但不同案：dryrun 靠前缀+形态分辨，
  手动真跑与 cron 真跑仍靠 cron 窗组合防；
  若将来裁回执加 trigger 键，须缝3+读侧同批改，
  不在本包预埋第七键。
- 步4 执行时点、handler 施工、绑定登记、cron
  部署各走 SYNC 五步原批格，本裁决只定演练
  回执落点形态，不提前授权任何一步。

## 六、裁决栏（主席勾选，勾前不施工）

- [ ] 案 A 独立前缀 `backup-sync-dryrun-receipt/`
      + 独立形态（子席推荐）
- [ ] 案 B 同前缀七键标记（明知破六键冻结）
- [ ] 案 C 同前缀 outcome 新值
- [ ] 案 D 不落回执，只出演练报告
- [ ] 暂缓（理由：＿＿＿＿，步4 施工随之冻结）

附带同批项（裁 A 时默认含，主席可单勾否决）：
面4 双前缀拼法修正、五处文案回填、验收矩阵六行。

裁后动作：照四节施工顺序落本地代码+自测全绿 →
文案回填对版 → 步4 执行仍等 SYNC 步1–3 批格齐，
不在本裁决内抢跑。未裁前四证保持 **0/4**。

## 指挥官裁定 2026-12-24 15:29
案A独立前缀独立形态。双前缀隐患同批修。
