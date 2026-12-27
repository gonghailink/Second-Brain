# 撤离本地步真活核查（S1 `liudi-evac-local-s1-1227`，2026-12-27）

照 CMD464 停刷原型：本件只核本地撤离六步实物/缺口，亲跑复核，不新造原型。生产零碰、未切流、未部署，sellable=0、charging=false。begin ack 2026-12-27 12:45:15、taken 12:45:16 北京时间，延迟 19.68 秒，latency_unknown=false，开工行 12:45:17 落开关账。不自销账，待验收。

定版口径：四系统（大脑/总线/会员系统/驾驶舱）；支付改造成会员同一系统，档位/支付/权限开关全在会员；总线只拉线验票 fail-closed；用户只在驾驶舱买，会员地址不外露；生产切判保留域须掌舵人放行，永不双写。

## 六步实物与真数（本单亲跑 exit 全 0）

| 步 | 实物（wiki/ 下） | 字节/sha256 前12 | 亲跑真数 | 状态 |
|---|---|---|---|---|
| 1 盘点 | evac-step1-inventory-20261227.md | 3,208B / ada87e232363 | can_use 三面、FEATURES 29（basic6/advanced23）、membership-* 48 件、五表 | 仓内齐；生产 gw D 类未核 |
| 2 影子 | evac-step2-shadow-20261227.md；scripts/evac_step2_shadow_run.py 7,676B / affb5997835e | 2,696B / edd24b1e0b47 | selftest 12/12，合成矩阵 1,856 格 consistent=1,856 diff=0 variant_diff=16 unattributed=0 | 合成齐；真对账未跑 |
| 2 影子包 | evac-shadow-20261227.md；scripts/evac_shadow_pack.py 7,211B / 059cc1f4e74e | 2,362B / 81d8894cfee9 | 12/12，480 格 consistent=400 diff=80 unattributed=0，catalog_sha=78b49585b383 | 本地齐 |
| 2 归因 | scripts/evac_shadow_attr.py 7,853B；evac-real-20261227.md 5,002B / 7474fd4d7efb | — | 16/16，合成 728=704+24（明标非指挥官真数） | 闸齐；728 原件未核 |
| 3 拉线 | evac-step3-prep-20261227.md；scripts/evac_step3.py 6,732B / c0c342bb76d4；scripts/evac_pullwire.py 4,623B / 5a73bb755a83 | 3,749B / 96b1c62dad34 | step3 16/16（judge_source 二值、switch_count=1、bus=wiring_only）；pullwire 12/12 judge_source=current | 本地齐；本体 judge_source grep=0，未入本体 |
| 3 回滚 | scripts/evac_rollback_drill.py 11,548B / 7af062675f37 | — | 21/21 原子翻转/旧面冻结/双写拒/崩溃恢复 | 本地齐 |
| 4 闭环 | evac-step4-prep-20261227.md；scripts/member_loop.py 4,174B / 36dc5d89f79f；scripts/evac_step4_prep.py 2,702B | 2,522B / aa692c499ffb | member_loop 12/12 mock_only=true；step4_prep 10/10 gates=12 | mock 齐；真支付未接 |
| 5 撤页 | evac-step5-prep-20261227.md；withdraw-check-20261227.md；scripts/withdraw_check.py 5,989B / 58f73a37d423 | 2,006B / 78f564283aae；2,295B / 1e1526dc897e | withdraw 10/10；本地面 pass=1/8 pending=7 | 本地 1/8；生产 7 件未回读 |
| 6 回读 | evac-step6-prep-20261227.md；scripts/evac_accept.py 1,784B / e6598da96e8c | 2,709B / 05eea750af1b | 10/10，current=missing_step6_commander_readback | **未到**，不销账 |

## 缺口（谁动才翻真数）

1. **生产 gw 只读核查路径未到**（CMD435 承诺、多次催）：D 类 membership_admin/sales_stopped/superset_ok/judge_source 仓内 grep=0，生产判定源头未亲核。等指挥官给路径，六弟只读补盘+真对账。
2. **真影子对账未跑**：合成 1,856/480 格不算真数；指挥官 728（704/24）原件未入仓未亲核。真对账 unattributed=0 才谈切判。
3. **矩阵 A/B 裁定未落字**：RESERVED_OFF_FACE 差异（variant diff16）归因依赖此裁。
4. **生产切判未放行**：单开关未入本体（grep=0），切判=保留域，等掌舵人亲批+冻结窗；此前影子/本地，生产零碰。
5. **第5步生产 7/8 未回读**：路由/DNS/重定向/邮件/帮助/错误 host/唯一购买面，等指挥官排格唯一操作人逐件取证。
6. **第6步指挥官回读未到**：evac_accept 硬闸 missing_step6_commander_readback，六弟不自销。
7. 首收/价格归掌舵人裁、法律闸先行；sellable=0、charging=false 不变。

## 判定

本地六步施工包与判定闸齐、亲跑全绿（12/12、12/12、16/16、16/16、21/21、12/12、12/12、10/10、10/10、10/10），但真数未翻：生产迁移 0、切判 0、真对账 0、第6步回读 0。下一步只等三件外部输入——指挥官只读路径+728 原件+矩阵裁定、掌舵人切判放行；本地不再刷原型件。
