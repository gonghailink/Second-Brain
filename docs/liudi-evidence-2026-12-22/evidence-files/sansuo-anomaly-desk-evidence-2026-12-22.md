# S3 采集异常台证据 2026-12-22（待指挥官验收，不自销账）

## 真功能
- 异常登记校验：12 类（licence-blocked/category-unassigned/schedule-gap/missing-value/stale-vintage/unit-mismatch/divergence-major/schema-drift/duplicate-row/out-of-range/quota-stop/source-unreachable）、13 字段白名单；自报 severity/autoFix/captureAllowed/paid/registered/凭证类（嵌套也拒）整条拒。
- 严重度推导不信自报：类型基础档 + 受影响占比 ≥10% 升一档、≥50% 升两档封顶 critical（提案口径）；占比未知恒 null 不垫数。
- 升级到期判定：open 超提案线（critical 0h/high 24h/medium 72h/low 168h）标 escalateDue 升级报指挥官；acknowledged/escalated 不重复到期。
- 永不自动修复、永不自判解决：resolved-awaiting-acceptor 须 rulingRef 且解决人≠发现人，只到待验收人判定。
- 登记闸：同 id 同字段幂等、异字段冲突停闸不覆盖；同源同型同证据不同 id 点名疑似重复。
- 停闸建议：critical 未决或 licence-blocked 未决 → haltRecommended=true；台永不放行，captureAllowed 恒 false。
- CLI：无参生成台账 JSON+MD；`--check entry.json` 只校验不写（自报 severity 样例实跑拒收 exit 1）。

## 现状真数（种子只登记已实查异常，合成不入真账）
- 异常 3 件全 open 未决：OECD 许可未核清 licence-blocked（high）、失业率试点类目未归属 category-unassigned（medium）、悉尼轮次早上窗未覆盖 schedule-gap（medium，迟滞 4h）。
- 占比未知 3/3（affectedRows=null）；升级到期 0（年龄未达提案线）；停闸建议 true。
- 完整三锁 0/17、本地登记 0/83、首抓未行、未付费、未联网、未部署。

## 实物
- 核心 sansuo-anomaly-desk-core.mjs 11,834B sha256 `13df8045`
- 台账 sansuo-anomaly-desk-2026-12-22.json 1,919B sha `ef24291c` + .md 931B，核心实跑生成回读对版
- 验证 verify-sansuo-anomaly-desk.mjs 3,940B sha `f2b2901f`：实跑两遍均 33 pass / 0 fail，记账后回读复跑见开关账

## 边界
`ruling=null`、`captureAllowed=false`、`firstCaptureDone=false`、`paid=false`、`productionReady=false`、`selfClosed=false`、网络 0。严重度基础档/占比升档/升级线均为提案口径。

## 待指挥官裁
12 类与严重度基础档定版、占比升档阈值、升级线时长、停闸建议与首抓放行关系、真异常入台与处置落点；付费/商用停报 James。
