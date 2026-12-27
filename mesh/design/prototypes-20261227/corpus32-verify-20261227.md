# 语料32核验（2026-12-27）

判定：过。语料32篇 manifest 哈希全核对版，可供异席新封判分；语义真数未翻（仍 23/32 不过 0.80），sellable=0。

## 实数亲核
- 语料位置：`mesh/design/semantic-corpus32-20261227/`，推仓提交 `8f0cd5cf`。
- manifest.json：7,777B，sha256 `0632b3e29581d7a7aca6b23a7acfe3980f9d11b1bd50707cc6d66996db3b882f`，与 LIUDI215 登记哈希一致。
- manifest 登记：files=32，total_bytes=176,683，entries=32。
- 逐篇重算：32/32 字节+sha256 全对版，bad=0；实际总字节 176,683 与登记一致。
- 盘上文件 32 个，extra=0，missing=0，无多无少。
- 原 corpus29 子集：29/29 哈希与旧 manifest 相同，未被改动。
- 新增三篇源文件回读对版：
  - `30-WORK-CHECKLIST.md` 4,154B sha256 `a5cfae78…add3f3`，与技能仓 WORK-CHECKLIST 原件一致。
  - `31-blueprint-rulings-full.md` 28,843B sha256 `ceae519b…a189`，与图纸原件一致。
  - `32-gw-ops.md` 10,452B sha256 `41bbcdc1…cdff`，与 gw-ops 原件一致。

## 缺口/谁动
- 核验只证语料对版，不证语义过线；异席新封 ≥30 题判分仍待指挥官/异席一件，分母冻结、阈值 0.80、六弟不自判。
- embedding 仍 DEGRADED，本地分不冒充生产语义。

边界：只读核验+落件，未改语料、未读封存答案、未调参、未部署、未收费、未推仓发信、未碰 D1/凭证、未删件。不自销账，待主席验收整批推仓。
