# batch604 R2 冷备同步 2026-12-20 19:48 CST

判定:**冷备追平过 / keep-2 删旧待批 / 定时同步任务仍未建**。承 batch600「R2 冷备不过(滞后3天)」销账追平格。

## 实跑(一手,经 gw 总线 nexuscloud-drive)
- 同步前 R2 `NexusPrime/brain-cold/` 只有 1 包:`brain-2026-12-17.json.gpg` 518,508B。
- 上传最新 2 包(本地 GitHub backups 正本):
  - `brain-2026-12-18.json.gpg` 519,410B sha256 `9199ca83…2bd47`
  - `brain-2026-12-19.json.gpg` 528,677B sha256 `e88fbef7…18dd`(北京 12-20 07:58 落地包)
- 回读验收:stat 字节对平 + download 全量回读 sha256 逐包与本地相等,hash_match 2/2 True。结果 `sync-result.json`,脚本 `sync_r2.py`(默认 dry-run,`--apply` 才传,幂等同尺寸跳过,永不删除)。
- 同步后 R2 共 3 包(12-17/12-18/12-19),冷备不再滞后。

## 待批/待补(不擅动)
1. keep-2 删旧:`brain-2026-12-17.json.gpg` 为超出最新2包者,删除属不可逆,等掌舵人点头或指挥官按定版留痕执行(软删进回收站可恢复,硬删另批)。
2. gw-cron backup-sync 定时任务仍未建(batch600 实锤 cron_jobs 8 个无此任务):每日北京 08:30 后跑本脚本 --apply,字节/hash 对平才报成功,失败进夜巡。建任务归指挥官/六弟施工,本件脚本可直接挂。
3. 独立解密演练仍欠(密码保留域,指挥官亲手)。
