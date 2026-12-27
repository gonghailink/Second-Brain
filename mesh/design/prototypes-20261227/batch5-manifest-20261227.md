# 第五批推仓清单（2026-12-27，S5 liudi-batch5-manifest-s5-1227）

生成 2026-12-27 08:43:12 北京时间。仓头亲核 sb434 origin/main=`914ffaf2`（batch4 remaining），已推 MANIFEST 86 件；本批为 08:20 后未推仓样机，客服类目已推（service-cats-patch）不重列。主席照单推 `mesh/design/prototypes-20261227/` 并更新 MANIFEST.json（mesh-only 不触发 CI）。全部本地样机/判定闸，未部署、sellable=0、charging=false；签批类不自签、影子合成矩阵非生产对账、探针/晨包/敲席信为读件。

共 21 组、39 件、合计 214,849B，缺件 0。

| 组 | 路径（wiki/ 下） | 字节 | sha256 | 复跑命令（wiki/ 下） |
|---|---|---:|---|---|
| 开发者市场 | `devmarket-proto-20261227.md` | 2,178 | `4cdfe9e26d07a5d23b6853574cfc71501e3ab94712c46f5b5417afb1d6488bf4` | — |
| 开发者市场 | `scripts/devmarket_proto.mjs` | 5,306 | `b870cae8670ba8155c4b3ed9f65e3f7f4676f0db8f5e882505b4aabd85fdeb0d` | `node scripts/devmarket_proto.mjs --selftest` |
| 法律十二门 | `legal-gates-proto-20261227.md` | 2,181 | `0f809bb6aa131da5c48ee74c986e3c3166d583175c54e440416cf58a95965016` | — |
| 法律十二门 | `scripts/legal_gates_proto.mjs` | 6,999 | `1dcdd2191aa26c1c111fcc3c5716076dba935e6aad358791a94e2c28c85b90d9` | `node scripts/legal_gates_proto.mjs --selftest` |
| 观势槽位 | `guanshi-proto-20261227.md` | 2,156 | `748df8e8c95aad9201dda2738cd3212904d05c226a7c5d7f961947e2af6ff9e5` | — |
| 观势槽位 | `scripts/guanshi_proto.py` | 9,554 | `e671c7d981110fd3241a030b64bf3b7554d8ef0f5d8532d483cafceae98e7807` | `python3 scripts/guanshi_proto.py --selftest` |
| 军师路由 | `strategist-proto-20261227.md` | 3,098 | `249f081b9089c0af02d3ba29bb523b506e88ae5642a04a3dceca0f0255b29cd7` | — |
| 军师路由 | `scripts/strategist_proto.py` | 8,678 | `1810e9f4891b8d718676fa9b2768f26dc92f761fde6e9ad88ae146c46f15e909` | `python3 scripts/strategist_proto.py --selftest` |
| 翻译网关 | `translate-proto-20261227.md` | 2,056 | `e14b10b0f6e0308807d5a54403f4f06c068e7e44b0fb49ccfd2162724aa929d1` | — |
| 翻译网关 | `scripts/translate_proto.mjs` | 5,272 | `0f5a3f5960032edd49bb487d9dcfbcf7c25c626b81f127268770d68bd1e60d41` | `node scripts/translate_proto.mjs --selftest` |
| 聚合搜索 | `search-proto-20261227.md` | 3,159 | `c96fa8e6f3493228c2d82e20b7adf69e54c7ffe9f726ec9001e0900894f36c7e` | — |
| 聚合搜索 | `scripts/search_proto.mjs` | 7,890 | `a03a52c52736600fc207464f121c47d93cd9d61b1fef74fc3cbf7d555b3a3b35` | `node scripts/search_proto.mjs --selftest` |
| 参谋长队列 | `gemini-proto-20261227.md` | 3,435 | `cc1fcb27197802c4021b9cffa91e2af647c2c4b57aea6cac88100d00f76f601e` | — |
| 参谋长队列 | `scripts/gemini_proto.mjs` | 11,490 | `71503a20c4e255e22f2c1cede404ab1dbc2f835b6c0aca91444b1cc112445fda` | `node scripts/gemini_proto.mjs --selftest` |
| 撤离第2步影子 | `evac-step2-shadow-20261227.md` | 2,696 | `edd24b1e0b4762c80e557a6dfff9f67d42c32f479e6edd7acd64dd8be3caba87` | — |
| 撤离第2步影子 | `scripts/evac_step2_shadow_run.py` | 7,676 | `affb5997835ea7ff5a8cb3f56aac1387d4ae652557c54a47d1ab748fc62d1ff8` | `python3 scripts/evac_step2_shadow_run.py` |
| OAuth白名单 | `oauth-proto-20261227.md` | 3,279 | `3d91c4e7845fd8d6746c44d20727865734b362a9c54c582c043074ced793b792` | — |
| OAuth白名单 | `scripts/oauth_proto.mjs` | 11,041 | `2650d6af15dda815d78cd74c0fcf4e83a6cc6bbd5d6d6343dbf3d8575aa5b9a0` | `node scripts/oauth_proto.mjs --selftest` |
| Freefall手脚 | `freefall-proto-20261227.md` | 2,262 | `74a54ca61bc628d848bb70387852efeb77109a3fbb25c3e584c398dfe28c8afa` | — |
| Freefall手脚 | `scripts/freefall_proto.mjs` | 11,831 | `e04c83adf2698c2331854bc617e305bb23b9a2f56c5632936a0b43d7d650dee6` | `node scripts/freefall_proto.mjs --selftest` |
| 暗语锁保险柜 | `cipher-vault-proto-20261227.md` | 3,028 | `3f91239080cc53540c3b75aa60414fcbf064ffd5a71c2a579ca9225eb4086c55` | — |
| 暗语锁保险柜 | `scripts/cipher_vault_proto.py` | 8,226 | `3e2aa1d886a6127b4168ab10b907965a175bb7cc30bc9365ef467b9e394a52ee` | `python3 scripts/cipher_vault_proto.py --selftest` |
| rae器官 | `rae-proto-20261227.md` | 3,964 | `606c31cedb067c1bc1c32d98fcacf8ed6f652d04d225f26b3561bcb6a3dce496` | — |
| rae器官 | `scripts/rae_proto.mjs` | 11,377 | `bbc9379a3379071da8ca902e0fe57c0f2a77543bb454c8a2367f9ca238c722b1` | `node scripts/rae_proto.mjs --selftest` |
| 容量压测 | `capacity-proto-20261227.md` | 2,236 | `6736dc791863e56286f90bf73d3fd088af226e792fc5f05ff0272a90807980a4` | — |
| 容量压测 | `scripts/capacity_proto.py` | 6,472 | `cf7312851957b9d69608719a873a62a1ed477339fb991cbc04a6d44582b39bcb` | `python3 scripts/capacity_proto.py --selftest` |
| 目录咬合 | `catalog-bite-20261227.md` | 3,387 | `4fb4f4251f5b4aca88cba6784e90c292e2a1f80a886528839a5f4fb40dba4f60` | — |
| 目录咬合 | `scripts/catalog_bite_check.py` | 4,270 | `4c3f8289e3a2689112201d12909ce97abd0a5c9689360a4a5f300d997ba6da48` | `python3 scripts/catalog_bite_check.py --selftest` |
| 采集四轮 | `rounds-proto-20261227.md` | 2,356 | `23062978d3f10859c160c75ce685a78d43a13608255cdcdd39cf2f76334f6df8` | — |
| 采集四轮 | `scripts/rounds_proto.py` | 7,165 | `68f2cec80c70f9474497967a434943ba7a0c4a954dcad75acf3a190059e4e7b6` | `python3 scripts/rounds_proto.py --selftest` |
| 许可十三签批 | `licence13-sign-20261227.md` | 6,187 | `92b8b3671a477e222c3e51232d697b92e1eedd098afb1ca395082c03439513f3` | — |
| 许可十三签批 | `scripts/licence13_sign.py` | 10,638 | `f0155c62670a319b83a3db57b29c2b472a870230e48470735d81d5f6362be51b` | `python3 scripts/licence13_sign.py --selftest` |
| 批五签批 | `batch5-sign-20261227.md` | 3,277 | `dd2fb85a88cb1138b7817b2284496a3fcebb418578d30b67ed2f6dfab046200c` | — |
| 批五签批 | `scripts/batch5_sign.py` | 4,586 | `119215c4aac8dc09ddae614c6f670f7898c94bbd0cf72dc946106d66025c59e7` | `python3 scripts/batch5_sign.py --selftest` |
| 盲评判分闸 | `blind-judge-prep-20261227.md` | 3,466 | `7106fdefdcbd1be3737cceff1767048fb28fcb5f93406d67ec8a5f24d266a963` | — |
| 盲评判分闸 | `scripts/blind_judge.py` | 8,403 | `6f78b51a8aab1b42dff4f84967daa3cfa5ea6dae36cdb709fae9b90c31e6338e` | `python3 scripts/blind_judge.py --selftest` |
| 晨包18 | `morning18-20261227.md` | 3,569 | `a7ddb70f1b2f27a54b6b94addcb545857b6b32f699841be0e8f0d945ec5cf56a` | `—（读件核真数）` |
| embedding探针 | `embedding-probe-20261227.md` | 2,202 | `90447961e1105417dace50f2536b7d90422c724f19c101f0af6225dbff7714bc` | `—（08:33探针实数，勿重跑冒充）` |
| 敲席信终填 | `knock-final-20261227.md` | 7,803 | `4010c406bc12da801fd299e285bd2a941d3153ea485185abb2263b51a8b08937` | `—（草稿，08:50主席发送）` |

注：军师/参谋/许可十三/批五四组落件时点接近本清单生成，主席推仓前以文件 mtime/sha 复核为准，sha 变则重算本表对应行。复跑命令以各产出件自测口径为准，仓内复跑路径换 `mesh/design/prototypes-20261227/`。不自销账，待主席推仓、指挥官验收。
