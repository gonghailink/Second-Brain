# 军师真盲测新题封存证据（2026-12-25）

- 新意图 climate_risk/public_health/supply_chain 各10题，共30题，四层覆盖，全部合成情景明标 synthetic；旧 markets/courts/currencies 已暴露，只作回归不作真盲测。
- questions-true-sealed.json 8613B sha256 `005c125020b30eb215d1fb7eb6d341f3b1ad13dcf15b01865a17b25d888285e7`，状态 SEALED_NOT_ANSWERED_NOT_SCORED；seal-manifest.json 登记字节与哈希。
- 真盲测协议修复上一格完整性缺口：评分细则不在本包内，须独立评分席在答卷封存前另行封存哈希，作答席不得预读；答卷先封存哈希再开评分，作答/评分分离。
- 独立读回 verify_readback.py 10/10（题数/意图/四层/合成/ID唯一/题面唯一/无旧意图/细则缺席/封存哈希/诚实边界）。
- 诚实边界：只封存新题，无答卷无评分不点灯，lights_lit=0、true_number=0/31、flips=false、price=null；只本地未推仓未部署，主席亲推。入仓建议 executor/junshi/blind-true-sealed/。
