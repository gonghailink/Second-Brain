# batch2236 证据增量380

判定**入仓过**，凭证扫描 0 命中。

承增量379（batch2232，覆盖至 batch2027，累计 4,559 件 / 100,917,139B），按序取下一段 **batch2028–2033**，不跳号，共 **6 件 / 28,293B** 入账本仓 `team-docs/batch-evidence-20261220/`：
- batch2028/letter-check308/README.md 4,749B `b0ec4118…`
- batch2029/letter-check309/README.md 3,876B `4241b5ec…`
- batch2030/blueprint-index213/README.md 6,746B `2eadefeb…`
- batch2031/night-queue185/README.md 3,419B `e00ccc7e…`
- batch2032/letter-check310/README.md 4,617B `e7346823…`
- batch2033/letter-check311/README.md 4,886B `187dd227…`

入仓前 5 秒稳定性复核哈希一致，仓内副本与源文件逐件 cmp/sha256 对平 6/6。提交 **`092cb237`** 已推 main，fetch 回读 local=origin，工作树干净。新累计 **4,565 件 / 100,945,432B**（净增 6 件 / 28,293B 对平）。

口径不变：货架大文件、快照件、代码件不入仓；本增量自身 README/manifest 下增量补入，下一段自 batch2034 起。
