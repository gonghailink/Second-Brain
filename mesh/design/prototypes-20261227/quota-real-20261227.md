# 额度双账真数 2026-12-27

- 工单：liudi-quota-real-s1-1227（S1），不自销账，待主席/指挥官验收。
- 开关账：begin ack 2026-12-27 12:54:23 北京时间、taken 12:54:24，延迟 17.52 秒，latency_unknown=false，开工行 12:54:25 落账（ack/taken 两行齐）。
- 亲跑：`usage_meter.py snapshot` 与 `report` 12:54:39 北京时间，源 subscription-status status；`dualcheck_code.py` 自测 19/19 exit 0。

## 真数（12:54:39 北京时间）
- 免费周额度：100.0%（已用满），重置 Dec 27 at 5:14 PM CST，即今日 17:14 北京时间。
- 额外额度：已用 12.0%，剩余 270.0 亿词元。
- has_subscription=false。
- 与上一快照（12:02:28）差：免费 +0pp、额外 +0pp、剩余 +0 亿——约 52 分钟读数未动，照实记，不冒充实时扣减。

## 判定
- 17:14 刷新未到（核查时 12:54，距刷新约 4 小时 20 分），刷新后须复读确认免费额度回落，不提前报已刷新。
- 周额度口径照定版：不因周额度降速停工，CF 读写护栏照旧盯；本件只读数。
- sellable=0、charging=false、true_number_flipped=false，未部署、未收费、真数未翻。

## 下一件
- 17:14 后复读 snapshot 对版刷新；双账检查点照常报 token×实物。

边界：只读核查+落件，未改配置、未推仓、未发信、未碰 D1/凭证、未删件。
