# Skill合并包推仓前对账清单（liudi-skill-bundle-s1-1225，2026-12-25 19:39 CST）

James令先把Skill施工完、应用起来。本件=合并包推仓前对账：本地wiki全件 vs repo `skill-brain/wiki` 差、待推件清单、主席裁定一包推。**本件只对账不推仓、不自销账。**

## 对账口径与实数（实跑逐件bytes+sha256）
- 本地 wiki 全件：244 件、401589B（`~/workspace/custom-skills/obsidian-wiki-brain/wiki/`）。
- repo `gonghailink/Second-Brain` `skill-brain/wiki/`：44 件、108289B，ref `origin/main`=`c4a39bce9d4cb2fd7a54368ba4d665a0cb93b827`（本地已fetch引用；远端此后新推未在此核，推前须重拉head复核）。
- 不同步本地件 185 件明标排除：chair主席页本地件 112、pycache 1、commander镜像 20、simplemem试点盲测未过不推 8、merged合并树副本(已装回应用面) 44；另 `.hot-auto.lock` 0B锁文件不推。
- 同步候选集 59 件：同版 38 件、异版 6 件、本地有仓无 15 件（含锁文件）、仓有候选外 0 件。

## 待推件清单（主席裁定后一包推，共 20 件含本清单）
| 类 | repo路径 | bytes | sha256（本地） |
|---|---|---:|---|
| 新件 | `skill-brain/wiki/bundle-sync-manifest.json` | 8110 | `e07a4d6b2b59275cff4bf04110da8ecf99a09e147229129495d7b8fe26713b0b` |
| 异版更新 | `skill-brain/wiki/catalog-15skills.jsonl` | 7722 | `9c6f8066a2fbd611d9af4c4f1158efc26cc653080495819c3b28aedddf9d1493` |
| 新件 | `skill-brain/wiki/cmd329-merge-construction-20261225.md` | 727 | `daaf29a9dcd20082010c30b3a378b58f41096dd764bbfd171f2d7911fb1e15ec` |
| 异版更新 | `skill-brain/wiki/hot.md` | 2999 | `360159c4e4e788802a28b20fbddd9b342553a48827184cd83a5aa60b748a3d81` |
| 异版更新 | `skill-brain/wiki/index.md` | 758 | `5f759e7295c34a55d8bf8c9ac4bbcf332da8e257d9b0b1e94fda3653af829c8f` |
| 异版更新 | `skill-brain/wiki/log.jsonl` | 11983 | `89a832113ca7d2606dd08430eef610475d3a5971ba5ef2afa02b7721ba0accb8` |
| 新件 | `skill-brain/wiki/scripts/hot_auto.py` | 6160 | `87fe8ab1cc35cbff595bc984516b8f01de36edf0eccc6b1cc39acf0df1db0dd1` |
| 异版更新 | `skill-brain/wiki/scripts/progress_sync.py` | 11099 | `babb2bac80f9d98923f73475f0880ee381d81d4a3fce8560c01878a132ded8f0` |
| 新件 | `skill-brain/wiki/scripts/sync_verify.py` | 5522 | `ea3cb44e3a63e711bcd13473f70c4ea418e0b2901b87ae6d4fcc3ea76da78799` |
| 新件 | `skill-brain/wiki/skill-apply-verify-20261225.md` | 7251 | `dadfc010e71b627b4aa874520545100b4908c8b0e5a44de7f078dbd668dd4a43` |
| 新件 | `skill-brain/wiki/skill-catalog-apply-20261225.md` | 3971 | `e6d20b1c445bb4c0cf4aa5c683b669b1ba613456f72828dd2b889a9867a0f8d6` |
| 新件 | `skill-brain/wiki/skill-entry-verify-20261225.md` | 3278 | `2018f3ee86ffbdf89a5a43ac62106bd2fd41e3cefbf135cd98c49c434c463f92` |
| 新件 | `skill-brain/wiki/skill-hotauto-20261225.md` | 2452 | `9b1cc12fff9aaa8abbee519e711ea33e74f94b2f1e6fcdcb9dff41e75b8b0c88` |
| 新件 | `skill-brain/wiki/skill-hotindex-20261225.md` | 2902 | `afb516dda0eed02dc62b3e376c9692b37af17df7fe5ea3e65ae8a1431a264f0f` |
| 新件 | `skill-brain/wiki/skill-loghot-apply-20261225.md` | 3388 | `bd51772644dc74ca4b176ebcfa9bf900dd1aa932b97285b2e7884a5f7b5f7383` |
| 新件 | `skill-brain/wiki/skill-search-apply-20261225.md` | 5457 | `5606ac3dbdc26d021a7765c2b93e19cdf5f7cbd34f44b3b004bb55343e1f22a9` |
| 新件 | `skill-brain/wiki/skill-sync-report-20261225.md` | 2414 | `72569aaf31fba32975aa226509ecb73a63ebb03f0c95b43fb25486cb186e410d` |
| 新件 | `skill-brain/wiki/skill-trigger-fill-20261225.md` | 4259 | `c504aac8ee208fdb9ef7f0fe9257c5a0e4ea5d695194abc1bab3a20215c37895` |
| 新件 | `skill-brain/wiki/skill-weave-verify-20261225.md` | 1727 | `aac393338a1bb3c7f2de0d00ac73361aa320511d3b269e0102179aa2dc18c77f` |
| 新件 | `skill-brain/wiki/skill-bundle-checklist-20261225.md` | 本件（bytes/sha见交付回执，推前以实物为准） | — |

待推合计（不含本清单）：19 件、92179B（新件14+异版更新5）。

## 异版逐件判定（防降级覆盖）
- `bundle.json`：本地5667B **旧于**仓内7190B（合并推仓版），**不推、不覆盖**，推后以仓版为准回同步本地。
- `catalog-15skills.jsonl` 5942→7722B、`hot.md` 2752→2999B、`index.md` 209→758B、`log.jsonl` 8396→11983B、`scripts/progress_sync.py` 10937→11099B：本地为应用后新版，列入待推更新。
- `bundle-sync-manifest.json`（8110B）为旧35件集清单，**推前须按新候选集重生成**再入包，否则对方sync_verify对账必不符——此为一包推前置动作，不可原样推。

## 主席裁定（一包推）
1. 待推19件+本清单合并**一包推**（一施工一卡），不逐件推、不推未验收包：chair页/commander镜像/merged副本/simplemem试点（盲测未过）/锁文件一律不入包。
2. 推前三步：重拉origin/main head复核差集未变→重生成bundle-sync-manifest→log.jsonl哈希链verify chain_ok。
3. 推后回读：逐件bytes+sha256对版（sync_verify verify exit0）才报团队可拉同版；指挥官席拉取对账不一致不装。未回读前不称同版闭环。
4. `bundle.json`仓版回同步本地，消除本地旧版差。

## 诚实标注
对账完成≠已推仓≠团队同版≠指挥官验收；真数未翻，不自销账、不碰D1，待主席裁定后一包推。
