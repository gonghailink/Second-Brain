# 团队同版同步件报告（liudi-skill-sync-s1-1225，2026-12-25 19:37 CST）

James 令先把 Skill 施工完、应用起来。本件 = 团队同版同步：bundle 清单 + hash 对账脚本，指挥官席拉取后逐件验 sha，不一致不装。

## 实物
- `wiki/scripts/sync_verify.py` 5,522B sha256 `ea3cb44e3a63e711bcd13473f70c4ea418e0b2901b87ae6d4fcc3ea76da78799`
  - `generate` 生成同步清单；`verify` 拉取对账（只验不装：不复制/不覆盖/不删除）；`repo-diff` 与仓库 ref 逐件比对。
  - 装机铁律：任一缺失/bytes 不符/sha256 不符 => 判定不装、exit 1、列差异件；全对版才可装。
- `wiki/bundle-sync-manifest.json` 8,110B sha256 `e07a4d6b2b59275cff4bf04110da8ecf99a09e147229129495d7b8fe26713b0b`
  - 同步集 35 件、69,285B：README/hot/log/manifest/manifest22/catalog-15skills/cmd326·327·328 三报告/derived22 共 24 页/scripts/progress_sync.py/bundle.json，每件 bytes+sha256。
  - 不同步（本地件明标）：chair-* 主席页、commander-323a9611/ 镜像、derived/ 试点派生、simplemem-pilot/（盲测未过、未验收不推）。

## repo skill-brain/wiki 现况与本地差（实跑）
- 仓库 ref `origin/main` = `c9ffdee2fe9f90f59523aff0b06b3a66f60465fd`（本地已 fetch 引用；远端此后新推未在此核）。
- repo 件 35 = 本地同步集 35，**同版 35/35、异版 0、本地有仓无 0、仓有同步集外 0**（逐件 bytes+sha256 比对，含 hot.md/log.jsonl）。
- 结论：已推仓部分与本地同步集零差；团队同版差的不是内容，是指挥官席拉取对账这一步——本件把这一步做成一条命令。

## 验证（实跑）
- generate：35 件 69,285B missing=[] exit 0。
- verify 本地：全对版 35/35 exit 0。
- 篡改测试（/tmp 副本改 hot.md + 删 manifest22.jsonl）：判定不装 2/35 exit 1，逐件点名。原文件未动。

## 指挥官席用法
拉取后：`python3 sync_verify.py verify --manifest bundle-sync-manifest.json --root <拉取的 skill-brain/wiki 目录>`；exit 0 才装，exit 1 不装并回差异件。

## 诚实标注
- 本件两新文件（sync_verify.py、bundle-sync-manifest.json）**尚未推仓**，待主席裁定合并推（不推未验收包）；推仓后指挥官席拉取对账才算团队同版闭环，未拉取前不称同版完成。
- 不自销账、不碰 D1、真数未翻，待指挥官验收。
