# 语言服务端记忆样机 · 2026-12-27（S2）

代码 `liudi-lang-server-mem-s2-1227`，S2。不自销账，待指挥官验收。只收尾、未弹新卡。
开工登记：ack 2026-12-27 07:44:40、taken 07:44:41 北京时间，真延迟 51.07 秒，latency_unknown=false，开工行 07:44:42。
亲核真数：sb434 fetch 后 HEAD=origin/main=`0d530b94`（LIUDI076 回执 CMD433）、工作树脏 0；triad all PASS；REFERENCE 24,659B 子弹头 grep 1、行126（08:00 窗再核）。

## 判定

本地样机建成并亲跑自测过——服务端偏好列模拟（内存+JSON 文件）、跨设备恢复、未登录只本地、非法拒、缺词回退 en 全通；**未建真表、未部署、未改驾驶舱本体，语言面偏差二（no_server_memory）生产仍未闭合**，样机供指挥官排格施工验收。sellable=0、charging=false。

## 实物

- 脚本 `wiki/scripts/lang_server_mem.mjs` 7,010B，sha256 `c2edbd9d…162e`；`node --check` 过。
- 自测亲跑 exit 0：`selftest ok pass=18 fail=0 supported=12 first_batch=7 default=en server_memory=proto sellable=0`。

## 样机面

- 12 语白名单 en/zh/ja/ko/de/fr/es/it/pt/nl/sv/pl，与 sb434 `public/js/i18n.js` 词表对版；首批 7 种（en/zh/es/de/fr/ja/ko）为子集；默认 en、缺词回退 en、双缺回 key。
- `LocalePrefStore`：内存 Map + JSON 文件落盘模拟服务端偏好列（user_id → {locale, updated_at}），新实例读同一文件即跨设备恢复路径。
- 总设置唯一入口对接签名：
  - `onSettingsLocaleChange({store, userId, locale, localCache})` — 登录写服务端列+本地缓存（`server+local`）；未登录只本地（`local_only`，服务端零行）；非法/空语言拒，两面都不写。
  - `loadSettingsLocale({store, userId, localCache})` — 登录优先服务端列（source=server），无行回退本地缓存，再无默认 en；服务端脏行/本地脏值不采信、回退 en 并标 source。
- 自测 18 项覆盖：白名单12/首批7子集/默认en、登录写服务端、本地缓存同步、跨设备新实例恢复、未登录只本地+读本地、非法与空拒、空默认、脏行/脏缓存回退、翻译命中/缺词回退/双缺回key/非法语言回en、改语言覆盖旧行后跨实例读回。

## 边界与下一步

- 只做本地样机：未建真表、未接 API/MCP、未部署、未改仓内本体、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。
- 入生产须指挥官排格点名唯一操作人：偏好列建表→总设置行读写接线（唯一入口，承语言第二入口撤除补丁）→跨设备真机回读。扩 5 种语言落字仍待指挥官。
