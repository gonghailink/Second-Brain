# 三能力试跑输出账准备（2026-12-28，slot S5）

判定：**输出账账面与校验闸已备（开跑前检查单第 8 门 output_ledger_ready 的账面件），试跑未跑、48 行全 pending、run_ready 仍=false。** 账面备好不等于已跑，不预填任何实耗/输出冒充。顺序遵掌舵人 2026-12-28 定序：数据源链先搞好 → 三能力试跑 → 再测 12 个数据引擎融合，功能型引擎不融不拆；原引擎能力保留、开关默认关、军师 API 不外卖、sellable=0、charging=false。

## 账面口径（与冻结包逐项对齐）
- 48 行 = 12 题（P1–P4/D1–D3/O1–O3/R1–R2）× 四臂（A_baseline/B_imagine/C_imagine_create/D_full_chain），run_id=`{题}-{臂}`，seq 1–48 只追加不改号；冻结包 sha256 `c8c31bc0…9034` 开跑当刻填全哈希入账头，哈希对不上整账作废。
- 每行字段：status（pending/running/done/invalid）、blind_code、calls/tokens/seconds、output_ref、output_sha256、started_at/finished_at、invalid_reason。
- 输出原文不内嵌账面：只记 output_ref（存放引用）+ output_sha256，防臂别泄漏、账面膨胀与事后改文；校验闸见 `output_text` 字段即拒。
- 实耗三帽：每跑 calls ≤8、tokens ≤12,000、seconds ≤180；总帽 calls ≤384、tokens ≤576,000、串行 ≤8,640 秒（2.4 小时）。每跑帽×48=总帽，全部顶格恰等于总帽不算超；任一跑超每跑帽即点名，超帽停跑整轮 invalid 照预算件执行，不静默加预算。
- 半程对账：done 满 24 行必须落 half_checkpoint（实耗三数），缺了校验闸点名拒认完成态；投影超帽即停照旧。
- 洗牌种子：账头只存 shuffle_seed_sha256，明文 shuffle_seed 评完（scoring_complete=true）才许公开且哈希须对上；评完前出现明文即拒，防盲评破盲。盲码 blind_code 跑完逐行唯一（B01–B48 形），评者只见盲码不见臂别。
- pending 行所有实耗/输出/盲码/时刻必须为空：预填即拒，账面不许先写后跑冒充。

## 校验闸
- 脚本 `wiki/scripts/trial_output_ledger.py`：`--template` 出 48 行空账模板；stdin 喂账面出 `{output_ledger_ready, complete, problems, totals}`；模板态全 pending 且口径齐 = ready=true、complete=false；48 行全 done 且哈希/盲码/半程/三帽全过 = complete=true。
- 自测亲跑 18/18：模板/跑完双态过、缺行/重行/多臂拒、种子提前公开拒、输出内嵌拒、pending 预填拒、改帽拒、冻结哈希错拒、done 缺哈希拒、每跑超帽拒、盲码重复拒、半程缺失拒、种子公开哈希对/错分判。
- 当前空账模板亲跑：output_ledger_ready=true、complete=false、totals 全 0——只证明账面备好，其余八门（数据源链/模型锁定/快照二选一/盲评点名/指挥官确认/预算确认/执行席/停跑规则）未落前不开跑。

## 开跑时用法
1. 九门全绿后，账头填冻结包全哈希、锁定模型、检索快照哈希、洗牌种子哈希，空账落账才发开跑令。
2. 逐跑完成即回填该行实耗+output_ref+output_sha256+起止时刻；24 跑落半程对账；超帽/红线漏/破盲按停跑规则标 invalid 并写 invalid_reason。
3. 48 跑齐后去臂别按盲码交盲评；评完公开种子明文对哈希，判定三态与成本账（逐臂 calls/tokens/秒）同表呈掌舵人；pass 才呈定版接三器官，融合测试预算另呈。

边界：只备输出账未跑试跑未施工三能力未定版未接生产未收费；sellable=0、charging=false、三锁 0/17 不变。Wiki 本篇与主仓 `mesh/design/three-abilities-trial-output-ledger-prep-20261228.md` 同版双份。不自销账，待主席验收。
