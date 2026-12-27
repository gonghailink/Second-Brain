# 天气器官免费源核查（2026-12-27）
判定：免费源有真路——主源 MET Norway 全球免费可商用，辅源 NWS 美国免费；Open-Meteo 免费档非商用，驾驶舱收费/广告场景不能白用，付费停掌舵人。未接真源、未首抓、真数未翻，sellable=0、charging=false。

## 开关账
- begin ack 2026-12-27 13:53:19、taken 13:53:20 北京时间，延迟 23.56 秒，latency_unknown=false，开工行 13:53:21 两行齐；交付行未投不冒充，不自销账。

## 三源核查（官方页为准）
| 源 | 覆盖 | 免费/商用 | 钥匙 | 限额/纪律 | 署名 | 判定 |
|---|---|---|---|---|---|---|
| MET Norway Locationforecast 2.0 | 全球，至 9 天 | 免费，含商用/付费应用/广告收入，CC BY 4.0（另 NLOD 2.0） | 无钥匙 | 必须真实 User-Agent（应用名+版本+联系方式）；坐标最多 4 位小数；守 Expires/Last-Modified 缓存，未过期不重拉；>20 请求/秒须另议 | 必须 credit MET Norway，可放易找页面，可译文案 | **主源过** |
| NWS api.weather.gov | 美国及领地 | 开放数据免费任意用途，美国政府公共服务不收费 | 无钥匙，须 User-Agent | 合理限流数值不公开，超限报错约 5 秒后可重试；代理更易触限，须缓存 | 公共领域口径，仍标 source | **美国辅源过** |
| Open-Meteo Free API | 全球 | 免费档**仅非商用**；订阅/广告网站应用算商用，商用须付费计划 | 免费无钥匙，商用客户口+钥匙 | <10,000/日、5,000/时、600/分，定价页另列 300,000/月；无可用性保证 | 数据 CC BY 4.0 必须署名 | **免费档不过商用闸** |

## 城市转坐标
- MET 官方建议地名查坐标用 GeoNames 或 OpenStreetMap Nominatim。
- Nominatim 公共口：全应用合计绝对最多 1 请求/秒，须真实 User-Agent/Referer，显示 OSM 署名，数据 ODbL 相同方式共享；禁自动补全、批量、转售地理编码结果；条款可无通知变更，付费用户场景慎依赖。
- 器官打法：用户在总设置选城市一次→坐标缓存进用户设置（4 位小数）→天气只按坐标拉；不每次请求现查城市，不做自动补全；城市表可预置常用城市坐标避开公共地理编码限额。

## 器官施工口径（接 weather-wire）
- 总线器官同源 `/api/weather?city=` 背后：城市→缓存坐标→MET compact→回 temp_c/source/observed_at；美国坐标可 NWS 交叉/兜底。
- User-Agent 用团队应用名+版本+公开联系页，不伪造、不随机；联系方式落字待主席定（不写私人邮箱进仓）。
- 缓存：守 Expires，未过期零外拉；过期带 If-Modified-Since；同坐标合并请求；失败回落 `--°` 诚实占位，禁硬编码温度。
- 署名面：天气面显 source，关于/鸣谢页放 MET Norway CC BY 4.0 credit；派生计算须标 derived、非 MET 责任。
- 开关：天气器官挂总线受会员开关管辖，内部不设权限；付费源（Open-Meteo 商用计划等）stop_for_james，不自开。

## 缺口谁动
- 唯一操作人：总线天气器官施工（MET 主源+NWS 辅源+缓存+署名面）→城市设置接 loadWeather→真值回读截图→evidence 重生。
- 主席裁：User-Agent 联系方式落字；是否预置城市坐标表。
- 掌舵人：付费源才停他；免费路不用动手。

## 出处
- MET FAQ：https://api.met.no/doc/FAQ
- MET GettingStarted：https://api.met.no/doc/GettingStarted
- MET Locationforecast HOWTO：https://api.met.no/doc/locationforecast/HowTO
- NWS API 文档：https://www.weather.gov/documentation/services-web-API
- Open-Meteo 条款：https://open-meteo.com/en/terms
- Open-Meteo 定价：https://open-meteo.com/en/pricing
- Nominatim 使用政策：https://operations.osmfoundation.org/policies/nominatim/

边界：只查官方文档+落件，未首抓天气数据，未改本体，未部署收费，未推仓发信，未碰生产/D1/凭证，未删件。请主席整批推仓。
