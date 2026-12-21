# S5 备份包目录清点台真功能证据（2026-12-22，待指挥官验收，不自销账）
- 核心 backup-catalog-inventory-desk-core.mjs 3,690B sha256 c51b1c28
- CLI backup-catalog-inventory-desk.mjs 682B sha256 aa47b527（无参出台账；--import 清单；--compare 期望清单 实际清单，JSON/CSV 混搭可）
- 台账 backup-catalog-inventory-desk-2026-12-22.json 830B sha256 e3815490 + MD 同名，CLI 实跑生成
- 验证 verify-backup-catalog-inventory-desk.mjs 3,735B sha256 bdb83d14：实跑两遍 24 pass / 0 fail
- 功能：清单导入（JSON/CSV）、逐条校验（穿越/绝对路径/坏哈希/负字节/凭证与内容字段整条拒、重复路径标记）、六类比对（matched/hashMismatch/bytesMismatch/missing/extra/missingHash）、不一致或缺失 halted 停闸
- 现状真数：已知2包（526,741B / 518,508B）指纹未登记 missingHash=2，catalogComplete=false
- 边界：不碰真包、不碰凭证、未部署；recoverableProven=false（目录齐≠可恢复）、四证0/4、productionReady=false、ruling=null
- 待指挥官裁：A/B持包席点名实测后导入真实清单比对；介质三决策归James
