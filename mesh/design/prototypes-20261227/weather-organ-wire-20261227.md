# 天气器官接线（2026-12-27）
判定：MET Norway 天气器官接线补丁副本实测 16/16 过；本体未改、未首抓、真数未翻，sellable=0、charging=false。

## 开关账
- begin ack 2026-12-27 14:17:10、taken 14:17:11 北京时间，延迟 17.63 秒，latency_unknown=false，ledger_start 14:17:12 两行齐；交付行未投不冒充，不自销账。

## 现状亲核
- 本体路由已在：`GET /cockpit/api/weather?city=`（weather-route-core），但 cockpit-auth 未传 fetchWeather 真源，永远 503 诚实 `--°`。
- 真 bug：路由回 `tempC`，贾维斯 applyWeather 读 `temp_c`——接了真源也显不出。补丁加 `temp_c` 别名双回。
- 旧 weather-core 走 Open-Meteo 免费档（非商用不过闸，见 weather-organ 核查），本器官主源改 MET Norway 全球免费可商用 CC BY 4.0 无钥匙。

## 补丁（副本实测，本体未套）
- `scripts/weather_organ_wire.patch` 13,410B，sha256 `d2c6f276…9677f`；本体 `git apply --check` 过，本体无 weather-organ-core 文件未动。
- 新增 `src/lib/weather-organ-core.ts`：MET compact 端点固定主机（防 SSRF）、坐标 4 位小数、真实 User-Agent 必填（未配置抛错→路由 503，不伪造 UA）、Expires 缓存未过期零外拉、过期 If-Modified-Since+304 复用、同坐标请求合并、署名 `Weather data: MET Norway (CC BY 4.0)`、坏载荷/源故障抛错不造温度。
- 城市→坐标：预置常用城市表（Oslo/London/Paris/Berlin/New York/Toronto/Tokyo/Beijing/Shanghai/Sydney）或用户设置缓存的 `lat,lon`；不每次现查地理编码（Nominatim 公共口 1 请求/秒纪律）；未知城市不外拉直接拒。
- `cockpit-auth.ts` 接线：器官单例（缓存跨请求存活），UA 读 env `WEATHER_USER_AGENT`（应用+版本+联系方式）；未配置时诚实 503，配置后才真拉。
- 路由回包加 `temp_c` 别名对齐贾维斯面。

## 实测（mock only，未首抓）
- vitest 副本 `weather-organ-core 8/8 + weather-route-core 8/8 = 16/16` exit 0：坐标解析、UA 缺失拒、未知城市零外拉、mock 读数+UA 头+4 位坐标+署名、缓存零外拉、过期再验 304、坏载荷/源故障拒、路由 temp_c。
- tsc 全仓有既有 capture 面错误（ExecutionContext 等），本批文件零错明标，不冒充全绿。
- /tmp 满 100%，TMPDIR 改工作区副本跑，副本已清。

## 缺口谁动
- 主席裁：`WEATHER_USER_AGENT` 联系方式落字（不写私人邮箱进仓）；城市设置面接 loadWeather（总设置选城市一次缓存坐标）。
- 唯一操作人：套补丁入本体→配 UA→部署→真温度回读+截图+署名面→evidence 重生才销账；NWS 美国辅源交叉另批。
- 掌舵人：付费源才停他；免费路不用动手。

边界：只补丁副本+mock 实测+落件，未改本体，未首抓天气数据，未部署收费推仓发信，未碰生产/D1/凭证，未删件。请主席整批推仓。
