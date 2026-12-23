# batch548 注册表 83 源回归修

判定：**过**。承 batch539 who-hidr 入册（82→83 源、25→26 边、炼金 7 不变），
修全部写死 82/25 的消费者与历史快照测试，正本未改。

正本：`batch485/registry-v5-switch/source-registry-v5.json` 284,565B
sha256 `6e08d12f…a5776`，counts 83/26/7，who-hidr 许可 CC BY-NC-SA
paid_api_eligible=false，付费合格仍 25。

## 修法两类
1. 消费者读正本现值：batch485/467/474/477 计数断言 82/25→83/26；
   batch506 83 源、eligible 25、no 25→26；batch534 形态目录重生成
   catalog.json（registry_sources 83、free_funnel 83、合格 25）；
   batch546 定价包快照 82→83 重生成；467/474/477/546/534 代码注释与
   474 错误文案同步 83。
2. 历史快照件不改史、断言被取代关系：batch488 pre/merged 仍 82，
   正本超集差仅 who-hidr、who-gho children、license_gate；
   batch497 候选 82 历史件，patch before/base 被 529/539 取代，
   共有源除 ecb/license_gate/children 外未动；batch529 备份 82，
   正本 83，差集 who-hidr + who-gho children。

## 回归实跑（本席，16 件全绿）
485 OK / 488 6/6 / 492 OK / 497 OK / 505 OK / 506 6/6 / 529 9/9 /
534 12 OK / 539 8 OK / 478 6/6 / 483 OK / 467 10 OK / 474 9 OK /
477 10 OK / 481 OK / 464 OK；另 546 8/8。本件 test 6/6。

残留 82 字样均为历史 prep 件自身候选/排期文件（464/478/481/483 等），
对自身快照断言，非正本口径，不改史。

待补：目录卡入台账 5356d4c6（脑嵌入阻断）、HIDR P2 落架后登记行数。
未部署未接生产总线。
