# Skill 落地备战包（batch597/skill-land-prep）

判定**备战过 / 落地待 19:46 同判**，测试 **8/8 过**（本席实跑），凭证扫描 0。
未覆盖现行 Skill/work-mode，未发信，未写脑。

## 缺口（本线起因，一手核）
- 7+1 路 batch383 齐全：全文稿+双 patch+落地脚本+脑四篇替换段。
- 6+1 路 batch390 只有要点 delta，**无全文稿/patch/脚本**——19:46 若定版 6+1，
  当轮还要现改稿，判定后落地必拖。本包补齐，判定当轮一条命令落地。
- 附带发现 batch383 两处漂移（回 7+1 路落地前须修，见 landing-checklist 路 B）：
  work-mode 稿参数表旧数（1S+3M+1L/热5+冷5/哨 5 分钟）与 Skill 稿打架；
  脑稿 work-mode 字节 24458B ≠ 实物 24649B。本包 6+1 稿已修参数表并单测守。

## 实物
- `build_6plus1.py` 12,121B：由 batch383 7+1 稿按 batch390 delta 确定性生成 6+1 三稿，
  源串缺失即漂移闸中止，操作性 7 参数残留即中止（历史判定叙述保留 8→7→6 出处）。
- `SKILL-6plus1.proposed.md` 16,840B/109 行 sha256 `c19e03e4…`：S1–S6、1S+3M+2L、
  热6冷5、满6件、<6 补足 6、判定实录段（含 181 vs 247、永不退 5）、额度口径承 17:42。
- `work-mode-6plus1.proposed.md` 24,881B/238 行 sha256 `074053c1…`：参数表已修
  （配比/储备/哨节律与 Skill 稿对平），§9 定版实录。
- `brain-four-6plus1-replacement.md` 3,267B sha256 `0a317cc8…`：四篇统一替换段，
  Skill 哈希落地后填，embedding 恢复后亲写。
- `SKILL-6plus1.patch` 13,533B / `work-mode-6plus1.patch` 11,557B：对现行文件 diff，
  单测实证 patch 后与提案稿逐字节相等。
- `apply-6plus1-after-verdict.sh` 2,389B：默认 dry-run；`--verdict-6plus1` 才写；
  **哈希闸**（现行须 =f5984147/9005bce3 否则中止防漂移覆盖）+ **占位闸**
  （〈19:46同判实数〉未填拒绝落地）+ 自动快照 + 写后回读。batch383 脚本无此二闸。
- `landing-checklist.md` 3,020B：双路落地序（定版 6+1 本包 / 回 7+1 先修漂移）、
  私仓同步、六弟三数对版、哨阈值、脑四篇、回滚、销账五件标准。
- `test_land_prep.py` 4,009B，8/8：现行未动、6 参数在场、7 参数零残留、参数表已修、
  patch 逐字节、dry-run 不改文件、占位拒绝、占位在场。

## 现行实数（一手回读）
Skill 14,698B/107 行 sha256 `f5984147…2bbb`；batch68 work-mode 23,090B
sha256 `9005bce3…a154c`。判定前两处不动。

## 待补
19:46 同判实数填占位（判定当轮）、落地+私仓+六弟对版+哨阈值、脑四篇待 embedding、
证据增量入仓（下增量带本包 README）。本线已空，可立刻补位。
