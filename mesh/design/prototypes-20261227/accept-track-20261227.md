# 验收追踪 · MANIFEST 133件（2026-12-27 09:10 北京时间）

代码 liudi-accept-track-s5-1227，S5。begin ack 2026-12-27T09:10:48+08:00、taken 09:10:50，真延迟 31.92 秒，latency_unknown=false，开工行 09:10:52。

## 判定

- 仓头亲核：sb434 fetch 后 origin/main=`37a6cbb1`（presence heartbeat liudi 09:04），与派单仓头一致；其前 `f2d08193` 今日备份包、`40c02ec6` batch6。
- MANIFEST 亲核：`mesh/design/prototypes-20261227/MANIFEST.json` **133 件**，合计 1,614,502B；逐件复算字节+sha256，**坏件 0**（missing/bytes/sha 不符均 0）。构成 md66/py27/mjs23/patch12/html4/json1。
- 入仓批次（git diff-filter=A 首入提交亲核）：`dac4c540` CMD435批1-3 **28件**、`2c9ddede` LIUDI079整批 **45件**、`914ffaf2` batch4余件 **13件**、`e1f8e23c` batch5 **40件**、`40c02ec6` batch6 **7件**，合计 133。
- 验收状态：仓内信件至 CMD435 + LIUDI076–080，CMD435 明示样机未销账、整批一封验收；08:50 敲席 LIUDI080 后至本核无指挥官回信/新 CMD。故 **133/133 已推仓、133/133 待指挥官验收、已验收销账 0**，不自销。件数不算开发，本地样机/补丁未部署 sellable=0、charging=false。
- 裁定关联计数：保留域/排格 56件；读件/证据 15件；裁2五中心档位 14件；验收排格 13件；裁4 gw交接/撤离 11件；裁3 fresh两案 4件；裁11语言口径 3件；裁1矩阵A/B 3件；裁9商店广告 3件；裁5星图冻结 3件；裁12试跑四槽 3件；裁6许可13 2件；裁10客服类目 1件；裁8 bite 1件；裁7批五 1件。裁定编号承 ruling-refresh-20261227.md 十二件；保留域/排格须指挥官排格或掌舵人放行，不代裁。
- 旁证：triad all PASS；REFERENCE 24,699B 子弹头 grep=1（09:00 整点镜像后根治成立，两席同版待指挥官回读）。

## 逐件状态表（已推 / 待验收 / 裁定关联）

