# 任务中心门牌补丁实测 2026-12-27

判定：补丁副本实测过（五中心 5/5、id 唯一重复 0），本体未改、真数未翻，sellable=0。不自销账，待主席验收。

## 接单
- 开关账 begin ack 2026-12-27 13:25:14、taken 13:25:15 北京时间，延迟 19.9 秒，latency_unknown=false，开工行 13:25:16 两行齐；交付行未投不冒充。

## 亲核实数
- 本体 `public/index.html` 142,367B sha256 前缀 `7a9b6ba35ed8`：技能/数据/创作/会员中心各 2，任务中心 0，task-center 0；本体五中心 4/5。
- `task_code.py --selftest` 12/12 exit 0，sellable=0 charging=false deployed=false。
- `task_center_gap.py` exit 0：doorplate 4/5、task_js=false、overview_anchor=false、backend=true、voice=true、closed=false。

## 补丁副本实测（/tmp 副本，未入本体）
- 导航技能锚点后补任务中心锚点；`</body>` 前补门牌三行（head/容器/msg）+ defer script 标签。
- 副本 142,657B（+290B）sha256 `e6d0347b…80f67`：任务中心 2、head 2、id 665 唯一 665、重复 0、五中心全在 5/5。

## 缺口谁动
1. 指挥官裁档位口径（free 默认开 vs entitlement medium/draft）+ 点名唯一操作人。
2. 唯一操作人照补丁入本体 + 新建 membership-task-center.js + 总览锚点改指，施工后回读 5/5。
3. 掌舵人不用动手；收费保留域，sellable=0。

边界：只读亲核+副本实测+落件，未改本体，未部署，未收费，未推仓，未发信，未碰生产/D1/凭证，未删件。
