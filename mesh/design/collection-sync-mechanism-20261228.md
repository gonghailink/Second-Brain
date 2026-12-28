# 同时采集的同步机制盘点（S5b，2026-12-28 11:32 北京时间开工）

James 2026-12-28 11:30–11:31：四系统信息集中融合，但忽略了数据源集中融合同时处理；先找到同时采集的同步。
本件只盘点实数与缺口，不点火、不首抓、不改调度、不自销账。sellable=0 不变。

## 一句话结论

**现在没有「多源同时采集的同步对齐层」。** 现役是三个 GitHub Actions 定时器各自串行逐源 curl 阿拉丁 `/ingest?source=X`，
源与源之间只有 sleep 3 秒，没有共同时间窗、没有批次键、没有跨源对齐点；幂等只在单源本地样机（哈希判重）与
GBA 防双点半闸（concurrency 只防并行）两处局部存在。同步机制要新建，挂总线器官，不另起系统。

## 现役调度实数（亲核仓内文件）

| 轮次 | 触发 | 北京时间 | 源数 | 方式 |
|---|---|---|---|---|
| aladdin-daily | cron `0 0,12 * * *` | 每日 08:00 / 20:00 两轮 | 23 源（fred sec cftc wb frx safe ndrc caam eastmoney tic gov_policy scfi coingecko fao stats rbi nbim eurostat pboc shfe lme mot_port caac ccma adsb） | 串行 for 循环逐源 curl `/ingest`，单源超时 150s，源间 sleep 3；push 心跳只跑 coingecko 单源快验 |
| aladdin-adsb | cron `13 * * * *` | 每小时 :13 | adsb 1 源 | 同上串行；样本按北京时间分日 |
| aladdin-weekly（GBA） | cron `17 0 * * 1` | 周一 08:17 | 5 腿 gba_sz_land/gba_gz_land/gba_sz_deal/gba_gz_deal/gba_bond | 串行逐腿，concurrency 组 aladdin-weekly-single-ignition、cancel-in-progress=false；job 超时 20 分钟 |
| brain-singularity | cron `30 20 * * *` | 每日 04:30 | 非采集（大脑侧） | — |

- 四轮方案（北京约 10:00/17:30/22:00/02:00 卡各洲官方早上发布后）**在册未定版**（wiki accept-bundle-20261227 第13项），现役仍 daily 两轮；切换须裁定版与防双点序。
- GitHub schedule 本仓实测严重延迟（2026-12-28 brain-singularity 约迟 3h40m、12-27 aladdin-daily 约迟 3h49m/5h41m）；GBA 首个 schedule 窗 2026-12-28 08:00 至 10:00 未跑，16:00 复查欠账。**靠 GitHub 整点档做「同时」不可靠**——这是同步机制必须自带时间窗容差的实证。
- gw 侧 cron-router（packages/proxy/src/runtime/cron-router.ts，365 行）是通用定时派发器（存量 job 行 → 到点 fetch 目标 URL、只看 status/ok），**没有采集专用派发、没有批次概念**；GBA 纪律明文 gw cron 不上线防双点（注释纪律，非硬闸）。

## 同步四要素现状

1. **时间窗：无。** 每源采集时刻 = 轮到它那一秒，23 源串行最长可拉开数十分钟（daily 注释自述 harvest window 约 70 分钟、曾因此 push race）。没有「本轮数据截至 T」的统一截面时刻，跨源拼同一件事时时间天然错位。
2. **批次键：无。** ingest 调用只有 `?source=X`，不带 round/batch id；事后无法回答「这批 23 源是不是同一轮、缺了哪源」。GBA 周键幂等补丁本地备好（gba-guard-patch-20261227，判定 7/7）但仓内本体未改、服务端 week 键去重未亲核——防双点只有半闸。
3. **幂等：局部有。** 本地样机 executor/aladdin/aladdin_collect.py（42 行）：目录卡驱动、湖分区 `lake/<源>/<切片>/<日期>/`、entries 哈希不变复跑 skip_idempotent、manifest sha256、独立读回 8/8（2026-12-25 evidence.md）。但这是单源本地湖，未送 gw/大脑；生产 ingest 端幂等未亲核。
4. **偏差清单：无自动面。** 失败只置 FAIL 旗、exit 非零；没有「本轮应到 23、实到 N、缺谁、迟多久」的偏差报告产出，验收靠人看日志。

## 目录卡入仓现状

- `executor/semantic/*catalogue-card.json` 共 **214 张**（亲核计数），与在册口径 214 卡/127 唯一源一致。
- 目录卡是「源的身份证」（官方门、许可、三源锁状态），不是数据本身；卡与采集轮次之间没有绑定——哪张卡在哪轮被采、采没采到，无账。
- 三源三角锁仍 0/17 类齐、sellable=0、未点火未首抓未注册（在册口径，本件未翻）。

## 缺口清单（同步机制要补的，按序）

1. **轮次定义**：定版轮次表（两轮维持还是四轮），每轮一个 round_id（如 `20261228T0800+08`），所有源同带 round_id 入 ingest——这是「同时」的锚。
2. **时间窗容差**：每轮声明数据截面时刻与容忍窗（GitHub 延迟实证 3–6 小时，窗必须按「官方发布时刻」而非触发时刻对齐）；迟到源标 late 不冒充同截面。
3. **批次账本**：round_id × source 应到/实到/行数/哈希/时刻一张表，偏差清单自动产出（缺源、迟到、行数异常），指挥官只验收偏差——对应 James 2026-12-25 数据源自动化设计律。
4. **幂等键上生产**：把本地样机的 entries 哈希判重 + GBA 周键推广为 ingest 端 `(round_id, source)` 唯一键，重复点火只 skip 不双写；concurrency 半闸升级为硬闸。
5. **单触发源硬闸**：GitHub schedule 与 gw cron 永不同时双触发，从注释纪律升级为配置互斥检查。
6. **融合对齐点**：同 round_id 的多源数据在总线器官内按实体/时间/地点对齐去重后，再分发大脑目录卡、军师、会员开关、驾驶舱——数据源集中融合的施工入口即此。

## 判定

同步机制现状：**不过·待补**——调度在跑（daily 两轮/adsb 每小时/GBA 周一），但「同时采集的同步」四要素（时间窗/批次键/生产幂等/偏差账）三缺一局部。下一步建议：先裁轮次表（两轮/四轮），再施工 round_id + 批次账本最小版；点火/首抓/付费源仍保留域，不在本件范围。
