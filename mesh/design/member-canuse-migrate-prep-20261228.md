# 会员 can_use 判定迁会员仓准备表（2026-12-28 S2夜线）

判定：待补——判定逻辑全在主仓，会员仓零 can_use；迁移未施工，本表只备料不冒充已迁。

## 现状实数（只读亲核）
- 会员仓 `nexus-membership`：grep can_use/canUse 命中 **0**；仓面 template.ts/stripeflare.ts/panel/test，判定器官不在此仓。
- 主仓判定件：`membership-tier-switch-core.ts` 14,628B（can_use×3）、`data-chain-core.ts` 7,884B（can_use×12）、`membership-data-pack-grant-core.ts` 10,107B；另 panel-ticket/feature-registry/cockpit-auth 等引用面多件。
- 图纸口径（membership-blueprint-20261227.md 3,077B）：开关判定在会员、总线只验 can_use；售卖单位19类、三锁0/19、sellable=0/charging=false/price=null/purchasable=false。
- 总线验票面已落 gw `membership-ticket-verify.ts`（无票401/can_use=false 403具名/sellable回显0），生产接线欠部署批次。

## 迁移准备表
| 步 | 做什么 | 唯一操作人候选 | 验证数 |
|---|---|---|---|
| 1 | 判定核抽纯函数包（tier-switch+data-chain判定段），输入档位/开关/类型，输出 can_use+具名拒因 | 六弟施工席 | 抽包前后同输入同输出对照表 |
| 2 | 会员仓落判定器官+测试（19类×四档矩阵） | 六弟施工席 | 会员仓测试绿、矩阵格数回读 |
| 3 | 主仓改调会员结论、删本地判定双份（防分叉） | 六弟施工席 | grep 本地判定逻辑0残留 |
| 4 | 总线验票接会员结论真票回读401/403/200 | 指挥官裁部署后 | 生产回读三码具名 |
| 5 | 影子对账一轮（新旧判定同输入比对） | 异席复核 | 差异0或具名 |

## 卡点具名
- 会员仓器官落位/命名待指挥官定版；生产切换保留域，sellable/首收归掌舵人。
- 真票签发未到（CLI真票缺三件同卡），步4等票。
- 迁移不翻真数：sellable=0、三锁0/19、真数0/118 不变。

开关账 slot=S2，不自销账，待主席验收。
