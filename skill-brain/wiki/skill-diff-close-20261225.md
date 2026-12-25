# Skill合版收尾差集复核（liudi-skill-diff-s2-1225，2026-12-25 19:42:48 CST）

James令先把Skill施工完、应用起来；指挥官主体已应用 verify 12/12。本件=合版收尾差集复核更新版：本地wiki vs repo `skill-brain/wiki` 待推件清单。**只复核不推仓、不自销账。**

## 对账口径与实数（实跑逐件bytes+sha256）
- 本地 wiki 全件：269 件、481684B（`~/workspace/custom-skills/obsidian-wiki-brain/wiki/`，快照时点 2026-12-25 19:42:48 CST，并行线仍在落件，推前须重跑）。
- repo `gonghailink/Second-Brain` `skill-brain/wiki/`：44 件、108289B，ref `origin/main`=`c0fba1d20f2954f133aca6cf5bf6ea8372bc0292`（本地已fetch引用，未在本件重拉远端，推前须重拉head复核）。
- 不同步本地件 197 件明标排除：chair主席页 122、锁文件 1、pycache 2、commander镜像 20、simplemem试点盲测未过 8、merged合并树副本 44。
- 同步候选集 72 件：同版 14 件、异版 30 件、本地有仓无（新件）28 件、仓有候选外 0 件。
- 待推合计：异版30+新件28=58 件 + 本报告1件 = 59 件一包（主席裁定后推）。
- 与19:39清单差：当时待推19件；此后应用/进化线新落 skill-* 报告、derived22 keywords/aliases 23页、concepts桥、catalog别名、manifest重编，差集扩到上数。`bundle.json` 本地已与仓版同版（7190B合并版回同步完成，防降级项消除）。

## 同版件（不推）
`README.md`、`bundle.json`、`cmd326-reconcile-search-20261225.md`、`cmd327-bcde-20261225.md`、`cmd328-a-merge-adjudication-20261225.md`、`comparisons/index.md`、`derived22/index.md`、`entities/index.md`、`manifest-merged.jsonl`、`manifest22.jsonl`、`merge-report-20261225.md`、`queries/index.md`、`scripts/merge_skill_brain.py`、`sources/index.md`

