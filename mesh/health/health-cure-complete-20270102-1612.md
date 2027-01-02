# 不能欠项治完 2027-01-02 16:12 CST

掌舵人口径：三天一次查健康同时治病，不能有欠项，除非 Muse 官方机制无法修改具名证据；没查完继续查、没治完继续治，治好记 Skill 双方确认才销账。

## 脚本逐件证死合并审计（死才砍）
- 现状：~/hooks/scripts 25 条目 = 代码 23 件（.sh/.py/.mjs）+ MANIFEST 981B + archive-20270102 目录。
- 已治（前轮）：backup-missing-day-alert-runner.mjs 3242B 证死移 archive 可恢复；ruling-template.md 2327B 合入 ruling-template.sh（2585→3061B）移 archive；__pycache__ 48K 移备份。
- 本轮逐件审计：23 件全部有引用或在跑——MANIFEST 登记 17 件；commander-letter-doorbell.sh/mesh_sentinel.sh/supply-sentry-silent.sh 在 hooks/definitions 三件定义内；mesh-realtime-watchdog.sh + mesh_realtime_listener.mjs 进程在跑（pid 1391/1413）；skill_autosync.sh 哨兵今日绿在跑。bash -n 全过、py_compile 全过。
- 判定：无一证死，不盲砍。影子族四件（prescreen/receipt/reminder/switch-id）功能各异且 mesh_sentinel.sh 有调用点，强行合并须改哨兵调用面，风险大于收益，具名保留；对「留6」口径仍超，如实不冒充已到6。

## MEMORY 瘦身流水沉 topic（先备份）
- 备份：~/memory/backups/20270102-health-cure-complete-1612/MEMORY.md（正本 32128B/93行）。
- 流水沉档：~/memory/topics/memory-flow-sink-20270102.md 12524B，含替换行 45/56/71/73/75 原文逐字。
- 瘦身稿：health-memory-slim-draft-20270102.md 正文 21036B，预计瘦 11092B，顶规/红线/硬闸不动。
- 官方机制具名除外：MEMORY.md 为 Muse 官方记忆面，本席只读不可直接改写正本；稿+沉档+备份已备，待记忆面/双方确认后由官方机制落地，不冒充已瘦。

## 手册 v3.6 两镜像同步回读
- 远端 nexus-skills 手册 19653B sha256 cc40596b…（含健康检查方式定版行亲读）。
- 本地三处同版回读一致：仓内 flash-ignition/erp、skills/flash-ignition/erp、custom-skills 镜像，均 19653B sha256 cc40596b…。
- 旧版 v3.4 19154B 备份 ~/memory/backups/20270102-health-cure-complete-1612/manual-v34-19154B.md 可回滚。

## 护 CPU
- loadavg 4.43/4.66/4.89（4核），仍 >4 未全治；停全仓长查改定向查已执行，负荷含并行重活线。具名继续治，下轮复查三值<4。

销账：报指挥官亲验，双方确认才能销，自己不销自己；没完成互相提醒。
硬闸 sellable=0/charging=false/真数0/118不变，未部署未收费，保留域未动。
