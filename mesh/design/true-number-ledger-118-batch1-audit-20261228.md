# 真数账 0/118 逐格核 · 第一批（2026-12-28 晚，S6，只读）

> 口径：不翻数、不垫数。逐格给当前值/证据/翻动条件/谁动；无证据标待补。
> 基线：主仓 origin/main `7b710f18`（ls-remote 回读同号，2026-12-28 21:52 CST 前后）。

## 先行发现：118 格清单正本未见（具名待补）

- 「真数 0/118」在仓内只有提及、无逐格清单：`mesh/design/blueprint-rulings-full-20261227.md:146` 一行（真数0/118未翻，sellable=0、charging=false、delivered=0、chainClosed=0）；WORK-CHECKLIST 检查点行同口径复述；储备队列只登记「逐格核第一批」任务行。
- 118 的分母构成（哪 118 格）无正本可查，记忆检索亦无清单。**判定：待补**——请指挥官给出 118 格清单正本（或裁定以本批具名格为种子重建清单），在此之前任何「已核 X/118」都是垫数，本件不报。
- 本批 = 现行口径中已具名的真数格 12 格逐格核；其余未具名格全部待补，不冒充已核。

## 第一批 12 格逐格核

| # | 格 | 当前值 | 证据（origin/main 7b710f18） | 翻动条件 | 谁动 | 判定 |
|---|---|---|---|---|---|---|
| 1 | sellable | 0 | `src/lib/member-catalog-price-config-core.ts` 类型钉死 `sellable: 0`，默认值同；目录价 $0/$15/$35/$70 只配置/展示 | 掌舵人开收费裁定 + 三锁推进 | 掌舵人 | 未翻·属实 |
| 2 | charging | false | `src/lib/member-pay-wire-core.ts` `CHARGING_HARD_GATE` 冻结（charging=false/sellable=0/price=null/purchasable=false），config 设 true 具名拒 `charging_hard_closed`；今晚 616c458da 落仓、测试 8/8 | 改代码 + 掌舵人首收裁定 | 掌舵人 | 未翻·属实 |
| 3 | price | null | 目录价正本类型 `price: null` 钉死；改价路径 `repriceCatalog` 无法翻闸（S3 9ed475afb，测试 3/3） | 同 sellable | 掌舵人 | 未翻·属实 |
| 4 | purchasable | false | 目录价正本类型 `purchasable: false`；仓内多核同钉 | 同 sellable | 掌舵人 | 未翻·属实 |
| 5 | supply_ready | false | `mesh/design/data-source-acceptance-checklist-20261228.md` 等设计面具名未就绪；生产部署读回未做 | 数据源生产部署 + 读回 + 指挥官验收 | 指挥官验收/六弟读回 | 未翻·待补生产读回 |
| 6 | 三锁（19 类） | 0/19 | 19 类售卖单位定版、分类 213→0、桥 200/214；三锁齐 0 类、未点火未首抓 | 逐类三源锁齐 + 首抓放行 | 指挥官/掌舵人首抓 | 未翻·属实 |
| 7 | delivered（意义引擎门） | 0 | blueprint-rulings:146 同行口径；三能力九门 0/9（S1 今晚核，preflight_ready=false） | 九门过 + trial + 接入 | 指挥官改判 run_trial | 未翻·属实 |
| 8 | chainClosed | 0 | 同上；gw 真送达读回证据未见 | 真链闭环入仓 + gw 读回 + 验收 | 指挥官 | 未翻·待补读回 |
| 9 | 备份四证 | 口径争议（0/4 vs 证据 cert1/cert4 就绪） | 今晚只读审计：33 包最新 2026-12-28、历史缺日 4 天不可补、cert2 网盘滞后 6 天、cert3 解密验 0/33 | 指挥官对齐口径 + cert2/cert3 掌舵人放行 | 指挥官/掌舵人 | 待补·不报翻动 |
| 10 | 书办未补 | 268 | S1 今晚第一批闭合核在制（5c17a91d 已落仓待验收） | 逐批闭合 + 验收 | 六弟施工/指挥官验收 | 未翻·在制 |
| 11 | embedding | DEGRADED | 2026-12-20 起降级，掌舵人令等恢复、不用 CF、不换临时模型；语义 blind32 23/32=0.7188<0.80 | 恢复 + 异席新封 ≥26/32 | 等恢复/指挥官点名评席 | 未翻·属实 |
| 12 | 生产 bundle（gw） | 停 2026-12-27 bd6775d7 | 本地 mesh-v1 已积 208 件未部署（S2 今晚清单）；CLI 无票 401 生产实测成立 | 指挥官裁唯一操作人 + 部署 + 回读 | 指挥官 | 未翻·待裁 |

## 结论（八维三行）

- 过：12 格当前值均有仓内/实测证据，未翻属实，无一格被垫数报翻。
- 不过：118 分母清单正本缺失，逐格核无法对全账负责——这是真数账本身的漏洞。
- 待补：指挥官给 118 格清单正本或裁定重建口径；cert1/cert4 口径对齐；supply/chainClosed 生产读回。下一批待清单到后按格续核。

sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118 全部不变。本件待主席验收，不自销账。
