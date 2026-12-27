# 聚合搜索样机（2026-12-27，S2 liudi-search-proto-s2-1227）

判定：本地纯逻辑样机建成并亲跑自测 18/18 过；未接总线、未部署、不真抓取、未收费，sellable=0、charging=false、facade_ready=false。不自销账，待指挥官验收。

## 实物
- 脚本 `wiki/scripts/search_proto.mjs` 7,890B，sha256 `a03a52c5…3b35`
- 本件 `wiki/search-proto-20261227.md`

## 口径（承定版）
- 搜索走国际化路线：取消国内搜索引擎及国内相关，nexus-search 只用国际引擎与国际站点，国内全剔（James 2026-12-13）。
- nexus-search 现状只上链接层、直接抓取未通——样机照此分层，不冒充抓取已通。

## 样机五面
1. **国际引擎登记表**：google/bing/duckduckgo/brave/exa/firecrawl 六件，region=international、权重可配；登记新引擎须 region=international，重复 id 拒。
2. **国内引擎硬拒**：id 名单 11 件（baidu/sogou/360search/so360/shenma/sm/toutiao/weixin/zhihu/bilibili/xiaohongshu）+ 域名名单 9 件（baidu.com/sogou.com/so.com/sm.cn/toutiao.com/weixin.qq.com/zhihu.com/bilibili.com/xiaohongshu.com，子域同拒）。查询计划点名国内引擎整单拒（不静默剔除冒充），聚合组出现国内引擎整单拒，国内域名结果硬剔并计数，抓取国内域名拒。
3. **链接层/抓取层分离**：链接层只聚合链接+标题+摘要+来源标签，结果恒 `layer=link, fetched=false, content=null`；抓取层 `fetchContent` 一律拒 `fetch_layer_not_connected`，`facade_ready=false` 明标，不冒充已抓正文。
4. **去重排序**：规范 URL（去 www/utm_*/fbclid/gclid/ref/fragment/尾斜杠）去重，跨引擎同链接合并 `sources` 来源列表、加权分累加（引擎权重×原始分），按分降序；无 URL/无标题剔除并计数。
5. **来源标签**：每条结果带 `sources`（命中引擎列表）+ `layer` + `lang`（可空），无来源不入列。

## 亲跑真数
- begin ack/taken 2026-12-27 08:31:03/08:31:04 北京时间，真延迟 41.31 秒，latency_unknown=false，开工行 08:31:06。
- 仓头亲核：sb434 HEAD=origin/main=`914ffaf2`，与派单仓头一致，工作树干净。
- `node --check scripts/search_proto.mjs` 过；`node scripts/search_proto.mjs --selftest` exit 0：`selftest ok pass=18 fail=0 engines=6 facade_ready=false sellable=0`。覆盖：国内计划/登记/聚合组/抓取四面硬拒、未知引擎拒、空查询拒、规范 URL、跨引擎去重合并来源、加权分 19（10×1.0+10×0.9）、剔除计数、链接层未抓标记、抓取层拒。
- 旁证：triad all PASS；REFERENCE 24,699B 子弹头 grep 1（canonical 已推 f542821，09:00 整点镜像再核）。

## 边界
只做本地纯逻辑样机：未真抓取、未接总线/后端、未改仓内本体、未部署、未上线、未收费、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。下一步：指挥官验收后排格——抓取层接通（facade_ready 翻转须实测证据）、gw 注册施工、引擎权重/名单定版。
