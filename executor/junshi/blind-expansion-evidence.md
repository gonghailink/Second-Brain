# 军师盲测扩容新意图真样本证据（2026-12-25）

- 扩容三新意图：markets 市场 / courts 法院 / currencies 货币（此前 31 格册面之外的新意图），各四层×10 真实主体手工名单，共 120 主体；判定逻辑用既有 `code/junshi_{markets,courts,currencies}_check.py` 未改一字。

- markets（市场）：`markets-true-sample.json` 3,737B sha256 `0ba407b8cf76c1add32a680091e4a354ead85915e63a9b5e731c40b7e59acd25`；判定 valid，CLI exit 0 valid，篡改对照（surveyed 10→9）invalid，读回 12/12 PASS。
- courts（法院）：`courts-true-sample.json` 3,696B sha256 `ef5ae1f671dab31049e474015e7ee084610855d41b8a311de254c7f76d6c7b7f`；判定 valid，CLI exit 0 valid，篡改对照（reviewed 10→9）invalid，读回 12/12 PASS。
- currencies（货币）：`currencies-true-sample.json` 3,904B sha256 `c74d5caa8a91f4201bb2a9147eaf11b29484eb1639f74956f1315ab2416c5285`；判定 valid，CLI exit 0 valid，篡改对照（converted 10→9）invalid，读回 12/12 PASS。

- 诚实边界：真样本真判定扩容，不是点灯——lights_lit=0、true_number=0/31、flips=false、price=null；手工名单未经机构逐项核验，册面派生口径不冒充审计；无真实 ROLES/SEAL/盲测题/评分，新意图未入 31 格真数口径。只本地、未推仓、未部署，主席亲推。入仓建议 `executor/junshi/blind-expansion-new-intents/`。
