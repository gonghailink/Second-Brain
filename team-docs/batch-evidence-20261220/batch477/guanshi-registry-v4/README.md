# 观势接注册表 v4（batch477/guanshi-registry-v4）

判定**样机过**，测试 **10/10 过**（本席实跑；batch472 回归 28/28、batch467 回归 10/10 不破）。承 batch467/batch474 待补「观势面改读富集目录」销账。

接法：import batch472 `guanshi_ask_taiwan_dual` 全链真器官（418 路由/缓存/完整性闸 + 六咽喉双标面板）不重写问答；注册表面改读 batch467 `alchemy_registry_v4.enrich()` 富集目录（注册表 v4 正本 batch466，82 源 / 25 边 / 炼金 7）。

实物：
- `guanshi_registry_v4.py` 6,643B（sha256 `3ba66ae3…9cbc`，wc 回读）
- `test_guanshi_registry_v4.py` 3,498B，10/10
- `sample-output.json` 38,797B（9 问真跑生成）；凭证扫描 0 命中

内容：
- **富集目录缓存**：`enrich()` 每调用重算 catalog，本件进程内缓存 TTL 300s + `invalidate_cache()` 显式失效（v5 切换后失效重读）；样例 9 问 misses=1/hits=7 实证。
- **每答附 `registry_provenance`**：注册表指标 id（`alc-*`）、正本源 id（别名归一：`world-bank-ids→wb-ids` 等三处漂移显式映射）、注册表版本/计数/正本路径。深层（member_deep/vendor_api/admin）再给组件富集详情（existing_status/shelf/freshness_sla/conflict）、`registry_only/calc_only` 对账与该指标对齐缺口；免费面只给源 id，formula/components/threshold_cuts 泄漏闸单测守。
- **v4 新源随答可见**：粮食指标组件细化 `fao→fao-production`；航道指标 `eia-steo` 油流面标 `corroborating_not_in_formula` 双标佐证，AIS 船数与油流 mb/d 分标禁互推。
- **完整性闸扩展**：provenance 缺失/源 id 空/免费面泄漏判待补；未知 tier/无路由/厂商未过审原样透传（`registry_attached=False`），不附深账不猜权限。
- `registry_meta()` 给正本元信息：未解析组件 0、对齐缺口 6 条如实登记（customs-cn/eu-sanctions 实算未接、ofac/un-sc 状态漂移，承 batch467 不冒充接通）。

诚实注：注册表正本内 `version` 字段仍写 `v4-candidate`（batch466 切换时未改册面字段），本件原样透传不洗白，v5 修册一并改。

待补：观势真接线（总线/真鉴权 tier 来自令牌）、富集缓存跨进程与 v5 切换联动失效、alchemy3 侧 ID 改名消别名、目录卡入台账 5356d4c6（脑嵌入阻断）、生产时点属掌舵人保留。未部署未接生产总线。
