# 撤离影子对账施工包（S6，2026-12-27）

代码 `liudi-evac-shadow-s6-1227`。指挥官已恢复、掌舵人令开始撤退；本包为撤离第 2 步本地施工件：会员系统先立判定接口 + 档位目录唯一源，影子对账不切流量、不双写、不碰生产。仓头亲核 `a7c34526`（LIUDI083 commander recovered evacuation align）。

## 实物

- `wiki/scripts/evac_shadow_pack.py` 7,211B，sha256 `059cc1f4…f5c9`，自测 **12/12** exit 0。
- 承接已入仓件亲跑复核：`evac_step2.py` 15/15、`evac_step2_shadow_run.py` 12/12（合成 1,856 格全一致）、`evac_shadow_attr.py` 16/16。

## 施工内容

1. **会员判定接口** `membership_verdict(user_tier, feature, grants, sales_stopped, admin)`：输出 allowed/reason/tier/switch/judge=shadow_only。OFF_RESERVED 全关含 admin（矩阵 A 案口径，待指挥官裁）；未知功能 fail-closed 拒绝；停售闸、授权 grant、档位 rank 判定齐。
2. **档位目录唯一源**：free/entry/medium/advanced 四档（目录价 0/1500/3500/7000 分，读目录不写死售卖），开关目录 14 件含 matrix_social/call reserved。目录 sha `78b49585b383…` 冻结对版。
3. **差异归因**：四码 RESERVED_OFF_FACE / TIER_DRAFT / GRANT_MISSING / SALES_STOPPED；未归因 >0 自动拒切（cutover_allowed=false）。

## 本地影子对账实跑

合成矩阵 480 格（4 档 × 15 功能含未知 × admin × 停售 × grant）：一致 400、差异 80、**未归因 0**。差异构成：RESERVED_OFF_FACE 32（现行面 admin 超集放行 reserved、会员面全关）、SALES_STOPPED 48（现行面 admin 先行绕停售、会员面停售先行）。两类均为已知面分歧、逐条有码，不是新 bug；矩阵 A/B 裁定落字后差异口径随裁收敛。

## 边界与下一步

- 本地合成对账 ≠ 生产真对账；指挥官 728 影子（704/24）原件未亲核不冒充真数。
- 生产真对账等指挥官给 gw 只读核查路径后同输入复算；切判仍须掌舵人放行 + 冻结窗 + 单开关回滚 + 第 6 步回读。
- shadow_judges=false、production_judge=current_only、sellable=0、charging=false；未部署、未收费、未改本体、未推仓、未发信。
- 旁证：triad all PASS；REFERENCE 24,699B 子弹头 grep=1。

复跑：`python3 wiki/scripts/evac_shadow_pack.py --selftest`

---

# 更新：撤离影子本地六步亲跑核真数（S1 `liudi-evac-shadow-s1-1227`，2026-12-27）

begin ack 2026-12-27 13:20:49、taken 13:20:50 北京时间，延迟 18.57 秒，latency_unknown=false，开工行 13:20:51 落开关账两行齐。不自销账，待主席/指挥官验收。不碰生产、未切流、未部署，sellable=0、charging=false。

定版口径：四系统（大脑/总线/会员系统/驾驶舱）；支付改造成会员同一系统，档位/支付/权限开关全在会员；总线只拉线验票；用户只在驾驶舱买，会员地址不外露；内部协同总线不设权限，外部走会员开关；生产切判保留域须掌舵人放行，永不双写。

## 亲跑真数（本单实跑，exit 全 0）

| 步 | 脚本 | 真数 |
|---|---|---|
| 2 影子矩阵 | evac_step2_shadow_run.py | 12/12，合成 1,856 格 consistent=1,856 diff=0 variant_diff=16 unattributed=0 |
| 2 影子包 | evac_shadow_pack.py 7,211B sha256 059cc1f4…f5c9 | 12/12，480 格 consistent=400 diff=80 unattributed=0，catalog_sha=78b49585b383 |
| 2 归因 | evac_shadow_attr.py | 16/16，合成 728=704+24（明标非指挥官真数） |
| 3 拉线 | evac_step3.py / evac_pullwire.py | 16/16（judge_source 二值、switch_count=1、bus=wiring_only）；12/12 judge_source=current |
| 3 回滚 | evac_rollback_drill.py | 21/21 |
| 4 闭环 | member_loop.py / evac_step4_prep.py | 12/12 mock_only=true；10/10 gates=12 |
| 5 撤页 | withdraw_check.py | 10/10，本地 pass=1/8 pending=7 |
| 6 回读 | evac_accept.py | 10/10，current=missing_step6_commander_readback |

仓头亲核 de46f265；本体 src/public judge_source grep 命中 0，单开关未入本体。

## 判定：本地六步闸齐全绿，真数未翻

- 生产迁移 0、切判 0、真影子对账 0、第 6 步回读 0；合成 1,856/480 格不冒充生产真数，指挥官 728 原件未亲核。
- 缺口谁动：指挥官给 gw 只读核查路径+728 原件+矩阵 A/B 裁定（降智单队列）；掌舵人切判放行（保留域）；第 5 步生产 7/8 唯一操作人逐件回读；第 6 步指挥官回读。
- shadow_judges=false、production_judge=current_only；未部署、未收费、未改本体、未推仓、未发信，请主席整批推仓。