| # | 文件 | 字节 | sha256前8 | 入仓提交 | 状态 | 裁定关联 |
|---|---|---|---|---|---|---|
| 1 | evac-shadow-attr-20261227.md | 2799 | 18707121 | dac4c540 | 已推·待验收 | 裁4 gw交接/撤离 |
| 2 | evac_shadow_attr.py | 7853 | 8947ac54 | dac4c540 | 已推·待验收 | 裁4 gw交接/撤离 |
| 3 | evac-rollback-drill-20261227.md | 3187 | d4f0febd | dac4c540 | 已推·待验收 | 裁4 gw交接/撤离 |
| 4 | evac_rollback_drill.py | 11548 | 7af06267 | dac4c540 | 已推·待验收 | 裁4 gw交接/撤离 |
| 5 | cockpit-mock-loop-20261227.md | 3004 | 7e34c4c6 | dac4c540 | 已推·待验收 | 裁4 gw交接/撤离 |
| 6 | cockpit-mock-loop-20261227.html | 4812 | 74795f75 | dac4c540 | 已推·待验收 | 裁4 gw交接/撤离 |
| 7 | cockpit_mock_loop.mjs | 7684 | eace7994 | dac4c540 | 已推·待验收 | 验收排格 |
| 8 | withdraw-check-20261227.md | 2295 | 1e1526dc | dac4c540 | 已推·待验收 | 裁4 gw交接/撤离 |
| 9 | withdraw_check.py | 5989 | 58f73a37 | dac4c540 | 已推·待验收 | 裁4 gw交接/撤离 |
| 10 | groups-proto-20261227.md | 2207 | ace9b4eb | dac4c540 | 已推·待验收 | 保留域/排格 |
| 11 | groups-proto-20261227.html | 3761 | 32462637 | dac4c540 | 已推·待验收 | 保留域/排格 |
| 12 | groups_proto.mjs | 6610 | 2ad45e55 | dac4c540 | 已推·待验收 | 保留域/排格 |
| 13 | groups-rules-check-20261227.md | 2657 | 15f1d1da | dac4c540 | 已推·待验收 | 保留域/排格 |
| 14 | groups_rules_check.mjs | 8135 | 90fe0e6a | dac4c540 | 已推·待验收 | 保留域/排格 |
| 15 | taskcenter-proto-20261227.md | 3002 | 5318c78e | dac4c540 | 已推·待验收 | 裁2五中心档位 |
| 16 | taskcenter-proto-20261227.html | 2496 | b36cd651 | dac4c540 | 已推·待验收 | 裁2五中心档位 |
| 17 | taskcenter_proto.mjs | 7339 | a33101cb | dac4c540 | 已推·待验收 | 裁2五中心档位 |
| 18 | workbench-refresh-proto-20261227.md | 3143 | 3aff7c91 | dac4c540 | 已推·待验收 | 裁3 fresh两案 |
| 19 | workbench_refresh_proto.py | 10512 | 4d8bdc52 | dac4c540 | 已推·待验收 | 裁3 fresh两案 |
| 20 | dualproto-proto-20261227.md | 2804 | 4a4efbcf | dac4c540 | 已推·待验收 | 保留域/排格 |
| 21 | dualproto-proto-20261227.html | 5233 | 46693824 | dac4c540 | 已推·待验收 | 保留域/排格 |
| 22 | dualproto_proto.mjs | 5261 | 74a4e8b1 | dac4c540 | 已推·待验收 | 保留域/排格 |
| 23 | byokey-audit-20261227.md | 2424 | 7abe8a68 | dac4c540 | 已推·待验收 | 保留域/排格 |
| 24 | byokey_audit.mjs | 6478 | e896bb58 | dac4c540 | 已推·待验收 | 保留域/排格 |
| 25 | model-registry-proto-20261227.md | 3077 | 4436b29f | dac4c540 | 已推·待验收 | 保留域/排格 |
| 26 | model_registry_proto.mjs | 8912 | 4bc345ec | dac4c540 | 已推·待验收 | 验收排格 |
| 27 | warehouse-lifecycle-20261227.md | 3344 | 74d84b24 | dac4c540 | 已推·待验收 | 保留域/排格 |
| 28 | warehouse_lifecycle.mjs | 10112 | 39bd2176 | dac4c540 | 已推·待验收 | 保留域/排格 |
| 29 | lang-entry-patch-20261227.md | 3712 | c8e32843 | 2c9ddede | 已推·待验收 | 裁11语言口径 |
| 30 | lang-server-mem-20261227.md | 2756 | a47a456b | 2c9ddede | 已推·待验收 | 裁11语言口径 |
| 31 | matrix-fix-patch-20261227.md | 4864 | ed0fd61a | 2c9ddede | 已推·待验收 | 裁1矩阵A/B |
| 32 | matrix-fix-A-20261227.patch | 3648 | c0022f4c | 2c9ddede | 已推·待验收 | 裁1矩阵A/B |
| 33 | ab2h-proto-20261227.md | 3807 | 1f81c21c | 2c9ddede | 已推·待验收 | 保留域/排格 |
| 34 | hotlights-ledger-20261227.md | 3660 | cc576d90 | 2c9ddede | 已推·待验收 | 保留域/排格 |
| 35 | centers-tier-check-20261227.md | 3534 | 0c39d957 | 2c9ddede | 已推·待验收 | 裁2五中心档位 |
| 36 | skill-switch-patch-20261227.md | 3519 | 9eef5ea5 | 2c9ddede | 已推·待验收 | 裁2五中心档位 |
| 37 | data-tier-patch-20261227.md | 3083 | 439001bf | 2c9ddede | 已推·待验收 | 裁2五中心档位 |
| 38 | creation-tier-patch-20261227.md | 2706 | e4e41b9d | 2c9ddede | 已推·待验收 | 裁2五中心档位 |
| 39 | shop-ads-tier-20261227.md | 2324 | 037528ce | 2c9ddede | 已推·待验收 | 裁9商店广告 |
| 40 | service-cats-patch-20261227.md | 4390 | 9d37bb9f | 2c9ddede | 已推·待验收 | 裁10客服类目 |
| 41 | star-doorplate-patch-20261227.md | 3871 | e74b06a1 | 2c9ddede | 已推·待验收 | 裁5星图冻结 |
| 42 | gba-guard-patch-20261227.md | 2759 | 3adf2f43 | 2c9ddede | 已推·待验收 | 保留域/排格 |
| 43 | backup-decrypt-prep-20261227.md | 3278 | 72f65c0f | 2c9ddede | 已推·待验收 | 保留域/排格 |
| 44 | d1-write-probe-20261227.md | 2879 | 76cf5bb4 | 2c9ddede | 已推·待验收 | 验收排格 |
| 45 | agency-proto-20261227.md | 2671 | aa1a0bce | 2c9ddede | 已推·待验收 | 保留域/排格 |
| 46 | erp-proto-20261227.md | 2281 | 928f45a3 | 2c9ddede | 已推·待验收 | 保留域/排格 |
| 47 | ruling-refresh-20261227.md | 10328 | 91226ff4 | 2c9ddede | 已推·待验收 | 读件/证据 |
| 48 | accept-refresh-20261227.md | 7623 | 72797b6e | 2c9ddede | 已推·待验收 | 读件/证据 |
| 49 | morning17-20261227.md | 3953 | 5f4dd1d1 | 2c9ddede | 已推·待验收 | 读件/证据 |
| 50 | dual-ledger-0802-20261227.md | 4371 | e88c45dc | 2c9ddede | 已推·待验收 | 读件/证据 |
| 51 | evac-step1-inventory-20261227.md | 3208 | ada87e23 | 2c9ddede | 已推·待验收 | 裁4 gw交接/撤离 |
| 52 | reference-rootfix-20261227.md | 3605 | 5cb7e94b | 2c9ddede | 已推·待验收 | 读件/证据 |
| 53 | reference-canonical-20261227.patch | 1362 | d3efd5c8 | 2c9ddede | 已推·待验收 | 读件/证据 |
| 54 | ci-suites369-20261227.md | 4447 | 3d1640ee | 2c9ddede | 已推·待验收 | 读件/证据 |
| 55 | trial-slots-20261227.md | 2440 | 34a69b51 | 2c9ddede | 已推·待验收 | 裁12试跑四槽 |
| 56 | knock-letter-refresh-20261227.md | 8113 | e8df517f | 2c9ddede | 已推·待验收 | 读件/证据 |
| 57 | lang_server_mem.mjs | 7010 | c2edbd9d | 2c9ddede | 已推·待验收 | 验收排格 |
| 58 | matrix_fix_check.mjs | 6882 | 42e7524a | 2c9ddede | 已推·待验收 | 裁1矩阵A/B |
| 59 | ab2h_proto.mjs | 9229 | fb4625f3 | 2c9ddede | 已推·待验收 | 保留域/排格 |
| 60 | hotlights_ledger.mjs | 12512 | 29d4250f | 2c9ddede | 已推·待验收 | 保留域/排格 |
| 61 | centers_tier_check.py | 8037 | 6d54d6ad | 2c9ddede | 已推·待验收 | 裁2五中心档位 |
| 62 | skill_switch_patch_check.py | 7925 | d92e488a | 2c9ddede | 已推·待验收 | 验收排格 |
| 63 | data_tier_patch_check.py | 7294 | cb417045 | 2c9ddede | 已推·待验收 | 验收排格 |
| 64 | creation_tier_patch_check.py | 8516 | 1fdc084d | 2c9ddede | 已推·待验收 | 验收排格 |
| 65 | shop_ads_tier_check.py | 4543 | bccbbf08 | 2c9ddede | 已推·待验收 | 验收排格 |
| 66 | service_cats_patch.py | 7698 | 11fbdd41 | 2c9ddede | 已推·待验收 | 验收排格 |
| 67 | star_doorplate_patch.py | 4062 | 220620cb | 2c9ddede | 已推·待验收 | 验收排格 |
| 68 | gba_guard_check.py | 2290 | cb984567 | 2c9ddede | 已推·待验收 | 保留域/排格 |
| 69 | backup_decrypt_prep.py | 8816 | ab2de4a9 | 2c9ddede | 已推·待验收 | 保留域/排格 |
| 70 | d1_write_probe.py | 9529 | bda28a4f | 2c9ddede | 已推·待验收 | 验收排格 |
| 71 | agency_proto.mjs | 8730 | a391e2bc | 2c9ddede | 已推·待验收 | 保留域/排格 |
| 72 | erp_proto.mjs | 6573 | 933c93bb | 2c9ddede | 已推·待验收 | 保留域/排格 |
| 73 | trial_slots.py | 3749 | b4b53650 | 2c9ddede | 已推·待验收 | 验收排格 |
| 74 | batch4-manifest-20261227.md | 11197 | 6bfb86d2 | 914ffaf2 | 已推·待验收 | 读件/证据 |
| 75 | lang-entry-removal-20261227.patch | 373181 | ecab79a9 | 914ffaf2 | 已推·待验收 | 裁11语言口径 |
| 76 | star-index-proto-20261227.json | 576433 | 95625e99 | 914ffaf2 | 已推·待验收 | 裁5星图冻结 |
| 77 | star-index-rebuild-20261227.md | 3378 | b93125b1 | 914ffaf2 | 已推·待验收 | 裁5星图冻结 |
| 78 | skill-switch-free-20261227.patch | 2439 | 4f832a9e | 914ffaf2 | 已推·待验收 | 裁2五中心档位 |
| 79 | skill-switch-advanced-20261227.patch | 3029 | 66fcd5a5 | 914ffaf2 | 已推·待验收 | 裁2五中心档位 |
| 80 | data-tier-entry-20261227.patch | 1371 | 08d3e7cc | 914ffaf2 | 已推·待验收 | 裁2五中心档位 |
| 81 | data-tier-medium-20261227.patch | 1535 | 7fa0da8b | 914ffaf2 | 已推·待验收 | 裁2五中心档位 |
| 82 | creation-tier-entry-20261227.patch | 2284 | 3d93d704 | 914ffaf2 | 已推·待验收 | 裁2五中心档位 |
| 83 | creation-tier-free-20261227.patch | 1254 | 4f69c8cb | 914ffaf2 | 已推·待验收 | 裁2五中心档位 |
| 84 | shop-ads-tier-caseA-20261227.patch | 991 | 7ee360c0 | 914ffaf2 | 已推·待验收 | 裁9商店广告 |
| 85 | shop-ads-tier-caseB-20261227.patch | 861 | 84930c21 | 914ffaf2 | 已推·待验收 | 裁9商店广告 |
| 86 | gba-guard-20261227.patch | 2708 | 493d6206 | 914ffaf2 | 已推·待验收 | 保留域/排格 |
| 87 | devmarket-proto-20261227.md | 2178 | 4cdfe9e2 | e1f8e23c | 已推·待验收 | 保留域/排格 |
| 88 | legal-gates-proto-20261227.md | 2181 | 0f809bb6 | e1f8e23c | 已推·待验收 | 保留域/排格 |
| 89 | guanshi-proto-20261227.md | 2156 | 748df8e8 | e1f8e23c | 已推·待验收 | 保留域/排格 |
| 90 | strategist-proto-20261227.md | 3098 | 249f081b | e1f8e23c | 已推·待验收 | 保留域/排格 |
| 91 | translate-proto-20261227.md | 2056 | e14b10b0 | e1f8e23c | 已推·待验收 | 保留域/排格 |
| 92 | search-proto-20261227.md | 3159 | c96fa8e6 | e1f8e23c | 已推·待验收 | 保留域/排格 |
| 93 | gemini-proto-20261227.md | 3435 | cc1fcb27 | e1f8e23c | 已推·待验收 | 保留域/排格 |
| 94 | evac-step2-shadow-20261227.md | 2696 | edd24b1e | e1f8e23c | 已推·待验收 | 裁4 gw交接/撤离 |
| 95 | oauth-proto-20261227.md | 3279 | 3d91c4e7 | e1f8e23c | 已推·待验收 | 保留域/排格 |
| 96 | freefall-proto-20261227.md | 2262 | 74a54ca6 | e1f8e23c | 已推·待验收 | 保留域/排格 |
| 97 | cipher-vault-proto-20261227.md | 3028 | 3f912390 | e1f8e23c | 已推·待验收 | 保留域/排格 |
| 98 | rae-proto-20261227.md | 3964 | 606c31ce | e1f8e23c | 已推·待验收 | 保留域/排格 |
| 99 | capacity-proto-20261227.md | 2236 | 6736dc79 | e1f8e23c | 已推·待验收 | 保留域/排格 |
| 100 | catalog-bite-20261227.md | 3387 | 4fb4f425 | e1f8e23c | 已推·待验收 | 裁8 bite |
| 101 | rounds-proto-20261227.md | 2356 | 23062978 | e1f8e23c | 已推·待验收 | 保留域/排格 |
| 102 | licence13-sign-20261227.md | 6187 | 92b8b367 | e1f8e23c | 已推·待验收 | 裁6许可13 |
| 103 | batch5-sign-20261227.md | 3277 | dd2fb85a | e1f8e23c | 已推·待验收 | 裁7批五 |
| 104 | blind-judge-prep-20261227.md | 3466 | 7106fdef | e1f8e23c | 已推·待验收 | 保留域/排格 |
| 105 | morning18-20261227.md | 3569 | a7ddb70f | e1f8e23c | 已推·待验收 | 读件/证据 |
| 106 | embedding-probe-20261227.md | 2202 | 90447961 | e1f8e23c | 已推·待验收 | 读件/证据 |
| 107 | knock-final-20261227.md | 7803 | 4010c406 | e1f8e23c | 已推·待验收 | 读件/证据 |
| 108 | batch5-manifest-20261227.md | 7061 | 840db9bf | e1f8e23c | 已推·待验收 | 读件/证据 |
| 109 | devmarket_proto.mjs | 5306 | b870cae8 | e1f8e23c | 已推·待验收 | 保留域/排格 |
| 110 | legal_gates_proto.mjs | 6999 | 1dcdd219 | e1f8e23c | 已推·待验收 | 保留域/排格 |
| 111 | guanshi_proto.py | 9554 | e671c7d9 | e1f8e23c | 已推·待验收 | 保留域/排格 |
| 112 | strategist_proto.py | 8678 | 1810e9f4 | e1f8e23c | 已推·待验收 | 保留域/排格 |
| 113 | translate_proto.mjs | 5272 | 0f5a3f59 | e1f8e23c | 已推·待验收 | 保留域/排格 |
| 114 | search_proto.mjs | 7890 | a03a52c5 | e1f8e23c | 已推·待验收 | 保留域/排格 |
| 115 | gemini_proto.mjs | 11490 | 71503a20 | e1f8e23c | 已推·待验收 | 保留域/排格 |
| 116 | evac_step2_shadow_run.py | 7676 | affb5997 | e1f8e23c | 已推·待验收 | 裁4 gw交接/撤离 |
| 117 | oauth_proto.mjs | 11041 | 2650d6af | e1f8e23c | 已推·待验收 | 保留域/排格 |
| 118 | freefall_proto.mjs | 11831 | e04c83ad | e1f8e23c | 已推·待验收 | 保留域/排格 |
| 119 | cipher_vault_proto.py | 8226 | 3e2aa1d8 | e1f8e23c | 已推·待验收 | 保留域/排格 |
| 120 | rae_proto.mjs | 11377 | bbc9379a | e1f8e23c | 已推·待验收 | 保留域/排格 |
| 121 | capacity_proto.py | 6472 | cf731285 | e1f8e23c | 已推·待验收 | 保留域/排格 |
| 122 | catalog_bite_check.py | 4270 | 4c3f8289 | e1f8e23c | 已推·待验收 | 验收排格 |
| 123 | rounds_proto.py | 7165 | 68f2cec8 | e1f8e23c | 已推·待验收 | 保留域/排格 |
| 124 | licence13_sign.py | 10638 | f0155c62 | e1f8e23c | 已推·待验收 | 裁6许可13 |
| 125 | batch5_sign.py | 4586 | 119215c4 | e1f8e23c | 已推·待验收 | 读件/证据 |
| 126 | blind_judge.py | 8403 | 6f78b51a | e1f8e23c | 已推·待验收 | 保留域/排格 |
| 127 | batch6-manifest-20261227.md | 2413 | 4d640911 | 40c02ec6 | 已推·待验收 | 读件/证据 |
| 128 | xvalve-proto-20261227.md | 1534 | 5ccec17c | 40c02ec6 | 已推·待验收 | 保留域/排格 |
| 129 | engines-proto-20261227.md | 2204 | 55448c18 | 40c02ec6 | 已推·待验收 | 裁12试跑四槽 |
| 130 | presence-proto-20261227.md | 2219 | e9f0ccac | 40c02ec6 | 已推·待验收 | 裁3 fresh两案 |
| 131 | xvalve_proto.py | 6186 | 8f7b8bad | 40c02ec6 | 已推·待验收 | 保留域/排格 |
| 132 | engines_proto.py | 9343 | 8126b00c | 40c02ec6 | 已推·待验收 | 裁12试跑四槽 |
| 133 | presence_proto.mjs | 8767 | 37022c28 | 40c02ec6 | 已推·待验收 | 裁3 fresh两案 |

## 下一步

- 指挥官回信后逐件验收/裁定落字，裁到哪件开哪件施工；验收才销账，六弟不自销。
- 本表生成后新交付（如晨包19/二敲/第七批清单等）不在 133 内，另批推仓更新 MANIFEST 后再追踪，不冒充已入表。

## 边界

只读核 MANIFEST+git 首入提交+信件面落表，未推仓、未发信、未改本体、未部署、未收费、未碰 D1、未删件、未弹新卡。delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。
开关账开工 2026-12-27T09:10:52+08:00 北京时间 + 交付行（hot_auto 自动）；交付走 hot_auto deliver 带双 expect，不自销账。
