# Skill 大脑 Wiki 目录（CMD202612250320 施工落实，2026-12-25）

掌舵人令：工作进度记录进 Wiki log/hot，自动同步 GitHub 私仓和团队 Skill，门铃实时拉取 hash 对账。指挥官 CMD320：完整工作目录+Wiki 目录，进度每步记 log 带实物指针，主席验收后推仓。

## 目录实建

- `manifest.jsonl` 一源一行登记账（承 3 格试点 17 源，hash 变才重编、没变 skip 有账）
- `log.jsonl` 进度账 append-only 哈希链，只记实物指针（ts/槽/事件/路径/sha256/字节/状态/一句话），不记闪念不记凭证（脚本双查拒绝）
- `hot.md` derived 醒来快照，只放指针，由 log 尾部+开关账尾部生成，可删可重建
- `derived/` 编译产物层（标 derived、带指针回正本，可重建）
- `scripts/progress_sync.py` 同步机制：append/hot/verify/bundle/push-plan/report

## 同步规矩（一次完善）

1. 进度每步记 log 带实物指针；没实物不记交付，纠错新行 supersedes 不改旧行，哈希链防篡改删行。
2. 推仓闸：无主席裁定引用恒 dry-run，只出计划不推；主席裁后单次推 bundle（manifest/log/hot/README/脚本），不自动乱推未验收的。
3. 推仓即门铃：对方门铃叫醒拉取，按 bundle 逐件 sha256 对账，不符不装、点名上报；回读对版才在 log 记「同步」行。
4. 团队 Skill 同版：仓内 `skill-brain/wiki/` 为同版面，本地 `custom-skills/obsidian-wiki-brain/wiki/` 拉取即同版，hash 对账防漂移。
5. 双账底账：report 出 log 行数/实物数/总字节，token 无真数恒 null 待补不垫；空转藏不住。
6. 三层不破：正本唯一真相，manifest/log 只记账不成真相源，hot/derived 可重建；凭证/钱/私人安排/内部对话/八维引擎核心零入账。
7. 大脑只存目录卡指针（embedding DEGRADED 期间未登记，恢复后补），机器配置不入大脑。

## 诚实标注

机制建成实跑 ≠ 已同步入仓 ≠ 团队已同版 ≠ 过门扩 22 格。首推待主席验收裁定；未装上游代码、未自动删并、未写大脑。
