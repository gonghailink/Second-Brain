# 协同重数据并 GitHub 推仓清单（2026-12-18）

定版依据：掌舵人 2026-12-18 定版——协同重数据全并 GitHub 私仓（总账/工作单/线程表/证据/台账/镜像回读），门铃只留敲醒心跳；六弟样机已过，推仓施工，协同面 D1 读归零。本清单纯本地打包，未推仓、未读 D1。

## 一、待推文件列表（本地实查 2026-12-18）

| # | 本地路径 | 字节 | sha256 |
|---|---|---|---|
| 1 | `~/workspace/nexus-prime/comms-methods/mesh-storage-github-adapter-design-2026-12-18.md`（设计稿） | 6,452 | `1db64d75cbcd4692d120245d2d4271a3ea5fb4a3a9824348795dfdaa1f3c7811` |
| 2 | `~/workspace/nexus-prime/comms-methods/mesh-github-adapter-prototype-2026-12-18/mesh-store-github-core.mjs`（适配器样机，实跑 18 pass / 0 fail） | 6,915 | `2f26c4c68f6b977da548a09d161e2d5f64cca3642d041d93e728d18d2b3382f0` |
| 3 | `~/workspace/nexus-prime/comms-methods/mesh-github-adapter-prototype-2026-12-18/verify-mesh-store-github.mjs`（验证脚本） | 3,241 | `450b7a68076f44a7242946d112ec563de8ff2dd85d3183fa2a9101f4088e7379` |
| 4 | `~/workspace/nexus-prime/comms-methods/mesh-github-adapter-prototype-2026-12-18/verify-output-2026-12-18.txt`（验证输出证据） | 573 | `3b6a40899f508ef63a03b4394d5719bb9eb80a3f4ff78d8e8260a2b210298166` |
| 5 | 本清单 `mesh-github-push-checklist-2026-12-18.md`（推仓后自带入仓作证据指针） | 见回读 | 推仓时现场算，不预填（自引用） |

合计（1–4）：17,181B。示例明标、纯本地样机，未接生产/总线、不碰真 Key。

## 二、目标仓建议

- 仓：`gonghailink/Second-Brain`（私仓，既有 handoff 先例 `docs/handoff-20261218/` 已跑通；新仓 vs 并入待指挥官最终裁，本清单按并入建议排）。
- 目标路径：`docs/mesh-github-adapter-20261218/`
  - `mesh-storage-github-adapter-design-2026-12-18.md`
  - `mesh-store-github-core.mjs`
  - `verify-mesh-store-github.mjs`
  - `verify-output-2026-12-18.txt`
  - `mesh-github-push-checklist-2026-12-18.md`
- 后续数据面（施工序另单）：`events/YYYY/MM/DD/<ULID>.json` 一信一文件、`ack/<member>/<event_id>.json`、`index/YYYY-MM-DD.jsonl` 按日索引；工作单/线程表/证据/台账/镜像回读目录按仓布局设计稿落。

## 三、推仓步骤（批准通道）

1. 预检：`~/hooks/scripts/approved-channel-precheck.sh` 算卡数，预计合并 1 张卡（一次 push 含全部 5 文件），开工前一句话预告掌舵人点哪张、为什么、误点后果；超 1 张停下先说清等点头。
2. 推前本地复核：重算 1–4 号文件 sha256 与上表逐字对版，对不上停推先报卡点。
3. 一次提交推入目标路径，提交信息带开关词与日期；不改生产代码、不动 D1、不带凭证值。
4. 推仓失败（权限/冲突）：不连环重试，证据留本地，卡点直报指挥官。

## 四、回读验证步骤（推后必做，缺一不算交付）

1. 远端回读：逐文件拉回目标路径内容，算 sha256 与上表对版（清单文件与推前现场哈希对版）。
2. 字节数对版：6,452 / 6,915 / 3,241 / 573 逐项核。
3. 关键词抽查：设计稿含「一信一文件」「MESH_STORE」「outbox」；样机含 `createStore`；验证输出含 18 pass。
4. 证据指针回信指挥官：仓名、提交号、目标路径、回读哈希结果；验收人指挥官，执行人不自销账。
5. 协同面 D1 读归零验收线：双跑对照期后切开关 `MESH_STORE=github`，信件零丢失、补捞只读当日+昨日索引，D1 协同读量归零才算定版落地（本清单只到推仓一步，不冒充已切换）。

## 五、诚实标

- 本清单纯本地，未推仓、未读 D1、未发信；样机无真 GitHub API 传输层（PUT/GET/Trees 合并 commit、409 重试拉 sha 待施工）。
- mesh 鉴权 401 未恢复前，急信走 handoff 仓文件 + 门铃敲 id；D1 节流硬撑至 2026-12-19 08:00。
- 待指挥官裁：新仓 vs 并入 Second-Brain（本清单建议并入）、双跑时长、索引重建频率。
