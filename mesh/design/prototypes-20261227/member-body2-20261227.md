# 会员本体二 · 宽限真源接线补丁（2026-12-27）

判定：补丁副本实测过，本地准备明标；本体未改、真数未翻，sellable=0、charging=false。不自销账，待主席验收。

## 图纸行
会员图纸「会员信息账号栏目：一表看全部 …/到期/宽限」+「到期退款宽限后收回」。
现状亲核仓头 f4685264：账号栏目名称/宽限两列已入本体，后端取 `center.grace_until`，但会员中心面 `planMemberCenterFace` 未暴露该字段，宽限列永远诚实 null——真缺口在本件补。账本单源 summary.paid_term 已有 grace_ends_at/state/grace_days_remaining（默认7天可配置）。

## 补丁
`scripts/member_body2.patch` 2,087B，sha256 b99728f0…ec4f，两文件：
- `membership-member-center-face-core.ts`：暴露 `grace_until`（=paid_term.grace_ends_at）、`paid_term_state`、`grace_days_remaining`；不重算权益，无源诚实 null。账号栏目后端现取字段自动接上真源，零改动。
- 单测加宽限真源一例：到期 2027-12-02 → grace_until 2027-12-09、state=active、grace_days_remaining=null；未注册三字段全 null 不伪造。

## 实测
- vitest 副本 8/8 过（会员中心5 + 账号栏目3），exit 0。/tmp 满改走工作区 TMPDIR。
- 本体 `git apply --check` 过未套入，本体工作树干净未动。

## 缺口谁动
唯一操作人套补丁入本体 → 部署管理员真名单宽限列回读+截图才销账。首收/价格/法律闸归掌舵人，掌舵人不用动手。

## 开关账
begin ack 2026-12-27 14:31:15、taken 14:31:16、ledger_start 14:31:17 北京时间，延迟 24.91 秒，latency_unknown=false，两行齐；交付行未投不冒充。
