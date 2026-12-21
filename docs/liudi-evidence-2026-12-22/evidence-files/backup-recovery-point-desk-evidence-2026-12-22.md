# 备份恢复点台证据 2026-12-22（S5，待指挥官验收，不自销账）

## 真功能
- 恢复点登记：pointId/packId/类型(full/incremental/snapshot)/位置/ts/字节/sha256/创建人/复核人/指纹齐/目录齐/演练过/保留到期校验；同id同字段幂等、异字段冲突停闸；增量点须有更早全量点。
- 可用性推导不信自报：自报 usable/recoverableProven 整条拒；可用须指纹齐+64位sha256+复核人≠创建人+目录齐+演练过，缺哪项逐名列。
- 选点：目标时刻之前最新可用点+RPO缺口秒数；无可用点明说 found=false、rpoGapSec=null 并逐候选列缺口，不拿未验证点恢复。
- 保留到期标记；凭证/内容类字段整条拒。选点台只选点、永不恢复，不碰真包不碰凭证。

## 实物（comms-methods/）
- 核心 backup-recovery-point-desk-core.mjs 5,429B sha256 2f19e755
- CLI backup-recovery-point-desk.mjs 2,776B sha 8c6e0f1b（无参出台账；--check 只校验；--select 选点，均实跑过）
- 台账 backup-recovery-point-desk-2026-12-22.json 1,288B + .md 478B（CLI实跑生成回读对版；generatedAt随重跑变）
- 验证 verify-backup-recovery-point-desk.mjs 3,800B：实跑两遍均 29 pass / 0 fail（含拒自报可用/凭证/未来时间/坏sha/保留倒置、冲突停闸、增量无全量拒、选点/RPO/无可用逐名缺口、真台账回读）

## 现状真数
- 登记恢复点2：网盘2026-12-17包518,508B、GitHub2026-12-19包526,741B（ts为日期零点CST，时刻精度待指纹登记补）。
- 可用恢复点 0/2：两点各缺指纹齐/sha256/复核/目录齐/演练过五项；指纹登记缺14字段；RPO缺口 null 不垫数。
- 四证0/4，recoverableProven=false，productionReady=false，ruling=null，executed=false，未部署。

## 待裁
- 指挥官：可用五腿口径确认、A/B持包席点名补指纹/目录/演练后逐点转可用、保留期口径。
- James：介质三决策（钱只列不买）。
