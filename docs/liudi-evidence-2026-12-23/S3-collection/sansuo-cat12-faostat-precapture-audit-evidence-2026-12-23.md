# S3 采集 cat12 FAOSTAT 首抓前置实查包证据（2026-12-23，待指挥官验收，不自销账）

停轮刷续真缺口。归件：器官 collection+总线。唯一操作人 liudi-s3，只读本地真调用破局包/备料包/R12登记步/C12首抓闸，不首抓不注册不付费不部署不调API。同名件施工前文件0、开关账命中0。

## 接口卡五栏
- 输入：cat12破局包 BREAKTHROUGH + 备料包 PREP/calendarWeights + R12 judgeReadback + C12 gateOf（全真调用，不复制判定）
- 输出：三锁证据链7环逐环实查（已有/缺哪份/谁裁/状态）+ 缺口清单10项 + 首抓前置闸实算判定
- 字段：chain[7]{link,have,missing,ruler,state},gaps[10]{id,gap,ruler,blocks},verdict,capGateState,regJudgeState,psdHave,psdMissing,mappingStatus,completeThreeLocks,registration,captureAllowed,registered,captured,paid,executed,dispatched,deployed,accepted,ruling
- 错误态：冒充可首抓/三锁计数虚增/登记虚增/闸executable冒充/回读全过冒充/PSD缺项隐藏/映射冒充已核/缺口删项/链删环/James裁者偷换/ruling伪造/打分虚增 整拒
- 验收数：verify 29 pass / 0 fail；链7环；缺口10项；0/17；0/83；ruling=null

## 实查判定
**not-ready-for-first-capture**：打分5/6（次于cat10 6/6，序5备料齐后，不首登不首抓试点），证据链面在册（4件证据磁盘4/4），裁定面未过。
- 锁一：许可过带条款（CC BY 4.0、FAO引用格式署名），原始表本体未首抓，第三方例外逐数据集未查、条款版次未钉、首抓放行令未下（指挥官裁，售卖升James）。
- 锁二：PSD候选未登记，许可清单4have/3missing（缺PSD专属条款/API key条款/双源署名串）；市场年映射5行draft-unverified月份未直读核（权重和恒1实算过，核前禁真数对账）；容差示例2%未定版，恒等式未在真数跑。
- 锁三：Food Price Index五分项在册但同属FAO家族只判方向不充独立腿；独立痕迹源未配，GRAIN_GAP未定版。
- R12登记步：judgeReadback(R12,{})=incomplete缺RB12-1..5，裁定项已裁0项全待裁，前置三者（PSD缺3项+映射核版+一作物截面）缺一不开步。
- C12首抓闸：gateOf(C12,{})=blocked-registration-readback，executable=false。
- 缺口10项 G1–G10 逐项标谁裁与挡住什么（见一页）；下一步指挥官先派G1/G4/G3补齐，再裁P12/R12，登记回读全过才呈C12放行，G10升James。

## 验证
- verify-sansuo-cat12-faostat-precapture-audit.mjs：29 pass / 0 fail（含篡改14例整拒）
- 回归：cat12破局32/0、备料包25/0 未破
- `--capture` 拒绝 exit2；`--write` 实跑生成状态+一页

## 实物（comms-methods/）
- 核心 sansuo-cat12-faostat-precapture-audit-core.mjs 10882B sha256 9acf76fd
- 验证 verify-sansuo-cat12-faostat-precapture-audit.mjs sha256 a6beeaa5：29/0
- 一页 sansuo-cat12-faostat-precapture-audit-page-2026-12-23.md 4692B（--write实跑，未发送）
- 状态 sansuo-cat12-faostat-precapture-audit-status-2026-12-23.json 6429B
- 证据 本文件

## 诚实边界
实查齐≠可首抓≠已登记≠三锁齐；许可过≠登记；候选≠登记；同家族指数≠独立腿。完整三锁仍 **0/17**、登记 **0/83**，captureAllowed/registered/captured/paid/executed/dispatched/deployed/accepted 全 false，ruling=null。
待指挥官裁：G1–G9逐项（PSD专属条款直读派工、市场年清单核月份、署名串/容差定版、第三方例外核查序、独立痕迹源点名、P12/R12/C12回执与放行时点）；G10售卖/API付费涉钱升James。