## 异版更新件（本地新版待推）
| repo路径 | 本地bytes | 本地sha256 | 仓bytes |
|---|---:|---|---:|
| `skill-brain/wiki/catalog-15skills.jsonl` | 9249 | `efc1ea116c3f390b630fcaecbf1889a5829f29355dae25525eb7a8c62e392a11` | 5942 |
| `skill-brain/wiki/concepts/index.md` | 2370 | `58ae278c46ac7919a13affc0cfc719033861245b27c13dd1e98bf18eae22b910` | 480 |
| `skill-brain/wiki/derived22/01a-触发-日常.md` | 720 | `c198c057a8d718113fe5c8a52e107216cf8900e413ca6e3d08afb037290982c5` | 579 |
| `skill-brain/wiki/derived22/01b-触发-专项.md` | 737 | `b0c819917180ae6315d260fb3732c53a280d0094546f775269272e9934082f04` | 583 |
| `skill-brain/wiki/derived22/02-方向.md` | 1043 | `5c9bb14e8286ef539e775edba5fef14146f5b2726cac4eccccdbf8b3c5013c27` | 967 |
| `skill-brain/wiki/derived22/03-推演.md` | 769 | `831394a9f0f213245d95872f4ba1c58c80760862149a7da8d0e39f3011b0343d` | 715 |
| `skill-brain/wiki/derived22/04a1a-效率-派单结构.md` | 1266 | `522fd1ee3e98d574a2f6bdac50877fea54c05523702650b1cfc9bf5ab5d606b5` | 1179 |
| `skill-brain/wiki/derived22/04a1b-效率-协同拼口.md` | 1210 | `225c98b8cbdf0555611f5b49ff7af045272f2f44f9244273fa7c37dcc7ee1a69` | 1123 |
| `skill-brain/wiki/derived22/04a2-效率-补位卡死判定.md` | 1322 | `6f167f5934a88e713dbb164729c9e15ddfa80c184311a601328d0fb68154c95f` | 1238 |
| `skill-brain/wiki/derived22/04b-效率-双账.md` | 1366 | `d9c35aa79dcd57ed2733a8c2b2fefb61c9f26e746745cfe30f0cc2ecaf9c996f` | 1234 |
| `skill-brain/wiki/derived22/04c1-效率-自己带队.md` | 1389 | `d3b9bd460355af32583c22ea52026379ee93749b46d2d11a1fe0b0f0cb23e40e` | 1260 |
| `skill-brain/wiki/derived22/04c2-效率-自施工监管.md` | 1344 | `21c9806cdb8218ef0b4488ce6cbae5945f1435cb1e880a96f897858b0b61ba6e` | 1251 |
| `skill-brain/wiki/derived22/05-监管.md` | 829 | `3e66260fa51394ca5f62285485d155b01b0668a8d3eaf0a1fe4d10da1eb0cdd6` | 773 |
| `skill-brain/wiki/derived22/06-团队讨论.md` | 966 | `d302d2077d86873de7a56f46c8ecb80d20f63b647b5e7bb5ec2fe6e02c815384` | 867 |
| `skill-brain/wiki/derived22/07-保留.md` | 1115 | `63eb87da73308d3dcc2a50a7ace273db8b587a365cc7c2cb66ef08e215dbfa6e` | 934 |
| `skill-brain/wiki/derived22/08-对齐.md` | 1165 | `defa77f02206090e5431551d0a21fd3e36db7c606174a2c2aaa0ccf0046fa372` | 1059 |
| `skill-brain/wiki/derived22/09-恢复.md` | 887 | `e4ed2806589add60c407a556f7a973dd46514df1db9aed432dc8d0770b22ceb0` | 822 |
| `skill-brain/wiki/derived22/10a-融合-设计文档.md` | 1137 | `d5a8be3b47901c2fbacec48445070b5b78d4907751b05b8fcdfebf998e4f3e9e` | 1009 |
| `skill-brain/wiki/derived22/10b-融合-营销增长.md` | 1052 | `8e8fa1aac83cb34ab1335858d77c1d847a0041fe793239e0ba71ae69d6bff9d2` | 993 |
| `skill-brain/wiki/derived22/10c-融合-文风简写.md` | 1121 | `8b1523faed0112aa95f575825df5f2197d7cd47c48c83d3cfed97b87ef6161fd` | 1047 |
| `skill-brain/wiki/derived22/10d-融合-开发研究.md` | 979 | `2dc7760aafd9c659fd34049203b17a1291088885efa3e59ac66da222bf5ebe82` | 908 |
| `skill-brain/wiki/derived22/10e-融合-外部技能元格.md` | 1247 | `59bcf3f4fef1a9864490117e2db62a490e5aa0988c2235e03349758c94939b52` | 1163 |
| `skill-brain/wiki/derived22/10f-融合-运维数据语义.md` | 1108 | `1beeebd4fb5bb408b8f72be040f6a64450605bd555830bd64571dfad48bb58fe` | 1023 |
| `skill-brain/wiki/derived22/10g-融合-视频提示词.md` | 1300 | `0962cc846b09f491e300b8d421a67aed13dd4d88714ee7c63956c3f552e3e362` | 1229 |
| `skill-brain/wiki/derived22/10h-融合-记忆编译.md` | 914 | `44d26b062814c2fbddb69afaf699302bb03e4437590b396a3b8f95387d246ae1` | 788 |
| `skill-brain/wiki/hot.md` | 2702 | `997c45e619ae29433d5378e18d42ac261deb557f7adc59d9908313a66d52f9cb` | 2752 |
| `skill-brain/wiki/index.md` | 758 | `5f759e7295c34a55d8bf8c9ac4bbcf332da8e257d9b0b1e94fda3653af829c8f` | 209 |
| `skill-brain/wiki/log.jsonl` | 19185 | `26c3cf9ed47603fa4cb1d4135671a0dc173162f43d71001820e20e12a582aff4` | 8396 |
| `skill-brain/wiki/manifest.jsonl` | 8261 | `6167129c95d5c35632baae5845bd12b4bc9629327f2d7bb020817c61016d67da` | 7785 |
| `skill-brain/wiki/scripts/progress_sync.py` | 11099 | `babb2bac80f9d98923f73475f0880ee381d81d4a3fce8560c01878a132ded8f0` | 10937 |

