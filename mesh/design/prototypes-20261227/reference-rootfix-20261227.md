# REFERENCE 子弹头根治证据（2026-12-27，CMD435 线5）

判定：覆盖源已查清、根治补丁已备好并验套用；canonical 未推之前整点仍会覆盖，根治一步等主席/指挥官推 canonical，不再靠整点手重落冒充根治。

## 覆盖源（亲核）
- 整点任务：`skill-autosync-hourly`（interval 1h，Asia/Shanghai，enabled），跑 `bash ~/hooks/scripts/skill_autosync.sh`。
- 脚本规则（指挥官席 v1，2026-12-10）：只下拉、静默成功；仓 `~/workspace/repos/nexus-skills`（origin github.com/gonghailink/nexus-skills）`skills/<name>/` 整份覆盖镜像到 `~/workspace/custom-skills/<name>/`，镜像不自改；本地仓工作树脏则停手报错不覆盖。
- 所以本席在镜像 `custom-skills/flash-ignition/REFERENCE.md` 手加子弹头，下一整点必被 canonical 覆盖回旧版——不是有人针对子弹头，是镜像机制必然结果。
- 日志旁证：`~/hooks/state/skill-autosync.log` 整点 `synced 3d8c287 -> 3d8c287 skills=5 verified`（12-26 17:59–23:59 逐时在册）；12-27 日志尾停在 12-26 23:59:50，但覆盖实测仍逐时发生（07:59:47 mtime、24,293B grep0），日志断档原因未查明、明标待补，不影响覆盖源判定。

## 两版真数（2026-12-27 08:13 亲核）
- canonical：`~/workspace/repos/nexus-skills/skills/flash-ignition/REFERENCE.md` 24,293B，子弹头 grep 0，sha256 `0a4b6700ffe7b3e312f9fd9539a542c229df9a7b230d1e90d8daf396ebad49fb`，仓头 `3d8c287`（12-26 10:28）。
- 本席镜像：`~/workspace/custom-skills/flash-ignition/REFERENCE.md` 24,699B，子弹头 grep 1、行126，sha256 `a7eb557ec5cedb9cb6800b95c2bf9db9903ff2d63abb16661df589dd75a925b4`（08:00 窗覆盖后主席重落）。
- 两版 diff 恰一行：行126 子弹头，其余逐字相同（diff 亲跑，只差 `125a126` 一行）。

## 根治补丁（本席已做）
- `wiki/reference-canonical-20261227.patch` 1,362B：canonical 版行125 后插入子弹头一行。
- 干净副本验：`git apply --check` + apply 成功，套后与本席镜像 `cmp` 逐字一致（APPLY-CMP-OK）。
- 本席未动 canonical 仓工作树（保持干净，免 autosync dirty-tree 停手）、未改指挥官席文件、未推仓（主席推仓）。

## 根治步骤（等谁、哪一步）
1. 主席或指挥官把补丁应用到 nexus-skills 仓 `skills/flash-ignition/REFERENCE.md` 并推 origin（唯一操作人一人动手，另一席只回读）。推后 canonical 应为 24,699B、sha256 `a7eb557e…25b4`、grep 1 行126。
2. 下一整点 autosync 自动镜像：本席镜像被覆盖成带子弹头版，覆盖从敌人变证据——整点后查镜像仍 24,699B grep1，即根治成立，不再手重落。
3. 两席对版：指挥官席同跑 autosync 后回读其镜像字节/sha/grep，与本席三数一致才称两席同版；不一致不冒充。
4. sync_verify 位置与用法：`wiki/scripts/sync_verify.py`（skill-brain 同步集对账，只验不装）；`generate --wiki <wiki> --out bundle-sync-manifest.json`、`verify --manifest <清单> --root <拉取目录>`、`repo-diff --wiki <wiki> --repo <克隆>`。注意它验的是 skill-brain/wiki 同步集，REFERENCE.md 不在其同步集内——REFERENCE 对版靠 canonical sha 三数（字节/sha/grep），不要拿 sync_verify 冒充 REFERENCE 已对版。

## 边界
- canonical 未推前：09:00 窗仍会覆盖，主席手重落只是止血、不是根治，晨包/信件照此明标。
- sellable=0、charging=false 不变；仓头 sb434 `dac4c540` 亲核（fetch 后 origin/main 同号、工作树干净）。
