# 证据增量253（batch1306）

判定：**入仓过**，凭证扫描 0 命中。

承增量252 覆盖至 batch1265，按序取下一段 1266–1271，不跳号，共 **8 件 / 18,292B** 入证据仓 `gonghailink/Second-Brain` `team-docs/batch-evidence-20261220/`，提交 `c01ec266` 已推 main，fetch 回读 local=origin，工作树干净。入仓前 5 秒稳定性复核哈希一致，仓内副本与源文件逐件 sha256 对平 8/8（manifest.json 逐件登记）。累计仓内实数 **3,790 件 / 98,273,329B**（find 逐件求和对平）。

- `batch1266/blueprint-index97/README.md`（5,728B，sha256 `f9a1a9ec20c4…`）
- `batch1267/letter-check104/README.md`（1,940B，sha256 `8b5724ba3ed3…`）
- `batch1268/evidence-inc244/README.md`（1,216B，sha256 `e92642cfe7fd…`）
- `batch1268/evidence-inc244/manifest.json`（1,501B，sha256 `031532a30313…`）
- `batch1269/supervision-check80/README.md`（2,325B，sha256 `476d7e8324d2…`）
- `batch1270/evidence-inc245/README.md`（1,122B，sha256 `4534673d462b…`）
- `batch1270/evidence-inc245/manifest.json`（1,287B，sha256 `3650f5375a85…`）
- `batch1271/daily-22-refresh100/README.md`（3,173B，sha256 `629aa1fc071a…`）

口径不变：货架大文件（gz/jsonl）、快照件、代码件不入证据仓。本增量自身 README/manifest 下增量补入；下一段自 batch1272 起。