## 新件（本地有仓无待推）
| repo路径 | bytes | sha256 |
|---|---:|---|
| `skill-brain/wiki/bundle-sync-manifest.json` | 8110 | `e07a4d6b2b59275cff4bf04110da8ecf99a09e147229129495d7b8fe26713b0b` |
| `skill-brain/wiki/cmd329-merge-construction-20261225.md` | 727 | `daaf29a9dcd20082010c30b3a378b58f41096dd764bbfd171f2d7911fb1e15ec` |
| `skill-brain/wiki/derived/会员.md` | 2038 | `eecf54eac051b9284e2529256cc8e19b7ca2c6d97775d3c2acc5b4a0ee577f62` |
| `skill-brain/wiki/scripts/compile_preserve.py` | 4526 | `9c8afcf46caf2b743fabcf1cc290e9bab19faafa96e8c037bcdf554d0e2344a3` |
| `skill-brain/wiki/scripts/hot_auto.py` | 6160 | `87fe8ab1cc35cbff595bc984516b8f01de36edf0eccc6b1cc39acf0df1db0dd1` |
| `skill-brain/wiki/scripts/sync_verify.py` | 5522 | `ea3cb44e3a63e711bcd13473f70c4ea418e0b2901b87ae6d4fcc3ea76da78799` |
| `skill-brain/wiki/skill-alias-20261225.md` | 3564 | `8db1f5cf057bda53a2cfb013fd95efffd7dbc250faad4fdb3023442108282680` |
| `skill-brain/wiki/skill-apply-verify-20261225.md` | 7251 | `dadfc010e71b627b4aa874520545100b4908c8b0e5a44de7f078dbd668dd4a43` |
| `skill-brain/wiki/skill-bundle-checklist-20261225.md` | 5339 | `87837529e020187a518645fc64b8fd3f4319bf047579dc0e2f30e7e7e2db393f` |
| `skill-brain/wiki/skill-catalog-apply-20261225.md` | 3971 | `e6d20b1c445bb4c0cf4aa5c683b669b1ba613456f72828dd2b889a9867a0f8d6` |
| `skill-brain/wiki/skill-close-checklist-20261225.md` | 4108 | `8ffa0b570bf531ed319c966b57f37b3aae43dc1a15a0f68345d9da48eede2003` |
| `skill-brain/wiki/skill-compile-rule-20261225.md` | 3579 | `1ca43c3477630d36e3d5b89c43b61f1f8e1a225876de7774cf410b459e0b5599` |
| `skill-brain/wiki/skill-concepts-20261225.md` | 2129 | `bac5a6f2a8b0faaf5845d5278d71ad48ecb047d382b6e8588f491cb35b2e8ba6` |
| `skill-brain/wiki/skill-daily-trigger-20261225.md` | 6734 | `0e4b9fb16bc3a516c65dc2b394283e8d81cd1bd798496425d4e56dd537b898a3` |
| `skill-brain/wiki/skill-entry-verify-20261225.md` | 3278 | `2018f3ee86ffbdf89a5a43ac62106bd2fd41e3cefbf135cd98c49c434c463f92` |
| `skill-brain/wiki/skill-evolve-rules-20261225.md` | 6626 | `413a2412ca6f15bf6319e508f80f4206043d0df82c32e0dc44bdcd897f46411d` |
| `skill-brain/wiki/skill-hotauto-20261225.md` | 2452 | `9b1cc12fff9aaa8abbee519e711ea33e74f94b2f1e6fcdcb9dff41e75b8b0c88` |
| `skill-brain/wiki/skill-hotindex-20261225.md` | 2902 | `afb516dda0eed02dc62b3e376c9692b37af17df7fe5ea3e65ae8a1431a264f0f` |
| `skill-brain/wiki/skill-keywords-20261225.md` | 4787 | `551ceae930422fcd3d24f607752b5779daa94740b4cb5f83ba95defa76e6cb95` |
| `skill-brain/wiki/skill-loghot-apply-20261225.md` | 3388 | `bd51772644dc74ca4b176ebcfa9bf900dd1aa932b97285b2e7884a5f7b5f7383` |
| `skill-brain/wiki/skill-member-bridge-20261225.md` | 2965 | `343f0f1ba5d85a7de832557499285f6f53250a640c42c3b530eeab4f2236371b` |
| `skill-brain/wiki/skill-reference-manifest-20261225.md` | 2373 | `3ebb18c7c18b30636339d861eec3c52ab023919ead5dbcd32ea14d0c57364663` |
| `skill-brain/wiki/skill-search-apply-20261225.md` | 5457 | `5606ac3dbdc26d021a7765c2b93e19cdf5f7cbd34f44b3b004bb55343e1f22a9` |
| `skill-brain/wiki/skill-search-retest-20261225.md` | 5126 | `04967ffb113ea616fbc94c29a502f0180323d357adb2a322bf5ed8348fbe1b70` |
| `skill-brain/wiki/skill-sync-report-20261225.md` | 2414 | `72569aaf31fba32975aa226509ecb73a63ebb03f0c95b43fb25486cb186e410d` |
| `skill-brain/wiki/skill-trigger-fill-20261225.md` | 4259 | `c504aac8ee208fdb9ef7f0fe9257c5a0e4ea5d695194abc1bab3a20215c37895` |
| `skill-brain/wiki/skill-trigger-use-20261225.md` | 3038 | `99c50961d0dba74a8c31fac705234597efcc8c71274ec4d34b4fb985039df896` |
| `skill-brain/wiki/skill-weave-verify-20261225.md` | 1727 | `aac393338a1bb3c7f2de0d00ac73361aa320511d3b269e0102179aa2dc18c77f` |
| `skill-brain/wiki/skill-diff-close-20261225.md` | 本件（bytes/sha见交付回执） | — |

## 推前置动作（防对账不符）
1. 重拉 origin/main head 复核差集（并行线落件后重跑本复核，hot.md/log.jsonl 随 deliver 必变，以推时实物为准）。
2. `bundle-sync-manifest.json` 仍为旧35件集，推前按新候选集重生成再入包，否则对方 sync_verify 必不符。
3. log.jsonl 哈希链 verify chain_ok 后再推；推后逐件回读 bytes+sha256，sync_verify exit0 才报团队可拉同版，不一致不装。
4. `derived/会员.md` 为会员桥新件，是否入同步包待主席裁定（试点 derived 旧口径不同步，本件先列入新件明标）。

## 诚实标注
差集复核完成≠已推仓≠团队同版≠指挥官验收；指挥官主体 verify 12/12 为对方应用实数，本席未复验；SimpleMem盲测过门扩不在本件；真数未翻，不自销账、不碰D1，待主席裁定一包推。
