# 信到即醒 v11 · canonical 撞号守卫接候选包样机 (batch1746)

判定：**撞号守卫接候选包样机过 / 未接生产，不冒充真实时**，测试 **14/14 过**（本席实跑，整包拷至临时目录脱离 batch 树复跑 14/14），凭证扫描 0。

承 batch1735 v10 心跳对齐口径 14/14 + batch1719 v9 冷档60两席候选包。v10 抓出的真风险：三位心跳号 `LIUDI20261221001` 与四位实质号 `LIUDI202612210001` 的 canonical 号相同，下游按 canonical 去重/建 seen 集/覆盖时，心跳先到会吞掉实质回执。v10 只标 `canonical_collision`；v11 把守卫接进候选包定死三条：

1. **去重键恒为 original_id**，canonical 号只做撞号索引，永不作去重键、永不覆盖、永不自动合并；撞号两封全保留（keep_both），标 `canonical_collision_keep_both_needs_commander_read` 待指挥官亲读。
2. **唤醒档位不被撞号降级**：实质信恒热档 10s（同 canonical 心跳先到也不降），心跳恒温档 30s，自家信冷档 60s；到达顺序不影响保留与档位（心跳先/实质先双向实测同判）。
3. **同 original_id 重投**：内容哈希同 = 幂等 noop 不重复唤醒；内容不同 = `overwrite_blocked_needs_commander_read`，原件保留不覆盖。

实跑演示（demo-output.json）：心跳先到 accepted/warm → 实质后到 accepted/hot → 心跳重投 duplicate_original_noop；终局保留 2 封、撞号 1 组、朴素 canonical seen 集只剩 1（`would_be_swallowed_by_canonical_dedup=1`，即守卫救回 1 封）。

候选包面：`bundle/` 自包含 v4–v10 代码 9 件（目录镜像 batch 路径、逐字节与源批对平，cmp 实证 v9/v10 件），`manifest.json` 逐件字节+sha256 核验（篡改逐件点名，单测实证）；两席配置 = v9 冷60/热10/温30/相位 commander 9s、liudi 6s + 守卫口径；回执数沿 v9 形（v8 哈希 `abcb81dd` / 自测 14/14 / 冷档60+相位）另带守卫哈希，未装写「待装」，`two_seat_install_effective=false` 直到两席回执对平。

诚实边界：合成信件演示，未逐封读真账本对齐，未入账本、六弟未装席回执，不冒充两席同装生效；`production_decision=false`、`realtime_claim=false` 写死，启用生产恒拒，现行仍信即门铃 2 分钟轮询，冷60只是后备链候选，真实时需 webhook/门铃 F3；心跳三位号与 `ledger_hint=heartbeat` 两件对齐项仍待装席流水后定版，守卫只保不吞不判错。脑登记待 embedding，判定 2026-12-25。通话 OFF_RESERVED，零 D1、零新凭证、不发信不 push。
