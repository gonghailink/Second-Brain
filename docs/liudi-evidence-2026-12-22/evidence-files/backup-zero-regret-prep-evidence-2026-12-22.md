# 备份零后悔预备方案细化证据（2026-12-22，待指挥官验收，不自销账）

补的缺口：解锁集件零后悔预备 Z1-Z8 只列名未执行，每件干跑什么、注入点、验收闸、停报条件全靠自觉。本件逐件真建干跑纯函数，合成明标、零网络、不触真包、不外发、不购介质、不删文件、不部署；干跑绿只证格式/流程，不证四证。

## 八件干跑（合成样本实跑全绿）
- Z1 指纹空表：7 字段逐名校验、sha256 64 位全值、非合成条目恒拒、packId 重复拒。
- Z2 心跳假拍：3 假拍实算漏拍 1、maxGap 7200s，realBeats 恒 0、externalSent=false。
- Z3 解密沙箱：七步顺序写死、残留非零恒停、provesRealPack=false。
- Z4 演练八闸：D0-D7 空表、pass 1/8、canDrill 恒 false、中止权人缺失报错、不 provision。
- Z5 介质选项表：选项只列、amount 恒 null、填金额/购置放行恒拒，购置另行报 James。
- Z6 哈希全值预生成：前缀=全值前 8 位+字节对平才 upgradeReady，只读不改源。
- Z7 留存库存复算：E0-E3 分级计数、deletionCandidates 恒空、deletedCount=0。
- Z8 晨包新鲜度：组/件缺失逐名、provenCount=0、selfClosed=false。

## 实物（comms-methods/）
- 核心 backup-zero-regret-prep-core.mjs 13253B sha256 `42036774`：八件干跑纯函数+合成样本+提案校验器拒 17 类（自代裁/冒称已执行/冒称四证/购置/开账号/绑卡/金额垫数/编造天数/触真包/外发/删文件/冒称生产/自销账/缺件/护栏未写死/合成未明标/凭证字段）。
- 生成器 backup-zero-regret-prep-plan.mjs 2599B sha `07812a43`：实读解锁集方案件 Z1-Z8 逐件对版（标题/serves/护栏/实物指针/executed=false，错位报错）+对应实物存在/字节/哈希实查，只读源件。
- 方案件 backup-zero-regret-prep-plan-2026-12-22.json 5191B sha `17c8bd52`（generatedAt 随重跑变，哈希以当次为准）：八件 dryRunOk 全真、对应实物缺失 0。
- 验证 verify-backup-zero-regret-prep.mjs 5014B sha `86888c65`：实跑两遍 42 pass / 0 fail（含八件负例逐件拒、校验器 17 拒、方案件对版）；回归解锁集 verify 25/0 未破。

## 边界照实
ruling=null、executed=false、四证 0/4、recoverableProven=false、productionReady=false、amount=null、durationDays=null、realPackTouched=false、externalSent=false、deletedCount=0、selfClosed=false；不拉真包、不碰凭证、不购介质、不开账号不绑卡、不删文件、不部署。零后悔预备正式执行各自另行裁定，干跑不冒充已解锁。

待指挥官裁：零后悔预备开工确认与顺序（Z1-Z8 全开或分批）、干跑样本规模与复跑节奏、每件正式执行裁定信口径；Z5 介质购置归 James（钱只列不买）。
