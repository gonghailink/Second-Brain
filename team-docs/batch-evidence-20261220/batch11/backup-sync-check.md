# 备份 sync dry-run 复核（2026-12-20 五线十一批第4线）

实跑：`sync-latest2.py --dry-run` exit=0（只读 list，未上传未删除）。

## 实数
- 本地/GitHub backups 最新仍 **brain-2026-12-19.json.gpg 528,677B** sha256 e88fbef7…18dd；**12-20 今日包仍未见**（应北京05:30出，验收第一查未闭，须查 Actions brain-backup 当日结论/补跑）。
- R2 NexusPrime/brain-cold/ 仍仅 **1包** 12-17 518,508B etag d6ce69b1…a96，落后2天未追赶。
- dry-run 候选正确：12-18 519,410B sha256 9199ca83…bd47、12-19 528,677B，最新2包口径对。
- keep-2：网盘现1包无待删；补齐后12-17成待删，报批不自动删。

## 判定
- dry-run 清单：**过**（候选/远端/哈希三对平）。
- 同步本体：**不过**——apply 路径仍 TODO（upload schema 未核对，脚本主动拒盲传），gw-cron handler/secret/cron行三缺口未建。
- 今日包：**待补**——12-20包缺失原因未查。

## 下一步序
1. 查 Actions 12-20 brain-backup 结论，失败补跑回读12-20包。
2. 核 nexuscloud-drive__upload schema 后启用 apply，上传最新2包→stat→download哈希对版。
3. handler+secret+cron行三件挂载，手动触发三证销账。
