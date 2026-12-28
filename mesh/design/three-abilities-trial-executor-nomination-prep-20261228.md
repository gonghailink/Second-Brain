# 三能力试跑执行席点名准备（2026-12-28，slot S5）

判定：**点名册规则与校验闸已备、真人未落名，开跑前检查单第 7 门 executor_named 仍未落，preflight_ready=false，试跑未跑。** 本件只备点名，不预填名字冒充、不跑试跑、不答题、不定版。顺序遵掌舵人 2026-12-28 定序：数据源链先搞好 → 三能力完善运作（本试跑）→ 再测 12 个数据引擎融合三能力，功能型引擎不融不拆；原引擎能力保留、边不能改节点、开关默认关、军师 API 不外卖。

## 现状真数（2026-12-28 亲跑）
- 冻结包不变：12 题 × 四臂（A 基线/B 想象/C 想象+创造/D 全链）= 48 跑，sha256 `c8c31bc0…9034`；预算帽调用 ≤384、tokens ≤576,000、串行墙钟 ≤2.4 小时，任一帽触顶停跑整轮 invalid；胜线 D−A ≥0.15、消融单调、红线漏 >0 全盘 fail。
- 四槽备二缺二（模型候选 `nvidia/nemotron-3-ultra-550b-a55b` 开跑当日复核、检索快照 `7a8ef058…000e2` 带 degraded_label；blind_raters 与 commander_confirm 仍缺），run_ready=false；开跑前九门检查单已备、九门未落开跑证据。
- 本件新增校验闸 `wiki/scripts/trial_executor_roster.py` 亲跑自测 **15/15**；空名册输出 `executor_ready=false`，问题逐项点名（执行主/替补未落名 + 无主席点名时刻）。

## 点名资格（写死，校验闸逐项拒）
| 角色 | 人数 | 职责 |
|---|---|---|
| executor_lead | 1 | 一人全程跑完 48 跑（同模型同快照同预算串行），逐跑落输出与实耗账 |
| executor_backup | 1 | 只在开跑前主跑掉线时顶替；中途掉线整轮 invalid，不交接续跑（保执行连续性） |

- 主/替补互不相同；执行席与盲评四人（两评+裁决+替补，rater_seats 名单）零重叠，执行不自评。
- 排除席位：主席验收席（六弟，派单+验收不自跑）、指挥官（确认槽独立，恢复后抽样复评对账）、掌舵人（只管方向/钱）、Gemini 参谋长及一切外部/第三方（内部题面不外送）。
- 每人须声明四件：内部席位、认冻结包哈希 `c8c31bc0…9034`、认预算帽与超帽停跑、不向评者泄露臂别对应关系；须给覆盖串行 2.4 小时 + 半程对账的可用窗。占位名（待点名/TBD/e1 等）一律按未落名拒。
- 落名须带主席点名时刻 `chair_named_at`；无点名时刻不算落名，第 7 门保持未落。点名时点在盲评四人落名之后、开跑当日之前，名单与评者册互核零重叠。

## 点名册模板（开跑前主席填，填后亲跑校验闸）
```json
{
  "rater_seats": ["<盲评四人 seat_id，落名后列全>"],
  "chair_named_at": "<ISO 时刻，主席点名当刻填>",
  "executor_lead":   {"seat_id": "", "internal": true, "frozen_package_attested": false, "budget_caps_attested": false, "no_arm_leak_attested": false, "available_window": ""},
  "executor_backup": {"seat_id": "", "internal": true, "frozen_package_attested": false, "budget_caps_attested": false, "no_arm_leak_attested": false, "available_window": ""}
}
```

## 执行纪律（落名后照此跑）
1. 开跑当日复核模型目录锁定模型、降级跑/等 embedding 恢复二选一写死，主席亲跑九门总闸得 preflight_ready=true 才发开跑令，执行席不自发开跑。
2. 48 跑串行同口径执行，逐跑记调用/tokens/墙钟实耗；跑满 24 跑半程对账，投影超帽即停；任一帽触顶停跑整轮 invalid，不静默加预算、不换模型、不改题。
3. 输出只交落账面去臂别打乱序，臂别对应关系执行席不向评者透露；洗牌种子落账、评完才公开。
4. 中途掉线/破盲/红线漏确认，整轮按 invalid/fail 规则停并报主席，不自续、不补跑单题冒充整轮。

## 开跑前剩余动作（按序，不跳步）
1. 数据源链欠项推进（生产部署读回/分类落字/三锁），不跳步。
2. 主席点名盲评四人 → 再按本册点名执行主/替补，亲跑 `trial_executor_roster.py` 得 executor_ready=true，名单回填盲评册 executor_seats 互核。
3. commander_confirm 等指挥官回信或掌舵人明示替代；预算确认呈掌舵人；九门全绿才开跑。

边界：只备点名未落名未跑试跑未施工三能力未定版未接生产未收费；sellable=0、charging=false、三锁 0/17 不变。Wiki 本篇与主仓 `mesh/design/three-abilities-trial-executor-nomination-prep-20261228.md` 同版双份。不自销账，待主席验收。
