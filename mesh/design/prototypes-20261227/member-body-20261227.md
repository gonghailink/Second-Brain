# 会员本体件 · 账号栏目名称/宽限两列补丁（2026-12-27）

判定：补丁副本实测过，本地准备明标；本体未改、真数未翻，sellable=0、charging=false。不自销账，待主席验收。

## 图纸行
会员图纸「会员信息账号栏目：一表看全部 账号/名称/档位/状态/已开通开关/未开通/到期/宽限」。
现状亲核仓头 1612b60b：账号栏目已入本体（搜索/档位筛选/四档汇总/点行详情齐，member_accounts 接 users+canUseMany+会员中心真源），但缺名称、宽限两列，状态无「宽限中」。

## 补丁
`scripts/member_body.patch` 7,052B，sha256 404dda7c…7711，四文件：
- `membership-accounts-face-core.ts`：行注入 name/grace_until；到期但宽限未满状态=宽限中；新增 grace_count；无源诚实 null，不重判权益，非管理员不漏名单不变。
- `cockpit-ui-backends-batch10.ts`：users 查询带 name 真源；grace_until 取 center.grace_until，无源 null 不伪造。
- `public/js/membership-accounts.js`：表加名称/宽限两列（七列），搜索含名称，名称转义。
- 单测加名称/宽限一例。

## 实测
- vitest 副本 3/3 过（非管理员不漏、已开通/未开通/已到期、名称/宽限中/grace_count/null 诚实）。
- node --check 过；mock 渲染名称搜索命中、宽限日期显示、名称转义、无关账号过滤，RENDER_OK。
- 本体 `git apply --check` 过未套入，本体工作树干净未动。

## 缺口谁动
唯一操作人套补丁入本体 → grace_until 接会员中心宽限真源（现 center 未暴露，诚实 null）→ 部署管理员真名单回读+截图才销账。首收/价格/法律闸归掌舵人，掌舵人不用动手。

## 开关账
begin ack 2026-12-27 14:29:19、taken 14:29:20、ledger_start 14:29:23 北京时间，延迟 19.85 秒，两行齐；交付行未投不冒充。
