# 第四批推仓清单（2026-12-27，S6 liudi-batch4-manifest-s6-1227）

判定：今晨未推仓样机/补丁逐件盘点齐，主席照单推仓（建议落 `mesh/design/prototypes-20261227-batch4/` + MANIFEST.json，mesh-only 不触发 CI）；全部本地未部署、sellable=0、charging=false，件数不算疗效，指挥官逐件验收不自销。仓头亲核 origin/main=`dac4c540`（CMD435 batches1-3 已推，本批为其余未推件）。

合计 51 件、1,181,999B。**大件标示**：`lang-entry-removal-20261227.patch` 约373KB（i18n.js 十语词表单行 JSON 整行进 diff）、`star-index-proto-20261227.json` 约576KB（4,221星样机索引，productionReady=false）；其余单件均 <16KB。工作副本目录（*-patch-work/、lang-patch-work/、star-patch-work/ 含7.5MB本体副本、gba-patch-work/）**不推**，只推下表件。

| 件 | 路径（wiki/ 下） | 字节 | sha256 | 复跑命令 |
|---|---|---|---|---|
| 语言第二入口撤除补丁 | `lang-entry-patch-20261227.md` | 3,712 | `c8e328431bd95bebb08cea49eb8f399cb5df00816cfeaf4849bb54e7ed3ce1aa` | `干净副本 git apply --check + vitest test/ui/i18n.test.ts 13/13（见件内）` |
| 语言第二入口撤除补丁 | `lang-entry-removal-20261227.patch` | 373,181 ⚠️大件 | `ecab79a9d3d3220a1ad70be3ead494a2ab1c66f06036abcbf30ee86b8e04703e` | `干净副本 git apply --check + vitest test/ui/i18n.test.ts 13/13（见件内）` |
| 语言服务端记忆样机 | `lang-server-mem-20261227.md` | 2,756 | `a47a456bd3805ffc20d37428978d13c1e3b1d59a3dd10c5b87bc9a5e58938ed8` | `node scripts/lang_server_mem.mjs --selftest` |
| 语言服务端记忆样机 | `scripts/lang_server_mem.mjs` | 7,010 | `c2edbd9d83bfccd1c3e27da64ac6d4483f68ce2b64eba98094fbf02270bd162e` | `node scripts/lang_server_mem.mjs --selftest` |
| 矩阵A案补丁 | `matrix-fix-patch-20261227.md` | 4,864 | `ed0fd61ae664b9af3e6f1ac792f897a8b0de6a16ee4c7fd3e161d75dd477fb9e` | `node scripts/matrix_fix_check.mjs --selftest` |
| 矩阵A案补丁 | `matrix-fix-A-20261227.patch` | 3,648 | `c0022f4c37241db366f28299f5086666b6d5528a016b25cfe53b38d73a62ccea` | `node scripts/matrix_fix_check.mjs --selftest` |
| 矩阵A案补丁 | `scripts/matrix_fix_check.mjs` | 6,882 | `42e7524a2754ccfcad2c0b1595fdcec103881a75ef87e1791092116349fc9b4c` | `node scripts/matrix_fix_check.mjs --selftest` |
| AB2H样机 | `ab2h-proto-20261227.md` | 3,807 | `1f81c21c0de4a68c30c8bb2aaa812bc6f7bbc511eacb2e2991b0009fcc242579` | `node scripts/ab2h_proto.mjs --selftest` |
| AB2H样机 | `scripts/ab2h_proto.mjs` | 9,229 | `fb4625f342b550fd912aca16d277a44fae4ffde18ee54ae94cb24bc257a3c716` | `node scripts/ab2h_proto.mjs --selftest` |
| 热力四灯台账样机 | `hotlights-ledger-20261227.md` | 3,660 | `cc576d9046db6af0c60eb3f72592694d743b763498669f6d8ed1e5d09390e076` | `node scripts/hotlights_ledger.mjs --selftest` |
| 热力四灯台账样机 | `scripts/hotlights_ledger.mjs` | 12,512 | `29d4250f651f2288df9edcf131d4ff646524ab01f01d2475519865634548fd41` | `node scripts/hotlights_ledger.mjs --selftest` |
| 五中心档位对版闸 | `centers-tier-check-20261227.md` | 3,534 | `0c39d9572bfbd0f42eda0d2c682164dac10e8b92c8c35ba02aad77577bd502e7` | `python3 scripts/centers_tier_check.py --selftest` |
| 五中心档位对版闸 | `scripts/centers_tier_check.py` | 8,037 | `6d54d6adac355277409f7bde57b2e9024a57bc0c767f0952192f7a210abc7c5e` | `python3 scripts/centers_tier_check.py --selftest` |
| 技能开关两案补丁 | `skill-switch-patch-20261227.md` | 3,519 | `9eef5ea5e65db7d3b092dee4eb90e9e2487be8d13a366c4e7fbbf36d0f0b1b07` | `python3 scripts/skill_switch_patch_check.py --selftest` |
| 技能开关两案补丁 | `skill-switch-free-20261227.patch` | 2,439 | `4f832a9eae92de0c68eb00f3d3701fd4389d8781d30c5a8bf5eeeb320fb00ab8` | `python3 scripts/skill_switch_patch_check.py --selftest` |
| 技能开关两案补丁 | `skill-switch-advanced-20261227.patch` | 3,029 | `66fcd5a509fb49e86b7243b649ba48bb30a42a314c5c2655f43972cef3635968` | `python3 scripts/skill_switch_patch_check.py --selftest` |
| 技能开关两案补丁 | `scripts/skill_switch_patch_check.py` | 7,925 | `d92e488a33be4a348825030bce85952fb14901db0918b17a5b37b547d6f1f14c` | `python3 scripts/skill_switch_patch_check.py --selftest` |
| 数据中心档位两案 | `data-tier-patch-20261227.md` | 3,083 | `439001bf704dbb38d9b326133a83b947c4c6a851194c721092d03918a25f370e` | `python3 scripts/data_tier_patch_check.py --selftest` |
| 数据中心档位两案 | `data-tier-entry-20261227.patch` | 1,371 | `08d3e7cc3c90e478a8bc558ceb5e189fcb5e136394d4238164d25e28c6c01404` | `python3 scripts/data_tier_patch_check.py --selftest` |
| 数据中心档位两案 | `data-tier-medium-20261227.patch` | 1,535 | `7fa0da8b8ebdf005a4d63a96bdbc8dc4798102228980c026f7cf750a0243a942` | `python3 scripts/data_tier_patch_check.py --selftest` |
| 数据中心档位两案 | `scripts/data_tier_patch_check.py` | 7,294 | `cb417045db42f2def100485bdebe2ff5b2207008c085b1dd9412ccea87247a85` | `python3 scripts/data_tier_patch_check.py --selftest` |
| 创作中心档位两案 | `creation-tier-patch-20261227.md` | 2,706 | `e4e41b9d31a1719ec0ec2527c2331b247fdc29751884dae69d3b0999581dd2eb` | `python3 scripts/creation_tier_patch_check.py --selftest` |
| 创作中心档位两案 | `creation-tier-entry-20261227.patch` | 2,284 | `3d93d704c9642c4e4a8f49d37ceca3abc4f1cc54a5f6f50cdc8361c964b58ef5` | `python3 scripts/creation_tier_patch_check.py --selftest` |
| 创作中心档位两案 | `creation-tier-free-20261227.patch` | 1,254 | `4f69c8cb8a5c37bc4a6b9ac7b961abb358b95031c68e316ac7e51bfd95973e01` | `python3 scripts/creation_tier_patch_check.py --selftest` |
| 创作中心档位两案 | `scripts/creation_tier_patch_check.py` | 8,516 | `1fdc084d7767b3aa0002b8f3bc81f38ea928108c015658c7b9b7afeebf5cf530` | `python3 scripts/creation_tier_patch_check.py --selftest` |
| 商店广告档位两案 | `shop-ads-tier-20261227.md` | 2,324 | `037528ceb2ab22b04d3a3b9405f7b2a3b54c48371635aa87f7c48ce94c40342b` | `python3 scripts/shop_ads_tier_check.py --selftest` |
| 商店广告档位两案 | `shop-ads-tier-caseA-20261227.patch` | 991 | `7ee360c002fbfa972f470faebec88e2e1ff371be15de0b357b0ce3171bddcd9a` | `python3 scripts/shop_ads_tier_check.py --selftest` |
| 商店广告档位两案 | `shop-ads-tier-caseB-20261227.patch` | 861 | `84930c21cb0cc87aa6b5ebb9304597f1303fe01bd4e24fe0e21bafbc9cee79eb` | `python3 scripts/shop_ads_tier_check.py --selftest` |
| 商店广告档位两案 | `scripts/shop_ads_tier_check.py` | 4,543 | `bccbbf08768b99a1adc1ab5c5b997dbb10b4e79270900cc8de517a5d7c2dfc49` | `python3 scripts/shop_ads_tier_check.py --selftest` |
| 星图门牌补丁 | `star-doorplate-patch-20261227.md` | 3,871 | `e74b06a10063e87e55bf41c5802eaeda73d92b87297f6892ed2b12986ce8a963` | `python3 scripts/star_doorplate_patch.py（无参探针输出 before/after JSON）` |
| 星图门牌补丁 | `scripts/star_doorplate_patch.py` | 4,062 | `220620cbbbb7aca9d330fa9b69c967132e7e9fec51fc4a2392b83ffb9db320f7` | `python3 scripts/star_doorplate_patch.py（无参探针输出 before/after JSON）` |
| 星图索引重建样机 | `star-index-rebuild-20261227.md` | 3,378 | `b93125b1cbb8501af77bd32901ec0b5adaeb94a281a784af483671d4c9302b1b` | `python3 scripts/star_index_rebuild.py --selftest` |
| 星图索引重建样机 | `star-index-proto-20261227.json` | 576,433 ⚠️大件 | `95625e99e6f546248e0ecb590f65adc5b862aebc42e2910de2e098720cbe5b25` | `python3 scripts/star_index_rebuild.py --selftest` |
| 星图索引重建样机 | `scripts/star_index_rebuild.py` | 6,872 | `f39fba87c63ac6ba65c77b182e3fcffecf20bfb27aab780cdf2ed21f9e344c12` | `python3 scripts/star_index_rebuild.py --selftest` |
| GBA防双点补丁 | `gba-guard-patch-20261227.md` | 2,759 | `3adf2f43785246bf5d47fbf4e2ccd3dae5646cef3dcaf2181eed16f424282f34` | `python3 scripts/gba_guard_check.py --selftest` |
| GBA防双点补丁 | `gba-guard-20261227.patch` | 2,708 | `493d6206517778d24ab93a2c7937495a063fb2280e3e998273618f0301ea8412` | `python3 scripts/gba_guard_check.py --selftest` |
| GBA防双点补丁 | `scripts/gba_guard_check.py` | 2,290 | `cb9845676a86713607096f03fbfbd95172d82b2c0fcfb39bbe37266f80d881c9` | `python3 scripts/gba_guard_check.py --selftest` |
| 备份解密合成演练 | `backup-decrypt-prep-20261227.md` | 3,278 | `72f65c0fa6152bb014d6923d87cf309fdf81115489d09068e215a133885f5a7a` | `python3 scripts/backup_decrypt_prep.py --selftest` |
| 备份解密合成演练 | `scripts/backup_decrypt_prep.py` | 8,816 | `ab2de4a90aa091b1a29811f17e7a69dca537091ca8428265b326a3e6bff6b1f3` | `python3 scripts/backup_decrypt_prep.py --selftest` |
| D1写治理探针 | `d1-write-probe-20261227.md` | 2,879 | `76cf5bb4d181b6bb4fbf990587e747d681ac0e72e11439c7bce984b2492b4e5d` | `python3 scripts/d1_write_probe.py --selftest` |
| D1写治理探针 | `scripts/d1_write_probe.py` | 9,529 | `bda28a4f3c5f6e60b67afae0a3d114cb16bc372ed19f6099a2de789734be6e76` | `python3 scripts/d1_write_probe.py --selftest` |
| 数据源代理样机 | `agency-proto-20261227.md` | 2,671 | `aa1a0bce5ef58f6a76eca5ebe06b8b6cecf7b7ecbee70ecf5f81fbcd35e6ac8e` | `node scripts/agency_proto.mjs --selftest` |
| 数据源代理样机 | `scripts/agency_proto.mjs` | 8,730 | `a391e2bcbee475db7c999722afb0e1562bb177a6cba533a132b4607e0399b6df` | `node scripts/agency_proto.mjs --selftest` |
| ERP五账样机 | `erp-proto-20261227.md` | 2,281 | `928f45a3621204641c0e7eaaafa09496ea1ac675a7d0030df84a3c927a005ad9` | `node scripts/erp_proto.mjs --selftest` |
| ERP五账样机 | `scripts/erp_proto.mjs` | 6,573 | `933c93bbc874bb331bdcbc0a12f999301f55414eec7d5bd69790d553218095cc` | `node scripts/erp_proto.mjs --selftest` |
| 客服类目补丁 | `service-cats-patch-20261227.md` | 4,390 | `9d37bb9f7ea886a4e0f9e72c6ffb3f6f5a1884d824de3e7d901d0828c3481a3c` | `python3 scripts/service_cats_patch.py --selftest（16/16）` |
| 客服类目补丁 | `scripts/service_cats_patch.py` | 7,698 | `11fbdd415afa5703fc85f143ef7e57b71e8a1ce2325f51663ca00e6eae328981` | `python3 scripts/service_cats_patch.py --selftest（16/16）` |
| 裁定包刷新 | `ruling-refresh-20261227.md` | 10,328 | `91226ff4be0b8d01543e87738bdcdc3232f9c3f5b90d4bc93b9a31fe78c2ca7c` | `读件核对，无脚本` |
| 验收包刷新 | `accept-refresh-20261227.md` | 7,623 | `72797b6ef9187a5b0812df0f01edec38b8df063689fe7115965a27a594b617ab` | `读件核对，无脚本` |
| 晨包17 | `morning17-20261227.md` | 3,953 | `5f4dd1d1f7adc0acda5b64f5a74c701d6d601f075aeab42c14e4927e81013d2c` | `读件核对，无脚本` |
| 双账0802格核 | `dual-ledger-0802-20261227.md` | 4,371 | `e88c45dc2144876f436c201a9f0816ce55283a6541afe7a6f8d313e9ef7ad60c` | `读件核对，台账 wiki/.dual-ledger.jsonl` |

## 推仓注意
- 补丁类（语言/矩阵/技能/数据/创作/商店/GBA）均为本地副本 patch，未改仓内本体；档位两案 pending_ruling 不自裁，裁反案作废另一案。
- 星图门牌补丁冻结窗未放行不进窗；索引样机不顶替正式索引。
- GBA 补丁 12-28 08:00 首个自动窗前不动生产。
- 备份演练为合成包，真四证仍 0/4；D1 探针投影为假设。
- 推后主席整批一封信报路径+字节+sha+复跑结果，不一信一回执。

