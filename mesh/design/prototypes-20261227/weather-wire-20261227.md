# 天气接线准备实测（2026-12-27）
判定：接线补丁副本实测 16/16 过，本地准备明标；未改本体、未接真源、真数未翻，sellable=0、charging=false。

## 开关账
- begin ack 2026-12-27 13:48:31、taken 13:48:32 北京时间，延迟 21.66 秒，latency_unknown=false，两行齐；交付行未投不冒充，不自销账。

## 实物
- 接线代码 `scripts/weather_wire_code.py`，亲跑 16/16 exit 0；旧逻辑 `weather_code.py` 复跑 4/4。
- 补丁副本 `/tmp/weather-wire/app.js` 81,717B（本体 80,608B 未动，哈希复核不同仅副本改），副本 verify.py 过（93/93、5/5 verdict=过）。

## 接线面（副本实测）
- `loadWeather(city, fetchImpl)` 同源读 `/api/weather?city=`，不直连第三方、不暴露数据源/会员地址。
- `applyWeather` 校验 temp_c 范围，显温度+source+observed_at，数带标签；顶栏 `#weather` 与天气面同步更新。
- 失败/HTTP 非 ok/抛错/无城市/坏温度一律回落 `--°` 诚实占位，禁硬编码兜底温度；0° 真值正常显。
- 手动值仍标 manual、wired=false，不冒充实时。
- 总线器官契约：城市必填（未授权不定位）、缓存 TTL 配置可调不写死、付费源 stop_for_james、缺数诚实。

## 缺口谁动
- 唯一操作人套补丁入本体（app.js 三处）→重拍截图→evidence 重生；总线天气器官施工+免费源许可/限额核查（Open-Meteo 类免钥匙源）；城市设置面接 loadWeather。
- 付费源停掌舵人；掌舵人不用动手。

边界：只补丁副本实测+落件，未改本体，未部署收费，未推仓发信，未碰生产/D1/凭证，未删件。请主席整批推仓。
