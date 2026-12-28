# 数据源全链验收清单（2026-12-28，slot S5l）

口径：一处正本（本文件住仓库 `mesh/design/`），Wiki 同版摘要。验收只认能跑/回读/真数翻动，件数不进验收。`sellable=0`、`charging=false`、三锁 0/17 未翻，不冒充。

## 逐项对账（T1–T7 + D1/D2）

| 项 | 图纸行 | 实物 | 提交（origin/main 祖先回读） | 本轮复跑测试 | 判定 |
|---|---|---|---|---|---|
| D1 源账 | 源账 schema+214卡导入器，复算214/127、duplicate49具名 | `src/lib/data-source-ledger-core.ts` | `f832947be` ANCESTOR_OK | `data-source-ledger.test.ts` 4/4（真卡复算214卡→127源、duplicate49具名、零拒绝） | 过（本地核）；账落总线D1部署回读欠（D3起） |
| D2 判定器 | 四结论纯函数核，锁缺一格全关、sellable恒0 | `src/lib/data-source-fusion-verdict-core.ts` | `d8e217f33` ANCESTOR_OK | `data-source-fusion-verdict-core.test.ts` 6/6 | 过（本地核） |
| T1 类别注册表 | 17类户口单一真相，未知类fail-closed | `src/lib/data-category-registry-core.ts` | `27ddc96d1` ANCESTOR_OK（与T2同件） | `data-category-registry-core.test.ts` 3/3（与T2共用套件） | 过（本地核）；分类闭集指挥官落字欠 |
| T2 四档×类别矩阵 | 免费浅看/入门1类/中级单买/高级全类超集 | 同上矩阵核吃四档骨架 | `27ddc96d1` ANCESTOR_OK | 同上 3/3 | 过（本地核）；每类价格/首收归掌舵人 |
| T3 数据包类别维度 | grant/reclaim记category | `src/lib/membership-data-pack-grant-core.ts` 接类别维度 | `b8535f4c4` ANCESTOR_OK | `membership-data-pack-category.test.ts` 3/3 | 半过：grant已接（派生/显式/未知类与许可停具名拒）；reclaim核未见category维度，回收按类欠 |
| T4 三档/四档对齐 | data-source-tier三档与四档口径合一 | `src/lib/data-tier-alignment-core.ts` | `b0fa86a45` ANCESTOR_OK | `data-tier-alignment.test.ts` 3/3 | 过（本地核） |
| T5 开关吃判定器 | 开关开+未锁=不可供（承D5） | `src/lib/data-source-switch-verdict-core.ts` | `a4692cc4d` ANCESTOR_OK | `data-source-switch-verdict-core.test.ts` 5/5 | 过（本地核） |
| T6 驾驶舱按类渲染 | 锁/许可/档位同屏，截图验收 | `src/lib/cockpit-data-category-render-core.ts` | `7b875ad30` ANCESTOR_OK | `cockpit-data-category-render-core.test.ts` 3/3 | 半过：渲染核过；截图验收欠，生产部署回读欠 |
| T7 CLI data类别面 | organs含类别与档位、档位门一致 | `src/lib/cli-data-category-core.ts` | `66cf1c105` ANCESTOR_OK | `cli-data-category-core.test.ts` 3/3 | 半过：类别核过；whoami/organs生产回读欠（真会员票） |

附带同链：批次账 round_id 核 `6500a00e8` ANCESTOR_OK，`data-source-batch-ledger.test.ts` 6/6（应到/实到/缺谁/迟到/FAIL具名、幂等）；落D1/ingest带round_id生产接线欠。

## 本轮复跑证据

- 基线：origin/main worktree（HEAD `9429854aa` 时点），9个测试文件一并实跑：**9/9文件、36/36用例 pass**（vitest）。
- 9件提交逐件 `git merge-base --is-ancestor <commit> origin/main` 全 ANCESTOR_OK。
- 真数未翻：sellable=0、charging=false、三锁0/17、商业双过0；全类 supply_ready=false 如实阻断，无垫数。

## 未闭合清单（不冒充）

1. D3 总线 `/api/data/sources` 供数口：主仓 src 未见该路由，生产401/回读欠。
2. D4 阿拉丁派单读源账+回写新鲜度、D6 军师引用等级喂入、D7 驾驶舱改读源账（截图）、D8 CLI organs生产面：未施工/未回读。
3. T3 reclaim按类、T6截图、T7生产回读：见上表半过项。
4. 分类：213卡机器初分+低置信14/争议5复核已交，闭集指挥官落字→单提交写卡+适配器校验+复算（未分类213→0）欠；dedup口径（49重复source_id）待裁。
5. 定时：一主一备一哨未落地；三定时器合并等GBA 2026-12-28 16:00首轮复查后，取消旧定时器先报掌舵人确认；CF主闹钟落地前须验生产trigger/tick真跑。
6. 首抓放行、许可13签署、首收/价格：保留域，归掌舵人/指挥官。
