# 三引擎试跑四槽准备（2026-12-27，S1 liudi-trial-slots-s1-1227）

判定：四槽判定闸建成并亲跑自测 12/12；四槽现全空、run_ready=False、槽空拒跑成立；未跑试跑、未改冻结包、sellable=0、charging=false。

- begin ack 2026-12-27 08:11:04、taken 08:11:06 北京时间，真延迟 22.71 秒，latency_unknown=false，开工行 08:11:07。
- 仓头亲核：sb434 本地 HEAD=`9cee180b`（派单仓头）脏 0；fetch 后 origin/main 已进到 `601efd0a`（CMD435，施工中到达，未合并未处理，交主席取信）。
- 冻结包亲核不变：`trial_freeze.py --selftest` exit 0，questions=12、product4/data3/ops3/redline2、runs=48、cells=25、package_bytes=4314、package_sha256=`c8c31bc0469b8fef4a7e0b8ce02e6ff95be6fbcfcdfdbcc4ea7d00a186029034`、run_ready=False。换题/改锚点/改参数=哈希变=整跑作废。
- 判定闸 `wiki/scripts/trial_slots.py`：四槽 model_version / retrieval_snapshot_sha256（64 位十六进制）/ blind_raters（两评+分歧第三评、三人互异）/ commander_confirm（严格 True）；任一缺失点名 missing 并拒跑；冻结哈希不符报 freeze_sha_changed_rerun_void；embedding DEGRADED 时快照须 degraded_label=True 明标降级面，未标拒（不许降级检索冒充正常快照），恢复后可不带标签。
- 自测亲跑 exit 0：`selftest ok pass=12 fail=0 slots=4 freeze=c8c31bc0 run_ready_now=False sellable=0`，覆盖全空拒、满槽过、逐槽缺一拒、降级未标拒、非降级免标过、冻结变作废、评者重复拒、快照 sha 非法拒、确认非 True 拒。现状无参运行：run_ready=false、missing 四槽全列。
- 填槽顺序建议（不自填）：指挥官确认开跑+点名盲评三人可先行；模型版本走总线登记（值不进文件）；检索快照等 embedding 恢复或明标降级二选一落字。填齐后同题同预算开跑、胜负线 D−A≥0.15，接近完美才呈掌舵人定版，开跑只验方法不施工。
- 旁证：triad all PASS；REFERENCE 24,699B 子弹头 grep 1（08:00 窗主席已重落，09:00 窗再核）；embedding 仍 DEGRADED 明标在闸内。

边界：只做判定闸+亲跑，未跑试跑、未填槽、未改冻结包/本体、未部署、未收费、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false。不自销账，待指挥官填槽/验收。
