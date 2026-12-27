# 容量压测样机（2026-12-27，S1）

判定：本地情景模拟建成并亲跑自测 19/19；全部情景参数为假设明标、非生产实测，未接生产、未查 CF/D1、未压测真跑，sellable=0、charging=false。

## 实物
- 脚本 `wiki/scripts/capacity_proto.py` 6,472B sha256 `cf731285…9bcb`
- 亲跑：`py_compile` 过，`--selftest` exit 0 `selftest ok pass=19 fail=0 scenarios=4 write_first=base sellable=0`

## 真数基线（非假设）
- 2026-12-26 日结：读 1,563,174（5M 上限 31.3%）、写 10,635（越内部 10,000 护栏线）。写头 api_key_request_logs、读头 integrations/mcp_server_items（承日结件）。

## 情景（假设明标：日活率/人均请求/读写比/峰值倍数/涌入窗全可配）
| 情景 | 日活 | 日请求 | 读占上限 | 写占上限 | 写护栏% | 判定 |
|---|---|---|---|---|---|---|
| base_100k | 20,000 | 1,000,000 | 18.0% | 100.0% | 1000% | 写先爆 stop_nonessential |
| hot_100k | 50,000 | 10,000,000 | 100.0% | 5000.0% | 50000% | 写先爆 stop_nonessential |
| burst_signup_100k | 50,000 | 2,500,000 | 45.0% | 250.0% | 2500% | 写先爆，注册 27.78/s |
| calm_10k | 1,000 | 20,000 | 0.4% | 2.0% | 20% | normal |

- 写先爆判定：写占上限比例 > 读，或写先越内部护栏线；极端读重（读比 99.9%）才读先爆，自测覆盖。
- 80/90/95 护栏：warn/degrade/stop_nonessential，未知用量 fail-closed 报 unknown 不报 normal。
- 写上限 100,000/日为假设口径待生产回读；内部护栏线 10,000 为日结口径。

## 扩容触发清单
1. 影子计数一额度日对实数后才切请求日志分级聚合（承 D1 探针投影假设）。
2. 写治理：分级聚合 / presence 合并 / last_used 合并。
3. 读治理：integrations/mcp_server_items 缓存。
4. 扩容/升级付费档须掌舵人裁（钱保留域），样机不自开。
5. 压测真跑须唯一操作人 + 隔离环境，不打生产。

## 边界
只做本地模拟，未改本体、未推仓、未发信、未碰 D1/CF、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0，embedding 仍 DEGRADED。仓头亲核 HEAD=origin/main=`914ffaf2` 脏 0；triad all PASS；REFERENCE 24,699B 子弹头 grep 1。
