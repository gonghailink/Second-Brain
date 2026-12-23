# S5 备份异地心跳记录台真功能证据（2026-12-22，待指挥官验收，不自销账）
- 核心 backup-offsite-heartbeat-desk-core.mjs 5,234B sha256 10f0df31
- CLI backup-offsite-heartbeat-desk.mjs 2,305B sha256 36ea2871（无参读现行心跳状态+跳账出台账；--check 只校验不写，实跑过；--record 校验后追加跳账 jsonl）
- 台账 backup-offsite-heartbeat-desk-2026-12-22.json 1,450B sha256 de8b4061 + MD 748B sha256 c6a24681，CLI 实跑生成回读对版
- 验证 verify-backup-offsite-heartbeat-desk.mjs 3,942B sha256 6328fb41：实跑两遍 28 pass / 0 fail，记账后回读复跑见开关账
- 功能：心跳录入校验（未知包/未来时间/坏时间/缺观察人方法/exists非布尔/坏字节坏哈希/缺包带字节哈希/凭证与内容字段整条拒）、重复跳拒收、两腿分开判定（异地腿 vs 同CF故障域腿不互顶）、间隔报警（提案24h+宽限6h：ok/warn漏1/alarm漏2、包缺失与字节不符立即alarm停闸）、config可覆盖间隔口径
- 现状真数：总跳数0，指纹登记未齐缺14字段，两腿恒 blocked-step-zero-fingerprint-unregistered，录入只留痕不计有效跳；跳账文件未建（无假跳入账）
- 边界：不碰真包、不碰凭证、未部署；心跳只证存在与未变不证可恢复，recoverableProven=false、四证0/4、productionReady=false、ruling=null、executed=false
- 待指挥官裁：间隔/宽限/漏跳报警阈值定版、A/B持包席点名登记指纹后首跳时点与观察方法；介质三决策归James
