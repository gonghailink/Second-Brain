# licence归属传播闭合本地施工核查（2026-12-29 S2真活）

判定：**待补——传播核缺口已补齐亲测 7/7，供给面接线与生产回读未做，propagation_closed 仍 false**。承 propagation stage（核 8,880B `84ff3f38`、测试 5,475B，5/5）与 closure supply descriptor（供给 0/4）。不推仓不部署不自销账，攒批交指挥官统一推（目标主仓 `src/lib/`，取代 s1 propagation stage 同名核、勿双推）。

## 亲核缺口（旧核实测逻辑漏洞）

1. 空供给清单真空过：obligations 有、supply_items=[] 时 verdict=ready，空清单冒充可供给。
2. 重复义务分面冲突不报：同源同 kind/signed/署名但 facet_attributions 不同，旧核只记 duplicate note，分面义务被吞。
3. 分面 unknown 不拦、分面 share_alike 无隔离要求：facet nc 有拦，unknown/SA 分面可混入供给。
4. cc0/public_domain 已声明署名可改写：声明了 attribution_text 的 cc0 源，供给件带改写串旧核不查。
5. 重复供给件不报：同源两件清单歧义旧核静默合并。
6. 施工中亲跑新测试抓到真 bug：cc0 主源带 SA 分面、衍生标 share_alike 时被主源 derivative mismatch 误拦——已修： present SA 分面合法强制衍生标 SA 时豁免 mismatch，其余改标仍拒。

## stage两件（`push-stage-s2-licence-propagation-closure/src/lib/`）

- `licence-attribution-propagation-core.ts` 10,181B md5 `2fe1a60f…`：旧核全文承接 + 六处补齐——`empty_supply_manifest`、`duplicate_supply_item:<源>`、义务冲突比较含分面集、`duplicate_facet_obligation:<源>`、`facet_unknown_not_supplyable`、`facet_share_alike_isolation_missing`、已声明署名不分 kind 逐字携带、SA 分面强制衍生标豁免。输出恒 propagation_closed=false、sellable=0、price=null、purchasable=false、charging=false。
- 测试 8,678B md5 `d0ae276c…`，7 例（旧 5 例全保留 + 闭合缺口 2 例）。

## 验证亲跑

临时落 sb434 vitest **7/7 绿**（首跑 6/7 抓到上述 mismatch bug、修后复跑 7/7），临时副本已删无残留；未跑全量 tsc 不冒充全绿。

## 闭合仍欠（指挥官/供给席）

1. 推本 stage 取代 s1 propagation 核（远端重对齐勿整件覆盖，本地旧 licence 脚本/候选卡勿推）。
2. 供给面产清单逐源附义务+署名原文过本核，blocked 不出仓；义务真相读卡面 licence_evidence 不另抄。
3. B/C/D/openalex 签批后义务表同轮扩；SA 隔离、NC/unknown 停供口径不变。
4. 白天 12:00–20:00 部署后生产回读抽验（A7 署名逐字、ror location 分面 GeoNames 署名、hold 源零出现）+ 异席抽验，才称传播闭合。

硬闸不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118、facade_ready=false。未改卡、未签批、未首抓、未注册、未外联、未推仓、未部署。
