# TN/ET 路径只读探活（S3夜线补位，2026-12-28）

判定：待补——四路只读探活均未取得 HTTP 状态，不能证实同响应/重定向；不预断、不改卡、不删卡。承 official13 门面裁定准备表 B 类 TN、C 类 ET 两处「裁前只读探活」欠项。

## 探活对象（真卡亲核）

- TN `data-gov-tn-tunisia-open-data` 3 卡：`official_door`/`endpoint` 两值——`https://data.gov.tn/fr/api/3/action/package_search?rows=5`（1 卡）vs `https://data.gov.tn/api/3/action/package_search?rows=5`（2 卡，其中 1 卡字段名 endpoint）。卡面自记历史探活全 RemoteDisconnected、entries=0、licence conditional per dataset unverified。
- ET `data-gov-et-ethiopia-open-data` 5 卡：`official_gate` 两值——`https://www.data.gov.et`（1 卡，注记含 www/root/http/opendata variants also probed）vs `https://data.gov.et`（3 卡，注记含 package_search/package_list/status_show/root/http/www/opendata/data.json variants also probed）；1 卡缺值。卡面 licence 记 portal unreachable。

## 本轮只读探活实数（2026-12-28 23:10 CST 前后，公开只读 GET 语义，无 key、未注册、未抓数据本体）

| 路径 | 结果 | HTTP 状态 |
|---|---|---|
| TN `/fr/api/3/action/package_search?rows=5` | 网络错误（DNS/超时/连接拒绝类，未细分） | 无 |
| TN `/api/3/action/package_search?rows=5` | 网络错误（同上） | 无 |
| ET `https://www.data.gov.et` | URL 不可解析 | 无 |
| ET `https://data.gov.et` | URL 不可解析 | 无 |

- 四路 0/4 取得 HTTP 状态；TN 两路径是否同响应、ET www 是否重定向裸域，本轮均未证实，不以失败冒充门户不存在（出口/解析失败与源站状态不可分）。
- 与卡面历史一致：TN 历史全 RemoteDisconnected、ET portal unreachable；本轮无新活证，official 锁不推进。

## 裁定建议（等指挥官，不自裁）

1. TN：维持准备表推荐取无语言前缀 API 路径为 official_gate 候选，但标注 unverified；活证须换出口/时段复探两路径同响应后再翻 official 面。
2. ET：维持取多数裸域 `data.gov.et` + API 路径候选，www 重定向未证实前不写重定向结论；复探须先过解析关。
3. 两源归一（改卡）与探活解耦：归一只清 field_conflicts，不等于 official 锁通过；三锁仍逐源核。

硬闸不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、商用双过 0。未改卡、未删卡、未首抓数据本体、未注册、未部署。待主席验收，不自销账。
