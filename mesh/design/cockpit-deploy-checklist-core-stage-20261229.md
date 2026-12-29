# S1 驾驶舱部署清单机器判定核 stage 2026-12-29

判定：待补——清单缺口已补成纯核+测试亲跑 9/9，本地准备明标；未推仓、未部署、未自销账，facade_ready=false 不翻，真数格未翻。硬闸不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118。

## 亲读与缺口
- 现有清单 `cockpit-deploy-readback-checklist-20261228.md` 4,815B `20014d18` 只有散文，无机器判定核，填单对错靠人眼；grep 仓内无同名核。
- 四处陈旧/缺口具名：①截图仍写「各一拍」共 2 张，与现行六图矩阵（1440×900×4+390×844×2）分叉；②五中心埋藏宿主形态①/②+远端宿主快照未入清单（host 埋 panel 静默假可见已另线抓实）；③三份 i18n.js stage 分叉（i18n12/langbtn/auth-brand）须合并超集、勿整件覆盖，清单未具名；④19 类卡接线与天气诚实空未入生产回读矩阵。

## 施工（stage 两件同批推、勿单推测试，推前远端重对齐）
- `push-stage-s1-cockpit-deploy-checklist/src/lib/cockpit-deploy-checklist-core.ts` 14,216B `a708fabe`：纯核零 IO。判定面：前置（指挥官已推回读、冻结头 hex、文件清单、预期外删除=0、全量测试全绿+runner、批准卡≤1 且已合并、绑定核查、回滚 bundle、模型空表诚实、旧 claude 键 0、真 Key 未测）；部署记录（操作人恰 commander、实际时刻落 12:00–20:00 CST 按时刻算不认自报、bundle/modified/commit 与冻结头对版、绑定全保留、整件覆盖=false、i18n 合并超集=true、五中心宿主形态 form1/form2 已裁+宿主快照）；回读矩阵恰 10 面（基础/五中心/语言/双协议/两群/两群@/**会员开关/门面缺口/19 类卡/天气诚实空**）逐面 passed+证据+部署后时刻+异席 checker（≠操作人、≠测试 runner，席名归一防别名）；截图恰 6 张 id 互异、部署后拍、commit 对冻结头；硬闸回显逐字 sellable=0/charging=false/price=null/purchasable=false/facade_ready=false。
- 硬化：未知/声称字段整拒（塞 accepted/facade_ready 照拦）、只读自有数据属性 getter 不触发、继承字段不计数、占位证据变体与控制/双向字符拒、证据指针跨节复用具名、未来时刻/部署前回读与截图具名、安全整数、深嵌套上限 fail-closed。全齐只到 `ready_to_present_acceptance`，`deployedByCore/accepted/facadeReady` 恒 false、sellable 恒 0，合成全齐不冒充真部署/真回读/真截图。
- 测试 `cockpit-deploy-checklist-core.test.ts` 7,521B `264539b0` 9 例：全齐只呈验收/空单具名/旧 2 图+宿主未裁+i18n 未合并/窗外实际时刻+非指挥官操作/commit 漂移+整件覆盖+绑定丢失/部署前回读+失败面+checker 别名/声称字段+占位+指针复用/getter 不触发+继承不计数/前置五 breach。

## 验证亲跑
临时落 sb434 vitest **9/9 绿**，临时副本已删、该路径 git status 干净；未跑全量 tsc 不冒充全绿。批次清单 grep 同名重复入批 0。开关账 slot=S1 start/delivered 已记。

## 卡点
指挥官推 stage 两件（远端重对齐）→ 部署前置逐项供给喂核 → 白天 12:00–20:00 指挥官唯一操作部署 → 生产回读 10 面+六图实拍喂核 blockers 清零 → 呈主席验收才销账。模型清单定版、真 Key 实测（凭证保留域）、军师/掌舵人 mentionable、五中心宿主形态裁定仍归指挥官/掌舵人，清单核不代裁。
