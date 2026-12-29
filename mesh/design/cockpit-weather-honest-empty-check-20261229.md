# 驾驶舱天气诚实空本地施工核查 S1 2026-12-29

判定：待补——本地超集 stage 已施工亲测全绿，默认关零 fetch；真源/licence/总线路由/会员开关未定，未推未部署不开开关不首抓，`facade_ready=false` 不翻、example-numbers 不算清零。本地攒批交指挥官统一推，不弹卡。待主席验收，不自销账。

## 亲读与缺口（承 push-stage-s2-weather-source，topbar 19,965B）
原 stage 默认关、同源闸、强校验、新鲜度闸、诚实空态俱在，亲跑诚实空 36/36 + 天气源 23/23。亲读再发现可穿缺口：
1. 原型键穿校验：`condition_code='constructor'/'__proto__'`、`location='__proto__'`（auto）经原型链 truthy 放行，显面可出 undefined 文本。
2. endpoint 绕同源：`/\evil`、`/%2fevil`、`/%5cevil`、带 `#` 未拒，浏览器 URL 归一可变协议相对直连第三方；fetch 未设 redirect， 同源端点重定向可跟去外站。
3. provider 无超时：宿主 provider 挂起则请求永等。
4. 缓存返过期 ok：cacheMs 配置大于新鲜度闸时，命中直接返旧 ok 不复验。
5. fail-open 边角：`can_use` 为 `'false'/0/null` 非布尔 false 时不拒；now 为 NaN 时未来/过期比较全 false 放行；maxAge/cache/timeout 为 Infinity 闸失效；source 含双向控制字符（U+202E 等）可 spoof 来源注记。

## stage（`push-stage-s1-weather-honest-empty/`，超集覆盖 s2 同名 topbar，指挥官只推本 stage、勿双推同路径）
- `public/js/topbar.js` 20,873B md5 `644bbbfc…`：hasOwnProperty 闭合查表（LOCS/WEATHER_CONDITIONS/normalizeLocation）；endpoint 拒反斜杠/控制符/`#`/`%2f`/`%5c` 起头；fetch `redirect:'error'`；provider 超时竞速具名 `weather_timeout`；缓存命中先复验新鲜度、过期删缓存重抓（命中仍返原对象保去重同一性）；`can_use` 出现且非 true 即 `weather_not_entitled`；now 非有限具名 `weather_now_invalid`；maxAge/cache/timeout 非有限回默认；cleanLabel 拒零宽/双向控制字符。
- `scripts/test-topbar-honest-empty-hardening.mjs` 3,475B md5 `36d5351d…`（新增）；诚实空回归 1,235B `765f4e49…`、天气源回归 6,229B `37254882…` 随行未改。

## 验证亲跑（全 mock，零外抓）
- `node --check` 绿；硬化测 **29/29**：原型键 9、can_use 非 true 4+true 放行、now NaN、Infinity 新鲜度闸、双向字符、endpoint 绕同源 6 拒零 fetch、同源正常+redirect error、默认关零 fetch+compute 诚实空无温度数字、provider 超时、缓存过期复验重抓。
- 回归：诚实空 **36/36**、天气源 **23/23**（缓存复验首版破对象同一性 22/23，已订正保同一性后全绿，具名不藏）。
- 生产件 grep 无 http 地址/定位调用/Authorization。

## 待指挥官（本件不预设）
真源选型+licence、三源锁、总线路由名、会员开关名/档位、UA 注册、宿主注入 endpoint 一行接线、推仓远端重对齐（勿整件覆盖 index.html）、白天 12:00–20:00 部署回读+截图矩阵无假温度，才算 example-numbers 清零一证。

硬闸不变：sellable=0、charging=false、price=null、purchasable=false、facade_ready=false、三锁 0/19、真数 0/118。
