# S5 真功能交付证据：备份指纹登记台（2026-12-22，改向停预备循环）

待指挥官验收，不自销账。不碰真包、不碰凭证、不部署、不购介质。

## 做成什么（可用工具，不是方案稿）
- 核心 `backup-fingerprint-registry-desk-core.mjs` 4,990B sha256 `585a68b4`：`validateEntry` 校验一条录入（7 必填字段 sha256/secondSha256/measuredBytes/measurer/secondMeasurer/measuredAt/method；64 位小写 hex；实测人≠复核人；时间可解析且不超前；凭证/内容类字段整条拒收）；字段齐但字节与已知数不符或双人哈希不一致 → halted 停闸报指挥官，不登记为完整。`registerEntry` 登记闸：未知包拒、停闸拒、同哈希幂等、异哈希冲突拒。`deskReport` 台账：逐包缺字段清单。
- 命令行 `backup-fingerprint-registry-desk.mjs` 2,067B：无参读登记表出台账 JSON+MD；`--check entry.json` 只校验一条录入不写文件（实跑验证过）。
- 台账 `backup-fingerprint-registry-desk-2026-12-22.json` 1,259B / `.md` 609B（核心实跑生成、回读对版）。

## 现状真数（不垫绿）
完整 0/2 包，缺字段共 14 个（每包 7 个全缺）；GitHub 2026-12-19 包已知 526,741B、网盘 2026-12-17 包已知 518,508B，指纹仍未登记。`fingerprintComplete=false`、`recoverableProven=false`（登记齐也不等于可恢复，四证另验）、`productionReady=false`、`ruling=null`。

## 验证
`verify-backup-fingerprint-registry-desk.mjs` 3,743B：实跑两遍均 **30 pass / 0 fail**（现状 0/2 缺14、合成完整录入、7 字段逐个缺失、坏哈希/大写哈希、同人复核、字节不符停闸、双哈希不符停闸、停闸不登记、凭证/内容字段拒收、未知包、未来/坏时间、非整数节、幂等与冲突）。

## 下一步（真活入口）
持包席 A/B 实测后用 `--check` 校验录入，齐了登记进台账；对不上停报指挥官。A/B 点名与 T0 待指挥官裁；介质三决策归 James。
