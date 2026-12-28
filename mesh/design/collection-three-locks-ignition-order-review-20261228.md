# 采集三锁点火顺序复核（S3夜线补位，2026-12-28）

判定：**待补——今晚不点火**。三锁仍 **0/19**（official / cross / real-fetch 各 0/19，承点火预检与 23:00 检查点）；今晚进展只清了点火前置的几块地基（许可 A7 证据落卡、duplicate49 清单闭合、field_conflicts 施工、official13 裁定准备），没有一类三锁齐。顺序复核结论：**许可闸 → official 锁 → cross 锁 → real-fetch 锁 → 供给/售卖翻动另闸**，real-fetch 必须最后，且首抓属保留域。

## 今晚变化对顺序的影响（亲核今晚交付件）

1. **许可面先行已部分落地**：A7（census/geonames/ror/sec-edgar/usgs/wikidata/worldbank）签批+12 项证据落卡+异席抽验 2/2 过，读卡器 fail-open 漏洞已修（远端头 de0465f1）。但 openalex 三证据 0/3 hold、B2 条件闸未落、C2 share-alike 不签 hold、D1 逐数据集未验、SIPRI license_blocked、UNICEF 6/6 带 NC 内部 only（教育深看走世行 CC BY 4.0 + UIS 直采 CC BY-SA 4.0）。→ 许可不是整面清零，是逐源清；点火只能逐类/逐源走，不能整批开。
2. **official 面卡在裁定+活证**：duplicate49 逐源清单闭合（214 卡/127 源/49 多卡/87 额外卡），field_conflicts 已施工（name 29、official 13、api 0），official13 分 A7/B4/C1/D1 备裁；TN/ET 四路探活 0/4 取得 HTTP 状态，GM 实质冲突维持 null hold。→ official 锁推进顺序应为：指挥官批量裁 A/B/C+GM hold → 归一施工（冲突 13→1）→ 逐源活证（换出口/时段复探）→ 才谈 official 锁翻动。归一≠锁过。
3. **定时面未证**：aladdin-collect state=active、cron `13 * * * *`，运行 total=0，17:13–22:13 CST 六 tick 全缺席，全仓 schedule 集体缺席，数据湖停摆约 8.4 小时。23:13 tick 观察点已到，须以运行记录为准（本件不预断结果）。→ real-fetch 锁依赖的自动触发未证，手动 dispatch 不计自动证据；再缺累计 8 请指挥官裁查设置页或提前 CF 主触发（一主一备一哨）。
4. **供给面未接**：can_use 判定仍在主仓未迁会员仓，验票纯函数生产无路由接线，gw 已部署 208 件、CLI 真票双验过但 sellable 硬 0。→ 三锁齐也不自动翻 supply_ready/sellable，翻动另闸另裁。

## 点火顺序（复核后钉死，逐类走，不整批）

| 步 | 闸 | 过闸证据 | 谁动 | 不过处置 |
|---|---|---|---|---|
| 0 | 分母冻结 | 19 类清单+214/127/49 账面对版，field_conflicts 在位 | 六弟（已备） | 分母漂移停，先对账 |
| 1 | 许可闸 | 逐源 licence_evidence 落卡+读卡器判定 signed，署名/停门注齐 | 指挥官签批，六弟落卡 | hold 具名，不进下一步；NC/share-alike/逐数据集未清源排除 |
| 2 | official 锁 | official_gate 归一+官方门面活证（HTTP 状态+响应对版） | 指挥官裁门面，六弟探活施工 | null fail-closed，GM 类 hold；无活证不翻锁 |
| 3 | cross 锁 | 独立第二源交叉对版（非同源镜像），分歧具名 | 六弟核，异席抽验 | 分歧未裁不进 fetch |
| 4 | real-fetch 锁 | 自动 tick 真运行记录+首抓回读（条数/哈希/出处全记录） | 首抓保留域等掌舵人/指挥官放行；定时 CF 主触发待裁 | 手动 dispatch 不计；无 tick 记录不称自动 |
| 5 | 供给/售卖翻动 | can_use 迁会员仓+验票路由接线+真票 401/403/200+三表出处全记录 | 指挥官验收，收费/首收掌舵人 | sellable=0、charging=false、price=null、purchasable=false 不动 |

## 首批候选判据（不点名冒充，待指挥官定首类）

- 许可已 signed 的 A7 源所属类优先；含 SIPRI/UNICEF NC/openalex/B2/C2/D1 未清源的类不入首批。
- official 门面无冲突或 A 类注记差可批量归一的源优先；TN/ET/GM 类无活证源不入首批。
- cross 已有准备（承预检 9/19，逐类清单正本待对平后点名）且分歧可裁的类优先。
- 一类三锁齐先行试点，异席验收后再扩类；不 19 类同开。

## 卡点具名（谁动一下）

1. 指挥官：official13 批量裁（A/B/C+GM hold）、去重三选项裁、首试点类点名、aladdin tick 再缺时裁 CF 主触发。
2. 掌舵人：首抓/注册/付费源放行（保留域），未放行不抓数据本体。
3. 六弟：裁后归一施工、逐源活证复探、cross 逐类清单对平、tick 运行记录观察落字。

硬闸不变：sellable=0、charging=false、price=null、purchasable=false、supply_ready=false、三锁 0/19、商用双过 0。未首抓、未注册、未外联、未部署。待主席验收，不自销账。
