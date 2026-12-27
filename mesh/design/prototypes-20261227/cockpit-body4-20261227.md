# 驾驶舱本体四 · 顶栏天气预置城市设置面（2026-12-27）

- 线：S4 `liudi-cockpit-body4-s4-1227`，不自销账，待主席验收。不改本体。
- 开关账 begin ack 2026-12-27 14:36:23、taken 14:36:24 北京时间，延迟 24.37 秒，latency_unknown=false，ledger_start 14:36:26 两行齐；交付行未投不冒充。
- 图纸行：驾驶舱图纸全息面「顶栏品牌、时间、天气；天气真源未接时诚实显待接，不伪造温度」+ 天气器官选城市一次缓存坐标口径。
- 真缺口亲核仓头 `da296251`：本体 `public/index.html` 153,432B；顶栏天气只有点按浏览器定位一条路，定位被拒/无定位设备永远「天气待接数据源」，无预置城市设置面（本体 `PRESET_CITIES` grep 0）。

## 补丁（副本实测，本体未套）
- 补丁 `scripts/cockpit_body4.patch` 4,812B，sha256 `73a93216…45f`，只改 `public/js/cockpit-header.js`。
- 七预置城市（上海/北京/香港/Singapore/Tokyo/London/New York，坐标 4 位小数缓存表，零地理编码外拉）；顶栏天气旁加城市选择（定位+七城，aria 完整，点击不冒泡触发定位）；选城存 `sb-weather-city` 并同源走 `/cockpit/api/weather?city=lat,lon` 真源路由；开机有存城自动刷新；选回定位清存。
- 诚实闸不变：温度+源+时间齐才显，503/失败保留待接不伪造，署名进 title。
- 实测 mock DOM 10/10 exit 0（七城/坐标范围/未知城 null/选择面/持久化/4dp URL/真源温度渲染/选城保持/失败待接）；实测抓到 mount 内 locale 未定义真 bug 已修再跑全过；node --check 过。
- 本体 `git apply --check` 过未套入；本体 cockpit-header.js/index.html sha256 施工前后一致，git status 干净。

## 缺口谁动
唯一操作人套补丁入本体→配天气器官 UA→部署选城真温度+署名回读截图才销账；城市表扩容/用户级城市存储下一件。掌舵人不用动手，付费源才停他。

边界：只补丁副本+mock+落件，未改本体，未首抓，未部署收费推仓发信，未碰生产/D1/凭证，scratch 已清理。sellable=0、charging=false，真数未翻。请主席整批推仓。
