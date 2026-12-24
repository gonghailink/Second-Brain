# 备份 version 证本地真跑证据（2026-12-25 04:16 CST）

真数仍 **0/4 不翻证**。只本地、不联网、不部署、不碰凭证。

## 做了什么
`version_true_run.py` 真扫 `repos/second-brain/backups/` 全部真包，
逐包实算密文字节+sha256，版本取单源 `src/env.ts` SB_VERSION，
生成恰 11 字段版本清单；从盘上独立读回清单、重扫真包逐项对账；
篡改负对照+幂等复跑。

## 实跑结果（exit=0，11 查全 true）
- 清单：`version-manifest-local/version-manifest.json`，sha256
  `65269f1466767fcd0bef06f27c88039159384860067d2d20ccc6d9adf86edc58`
  （脚本外 `sha256sum` 复核一致）
- brain_version=4.2.1（env.ts 单源实读，非写死）
- 真包 29 包（2026-11-22 → 2026-12-23），总密文 17,192,725B
- 最新包 brain-2026-12-23.json.gpg 528,796B sha256 `cddf3d11…66478`，
  与 sync 真跑冷存包逐字一致（脚本外复核）
- 对账全过：11 字段/包数/总字节/逐包字节+sha/无多无缺/日期有序/
  首末日期/版本对 env/冷存最新包一致
- 篡改负对照：改清单一包 sha → 对账检出（闸真在拦）
- 幂等复跑：同真包重生成逐字一致
- 回执：`version-true-run-receipt/version-true-run-20261225-041641.json`

## 诚实边界
跑通的是本地版本清单真生成+读回对账链。version 证翻证仍欠：
部署母体（保留域）→ 部署后 GET /export _meta 四字段回读与响应头
互证 → workflow 接线 → 连续 2 日 schedule 05:30 实跑回执。
`flips_version_proof=false`。部署后清单生成可直接复用本件，
source 换当日包+_meta 回读字段即可。
