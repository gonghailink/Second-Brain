# Skill冻结推包脚本备（liudi-skill-freeze-s2-1225，2026-12-25 19:46 CST）

James令先把Skill施工完、应用起来。本件=冻结推包脚本备：最后一件 deliver 后
generate＋一包推＋回读流程 dry-run 实测。**不推仓、不自销账。**

## 建成实物
- `wiki/scripts/freeze_push.py` 9543B，sha256
  `efa6d9f92a5153b0a4fa97c6977c985981f6af7fb693e86794416125660dbc59`
  （py_compile 过）。口径复用 sync_verify 同步集，不另起清单口径：
  chair 页/commander 镜像/merged 副本/simplemem 试点/锁文件不入包。

## 冻结流程（一条命令）
`python3 scripts/freeze_push.py --wiki . --repo ~/workspace/repos/Second-Brain --out /tmp/skill-freeze`
1. 前置闸：hot check fresh＋progress_sync verify 哈希链通，不通不冻结（exit2）。
2. 快照冻结：同步集逐件只读一次入内存，generate 清单与暂存包同源同瞬——
   并行 deliver 改源件只触发收尾 stale 检测，不撕裂包内一致性。
3. repo 差集：只读 git ls-tree/cat-file 对 origin/main 分同版/异版/新件/仓有集外。
4. 一包暂存：异版＋新件＋生成的 bundle-sync-manifest.json 落暂存
   `skill-brain/wiki/`（同版件仅复制供回读验，不计推包）。
5. 回读模拟：sync_verify verify 对暂存包逐件 bytes+sha256，全对版才算包可推。
6. 冻结失效检测：收尾重算源件 hash，任一变（log/hot 随 deliver 必变）
   即冻结过期 exit2，须最后一件 deliver 后重跑——旧冻结自动作废，不推过期包。
7. 产出 freeze.json：冻结时点/log 尾 seq+hash/推包件单/差集/实推步骤。

## dry-run 实测（19:46:12 CST，本席实跑）
- 前置闸过：hot fresh、log 哈希链 chain_ok（冻结时 log 尾 seq45）。
- generate：同步集 81 件、284328B，missing 0；
  manifest sha256 `17a0369bcd2d59ddc6109f842b0be4b8d146bd025e1fc7ca24cbcf9260c657cc`。
- 差集（repo origin/main 59 件）：同版 45、异版 14、新件 23、仓有集外 0；
  推包 37 件、183554B。
- 回读模拟：暂存包 sync_verify **81/81 全对版 exit0**。
- 冻结过期正确触发：冻结期间并行线 deliver 改 hot.md/log.jsonl，
  stale 检测点名两件 exit2——证明旧冻结不会被误推，最后一件 deliver 后重跑即新冻结。
- 首跑曾抓真竞态：清单生成后复制暂存期间源件被改，包内 3 件不一致被回读挡下；
  已修为内存快照同源，复跑包内一致、仅 stale 触发。
- 负测：`--execute` 无主席裁定引用拒绝 exit3；暂存副本篡改 hot.md 1B，
  sync_verify 判不装 1/81 exit1 逐件点名；干净暂存 exit0。

## 实推口径（主席裁后，脚本恒不推）
脚本恒 dry-run 备包；`--execute --chair-approved <裁定引用>` 也只打印步骤：
主席裁定在手→推前重拉 origin/main head 复核差集→最后一件 deliver 后重跑冻结→
单次 push_files 一包推（一施工一卡，批准通道）→远端逐件回读 bytes+sha256→
对方 sync_verify exit0 才报团队同版，不一致不装。防脚本绕批准通道。

## 诚实标注
- dry-run 备包通 ≠ 已推仓 ≠ 团队同版 ≠ 指挥官验收；本件未推仓。
- 本报告 skill-freeze-push-20261225.md 与 freeze_push.py 落件后同步集再增，
  本次冻结数字为报告落件前快照，实推冻结以最后一件 deliver 后重跑为准。
- freeze_push.py 未入 sync_verify 同步集（本地备包工具）；如须随包入仓供团队复跑，
  须主席裁定后在 sync_verify FIXED 加一行再冻结。
- 真数未翻，不自销账、不碰 D1，待指挥官验收。
