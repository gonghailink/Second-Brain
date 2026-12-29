# nexus-search 国际六腿硬化 stage（2026-12-29，S5真活）

判定：**待补——本地施工核查+缺口补齐亲测绿，未建私仓、未注册 gw、未部署、不首抓**。承 TS 骨架 stage（18/18），本件亲读三件后补真实缺口，测试扩至 **28/28 绿**（node 直跑零网络 exit0）。核单#1/2/6/7 仍待指挥官，付费腿预算归掌舵人、密钥腿凭证保留域。不自销账，本地攒批交指挥官统一推，勿推主仓冒充注册。sellable=0、charging=false、facade_ready=false、三锁 0/19、真数 0/118 不变。

## stage 三件（`push-stage-s3-nexus-search/`，同批勿单推测试）
- `src/search-core.ts` 5,732B md5 `57e7fe1c…`（原 4,818B `61dfce0c…`）
- `src/index.ts` 2,256B md5 `cc86c7cf…`（原 2,054B `5af198ed…`）
- `scripts/test-nexus-search.mjs` 5,939B md5 `b208843b…`（原 3,828B `0140215b…`，18→28 例）

## 本轮补的缺口（亲核实证，非刷版）
1. 引擎 id 大小写/空白归一：` Baidu ` 原走 unknown，现 domestic 硬拒具名；`GOOGLE` 归一可用。
2. 规范 URL 剥凭证（user:pass@ 永不进结果/日志）、剥默认端口、参数排序去重、增 mc_cid/mc_eid/igshid 追踪参。
3. 同引擎同 URL 重复命中不重复计分（原 sources 去重但 score 双计，可刷分）。
4. 分数钳制 [0,1000]×权重：负分归零、天价分钳顶，防单腿刷分。
5. aggregateLinks 非数组/坏行不崩（invalid_hits/计数），snippet 非字符串归 null。
6. fetchContent 非 http(s) 协议（file:// 等）拒 invalid_url，不再误报未接通。
7. Worker /search、/fetch null body 不崩（原 body.query 抛 TypeError），400 invalid_json。

## 未动口径
国际六路 google/bing/duckduckgo/brave/exa/firecrawl 权重可配；国内 11 id+9 域名硬拒整单不静默剔；链接/抓取分离，腿未接通诚实空结果 legs_connected=false；会员开关/验票未挂具名，部署前挂总线开关默认关 fail-closed。

卡点：指挥官核单#1 建私仓（首建保留域）/#2 名单权重定版/#6 gw 注册落点命名/#7 开关名档位；#3 付费预算掌舵人、#4 密钥凭证保留域、#5 部署白天 12:00–20:00 指挥官操作。
