# 驾驶舱本体件（2026-12-27，S4 liudi-cockpit-body-s4-1227）

判定：本体顶栏天气接新天气器官路由补丁副本实测 8/8 过；本体未改、真数未翻，sellable=0、charging=false。不自销账，待主席验收。

## 开关账
- begin ack 2026-12-27 14:29:20、taken 14:29:21 北京时间，延迟 19.27 秒，latency_unknown=false，ledger_start 14:29:23 两行齐；交付行未投不冒充。

## 照图纸找的真缺口
- 图纸：顶栏品牌/时间/天气，天气真源未接诚实显待接不伪造；内部功能接 gw 总线，天气器官 MET 主源。
- 现状亲核仓头 `1612b60b`：本体 `public/index.html` 150,499B，五中心/两群成员列表/会员账号栏目/可视化画布/双协议/语言按钮 12 均已在，id 684 唯一重复 0，script 229 缺失 0。
- 真缺口：本体顶栏 `public/js/cockpit-header.js`（5,563B）天气仍走旧 `POST /cockpit/api/call` health.weather 面，且要求 condition+freshness；新天气器官路由 `GET /cockpit/api/weather?city=` 回 temp_c/source/observed_at/attribution，本体从未调用。贾维斯面已接新路由，本体面没接，两面不一致。

## 补丁（副本实测，不改本体）
- 补丁 `scripts/cockpit_body.patch` 3,830B，sha256 `9b025696…5f68`，目标 `public/js/cockpit-header.js` 5,563B→5,772B。
- refreshWeather 改同源 `GET /cockpit/api/weather?city=lat,lon`（坐标 4 位小数、credentials same-origin），不再走旧 health 面。
- weatherView 认 observed_at 为 freshness、condition 可选（器官不回 condition 时只显温度），仍要求 temp 数值+source+时间齐全才显，缺一诚实待接不伪造。
- attribution 进 title（CC BY 4.0 署名）；坏坐标零请求；路由 503/传输错保持待接标签。
- 实测：node --check 过；mock 8/8（器官读数显、温度标签、缺源待接、坏温度待接、路由 URL 城市 4dp、刷新显温、503 诚实待接、坏坐标零请求）。
- 本体 `git apply --check` 过未套入；干净副本 git apply 后逐字节 cmp 一致；本体 index/header 施工前后 sha256 一致未动。

## 缺口谁动
- 唯一操作人套补丁入本体→配天气器官 UA→部署点顶栏真温度+署名回读截图才销账；掌舵人不用动手，付费源才停他。

## 边界
- 只补丁副本+mock 实测+落件，未改本体，未首抓，未部署收费推仓发信，未碰生产/D1/凭证，未删件（scratch 已清理）。请主席整批推仓。
