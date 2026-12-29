# 备份四证判定核硬化 stage（2026-12-29 S5真活）

判定：待补——四证核缺口补齐亲测 9/9，四证仍未裁未翻、未解密、未同步网盘、未改 runner。承 s3 四证核（8,991B）+ cert1/4 裁定包 + cert2/3 放行准备核 + 供给描述符核，本件只硬化判定核本身，不冒充任一证翻格。

## 亲读查出的真缺口（s3 核）

- 嵌套对象（ruling/cert2/cert3/pack）未知字段静默吞：`cert2.key` 之类密钥字段可混入不具名，违「密钥永不入参」面；嵌套 getter 会被属性访问触发；顶层非枚举键绕过 `Object.keys` 检查。
- 重复同日包灌水：dates 集合去重算覆盖，但 cert1 口径 B 用 `packs.length` 对分母，同日复制包可凑够 `expectedPacks` 假翻。
- 0 字节包算覆盖：bytes 只验 ≥0，空包照样让 staleDays=0、missing 为空。
- 裁定信号空白/占位（`" "`/`tbd`/`pending`）算已裁，cert1/4 可凭占位信号翻。
- cert3 `verifiedPass=1.5` 非整数照过；包日期跨度无护栏，远古日期使 missing 枚举爆量。

## stage 两件（`push-stage-s5-backup-cert/src/lib/`，目标主仓 `src/lib/`，同批推勿单推测试，**硬化超集取代 s3 同名核只推本版勿双推**，推前远端重对齐）

- 核 11,282B `254890bd…`：嵌套四面未知/accessor 字段整拒（getter 不触发、含 packs 元素与非枚举顶层键）、重复同日 `pack_duplicate_date` 拒、bytes 须正整数、信号 trim 后非空且非占位集、verifiedPass 须正整数、跨度 >3,662 天整单拒不截断（枚举护栏非口径）。原口径全未动：cert1 A 按日/B 按包数须分母、cert4 A 基线豁免/B 弱口径、cert2/3 掌舵人放行三同真、未裁 `proposed_not_ruled`、sourceVerified=false 全不翻、硬闸回显。
- 测试 6,367B `075985c4…`：原 6 例 + 硬化 3 例（嵌套密钥字段/getter 不触发、重复灌水/0 字节、占位信号/非整数 verifiedPass）。

## 验证亲跑

临时落 sb434 vitest **9/9 绿**，临时副本已删、git status 该路径干净；未跑全量 tsc 不冒充全绿。合成证据不冒充真裁定/真放行/真解密。

## 卡点

指挥官裁 cert1 A/B + cert4 A/B（裁后 runner 改调本核或同口径加基线，二选一不双真相）；cert2 网盘同步哈希回读、cert3 真解密复验均等掌舵人放行（保留域），本件未解密未同步；供给描述符核钉 s3 核字节/md5，硬化后须随裁定重钉才可喂供给。推仓归指挥官，CF 白天 12:00–20:00。

硬闸不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118、facade_ready=false。历史缺日不补造；密钥不进聊天/文件/日志/入参。
