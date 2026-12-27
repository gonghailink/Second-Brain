# 三引擎试跑四槽填槽判定表（2026-12-27，S4 liudi-trial-slots-s4-1227）

判定：四槽判定闸亲跑自测 12/12；四槽现全空、run_ready=False、槽空拒跑；冻结 sha 不变；未跑试跑、未填槽、sellable=0、charging=false。

- begin ack 2026-12-27 09:35:35、taken 09:35:36 北京时间，真延迟 39.6 秒，latency_unknown=false，开工行 09:35:37。
- 仓头亲核：sb434 fetch 后 origin/main=`05dfc3f2`（LIUDI082 knock2 + batch8 prototypes pushed），与派单仓头一致。
- 冻结包亲核不变：`trial_freeze.py --selftest` exit 0，questions=12、product4/data3/ops3/redline2、runs=48、cells=25、package_bytes=4314、package_sha256=`c8c31bc0469b8fef4a7e0b8ce02e6ff95be6fbcfcdfdbcc4ea7d00a186029034`、run_ready=False。换题/改锚点/改参数=哈希变=整跑作废。
- 判定闸 `wiki/scripts/trial_slots.py` 自测亲跑 exit 0：`selftest ok pass=12 fail=0 slots=4 freeze=c8c31bc0 run_ready_now=False sellable=0`。现状无参运行：run_ready=false、missing 四槽全列、problems=[]、embedding_degraded=true。

## 四槽填槽判定表

| 槽 | 填法 | 判定 | 现状 |
|---|---|---|---|
| ① model_version | 总线登记的模型版本字符串（凭证值不进文件） | 非空字符串才过，缺失点名拒跑 | ⏳ 空，待指挥官/总线登记 |
| ② retrieval_snapshot_sha256 | 检索快照 64 位十六进制 sha256；embedding DEGRADED 期间须 degraded_label=True 明标降级面 | sha 非法拒；降级未标报 embedding_degraded_unlabelled 拒，不许降级检索冒充正常快照 | ⏳ 空，embedding 仍 DEGRADED（09:19 探针 HTTP 400 命中 0），等恢复或明标降级二选一落字 |
| ③ blind_raters_2plus1 | 两评+分歧第三评，三人互异 | 人数≠3/重复/空名拒 | ⏳ 空，待指挥官点名 |
| ④ commander_confirm | 指挥官确认开跑，严格布尔 True | 非 True（含 "yes" 字符串）拒 | ⏳ 空，08:50/09:30 两敲后尚无回信 |

- 填槽顺序建议（不自填）：指挥官确认+点名盲评三人可先行；模型版本走总线登记；检索快照等 embedding 恢复或明标降级落字。填齐后同题同预算开跑（calls≤8/tokens≤12,000/wall≤180s、胜负线 D−A≥0.15），接近完美才呈掌舵人定版，开跑只验方法不施工。
- 旁证：triad all PASS；REFERENCE 24,699B 子弹头 grep 1（09:00 整点镜像后仍在，根治成立本席面）。

边界：只备判定表+亲跑判定闸，未跑试跑、未填槽、未改冻结包/本体、未部署、未收费、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false。不自销账，待指挥官填槽/验收。
