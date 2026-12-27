# 会员骨架缺口施工一批（S2 `liudi-member-skeleton-s2-1227`，2026-12-27）

begin ack/taken 2026-12-27 13:55:31 北京时间，延迟 22.26 秒，latency_unknown=false，开工行 13:55:33 落开关账两行齐；交付行未投不冒充。不自销账，待主席验收。本地施工，未部署、未切流、未收费，sellable=0、charging=false。

定版：四系统；支付改造成会员同一系统，档位/目录/权限开关全在会员；总线只拉线验票 fail-closed；内部可信默认放行，外部会员开关；保留域（切判/首收/价格）停掌舵人。

## 本批施工实物

- `scripts/member_skeleton_code.py` 4,356B，sha256 `8ecff882…38cb`，亲跑 `--selftest` **13/13 exit 0**。
- 目录唯一源：`catalogue()` 出四档目录价（配置驱动，改价判定不变实测过），停售时 sellable=0。
- 开关目录判定：档位够才开；`matrix_social`/`call` OFF_RESERVED、`strategist_api` NEVER_SOLD 含管理员全关；内部可信默认放行；未知开关/档位拒。
- 判定单开关：`judge_source` current/membership 二值，切 membership 无掌舵人批准拒（cutover_needs_james），switch_count=1、dual_write=false 永不双写。
- 影子对账面：`shadow()` 出 total/diff/unattributed，样本 3 格 diff=0 unattributed=0。
- 总线验票：`bus_verify` 只认 judge=membership，缺失 fail-closed，bus_role=wiring_only。
- 既有闭环复跑：`member_loop.py --selftest` 12/12 mock_only（选档→mock 落账→自动开开关→退款宽限→到期降级）。

## 缺口谁动

1. 本体接线：唯一操作人把目录唯一源+judge_source 单开关套入本体（仓内 judge_source 现 grep=0），typecheck/测试后影子真对账 unattributed=0。
2. 生产切判：掌舵人放行+冻结窗才翻 judge_source；此前生产零碰。
3. 真支付/首收/价格：法律闸+掌舵人裁，sellable=0 不变。
4. 指挥官回读（撤离第6步）与生产 gw 只读路径仍欠，六弟不自销。

边界：只本地代码+落件，未改本体，未部署收费，未推仓发信，未碰生产/D1/凭证，未删件。请主席整批推仓。
