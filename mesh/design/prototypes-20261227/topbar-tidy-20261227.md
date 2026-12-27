# 顶部收纳补丁副本（2026-12-27）

判定：顶部按钮收纳补丁副本实测过；本体未改、真数未翻，sellable=0、charging=false。

- 开关账 begin ack 2026-12-27 13:50:27 北京时间、taken 同刻，延迟 23.8 秒，latency_unknown=false，开工行 13:50:29 两行齐；交付行未投不冒充。
- 根因亲核：`#top` flex-wrap:wrap，顶栏 20 个按钮（media/remind/market/me/sources/erp/charts/key/groups/team/work/meaning/junshi/status/privacy/notify/help/mode/settings/lang）挤成两行压 catRail 标题。
- 补丁副本 `/tmp/topbar-tidy`：顶栏改 nowrap，保留 Groups/Team/Settings/EN中文 4 个常显 + 新增「更多 More」入口，其余 16 个按钮原 id 原样移入 `#topMenu` 抽屉（默认 hidden，点开互斥、点任一按钮自动收起），处理器 id 不变不断线。
- 副本 index.html 18,069B（本体 16,875B）；补丁 `scripts/topbar_tidy.patch` 10,842B sha256 `a533c502…5b62`（a/b 仓内路径）。
- 副本亲跑 verify.py exit 0：93/93、5/5 verdict=过，deployed=False charged=False；干净副本 git apply 后与补丁副本逐字节 cmp 一致、verify 复跑过。
- 本体未改：index.html sha256 `d71ce411…da1` 前后一致。

缺口谁动：唯一操作人套补丁入本体→重拍截图→evidence 重生，主席验收才销账；天气 `--°` 真源另线；掌舵人不用动手。

边界：只副本实测+落件，未改本体，未部署收费，未推仓发信，未碰生产/D1/凭证，未删件。请主席整批推仓。
