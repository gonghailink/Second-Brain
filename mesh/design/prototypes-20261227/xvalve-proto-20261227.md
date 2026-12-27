# X 订阅阀门样机（2026-12-27，S6）

判定：本地纯逻辑样机建成并亲跑自测 13/13 过；不真订阅、不联网、不发信、未接用量面，开关默认关，sellable=0。

## 实物
- 脚本 `wiki/scripts/xvalve_proto.py` 6,186B，sha256 `8f7b8bad…c201c`
- 复跑：`python3 wiki/scripts/xvalve_proto.py --selftest`
  → `selftest ok pass=13 fail=0 bands=5/3/1+title/stop switchDefault=off sellable=0`，exit 0

## 口径（James 2026-12-12 用量防爆护栏）
- X 订阅每天每类一封汇总（每类至多一封，自测覆盖）。
- 条数阀门随用量分档：常态（<80%）每类前 5 条带摘要；80% 前 3 条；90% 前 1 条只带标题；95% 停汇总、只保异常（异常单独成封，无异常不发）。
- 异常永不被条数阀门吞掉：90% 档未入选异常补进本类封尾并标 `overflow_anomaly`。
- 开关默认关 fail-closed：未开开关一律不汇总；用量未知/非法同样拒，不猜档位。

## 边界
- 用量百分比由调用方喂入，本样机不查 CF/D1 生产用量、不冒充自动阀门已接通；自动喂数/动作未装（承既有登记）。
- 未真订阅任何 X 账号、未抓取、未发信、未改仓内本体、未部署、未收费。
- 入生产须指挥官排格：用量面接线（80/90/95 档来源）、订阅类别定版、开关行入会员表与档位、唯一操作人施工+回读。
- delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。不自销账，待指挥官验收。
