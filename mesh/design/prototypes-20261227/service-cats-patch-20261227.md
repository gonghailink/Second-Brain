# 客服类目补丁（2026-12-27 S3）

代码 `liudi-service-cats-patch-s3-1227`。判定：本地判定脚本+补丁副本建成并亲跑自测 **16/16**——骨架 10 类目/7 硬门与本体 5 话题缺口逐件对版；**未改仓内本体、未部署、未开通、未收费 sellable=0、price=null、purchasable=false**，不自销账，待指挥官裁类目口径+验收。

- begin ack 2026-12-27 08:09:50、taken 08:09:51 北京时间，真延迟 23.18 秒，latency_unknown=false，开工行 08:09:52。
- 仓头亲核：sb434 本地 HEAD=`9cee180b`（与派单仓头一致）；fetch 后 origin/main 已进到 `601efd0a`（CMD435，施工中到达，本单未合并未代办，交主席取信）。

## 定版口径（James 2026-12-14，不自裁）
客服只分诊、不终裁钱与处罚；钱/退款/处罚/承诺/隐私/凭证/法律 7 硬门只出草稿升级（钱/退款→james_money_gate，处罚/承诺→commander_review，隐私/法律→legal_gate，凭证→security_gate 且永不索要凭证值）；模型只出草稿，不碰钱、不写会员状态、不对外承诺；开关默认关 fail-closed，未知类目拒不猜类。

## 缺口清单（脚本亲跑对版）
本体 `src/lib/membership-customer-service-face-core.ts` 4,682B sha256 `23a567b1…dba2`：5 话题（account/refund/appeal/data/other 行14–18），`needs_human_review` 只标 refund/appeal；`entitlement.js:62` `ai_customer_service` advanced/minTier=medium/draft。

| 骨架类目 | 硬门 | 本体话题 | 状态 |
|---|---|---|---|
| usage 使用方法 | — | 无 | gap_no_topic |
| bug 故障报告 | — | 无 | gap_no_topic |
| account 账号问题 | — | account | ok_routed |
| money 钱/收费 | ✓ | 无（落 other 不标复核） | **gap_no_topic_hard_gate_unreviewed** |
| refund 退款 | ✓ | refund 标复核 | ok_hard_gate_reviewed |
| punishment 处罚/申诉 | ✓ | appeal 标复核 | ok_hard_gate_reviewed |
| commitment 对外承诺 | ✓ | 无 | **gap_no_topic_hard_gate_unreviewed** |
| privacy 个人数据/隐私 | ✓ | 无 | **gap_no_topic_hard_gate_unreviewed** |
| credential 凭证/安全 | ✓ | 无 | **gap_no_topic_hard_gate_unreviewed** |
| legal 法律 | ✓ | 无 | **gap_no_topic_hard_gate_unreviewed** |

反向缺口：本体 `data`（数据作品）/`other`（其它问题）骨架无对应类目。汇总：5 硬门无独立话题且不标人工复核、2 非硬门无话题、2 硬门已对版、1 路由对版。

## 实物
- 判定脚本 `wiki/scripts/service_cats_patch.py` 7,698B sha256 `11fbdd41…8981`：复用骨架 `customer_service.py` 类目表（不另抄防漂移），`judge()` 分诊判定+补丁话题面，`gap_report()` 缺口对版，`make_patch_copy()` 生成补丁副本；py_compile 过、`--selftest` exit 0 **16/16**（10类目7硬门/默认关拒/7硬门不终裁/四升级去向/凭证不索要值/未知拒/本体5话题仅2标复核/缺口5+2/反向data+other/补丁10话题7标复核/price·purchasable·sellable 不动/本体未改）。
- 补丁副本 `wiki/service-cats-patch-work/membership-customer-service-face-core.ts` 5,047B sha256 `4ffffd74…638`：仅话题表 5→10（行14–18 换行14–23），7 硬门 `needs_human_review=true`，其余逻辑/`price: null`/`purchasable: false` 原样，diff 亲核只有话题表一处。

## 裁定点（指挥官落字后唯一操作人应用）
1. 类目口径裁 10 类目（本补丁）还是裁本体 5 话题改骨架——裁 5 则本补丁作废。
2. 裁 10 时 `appeal`→`punishment` 改名、`data`/`other` 删除：存量工单话题 appeal/data/other 在 `planCustomerServiceFace` 会被 `topic in TOPIC` 过滤，须定迁移/别名口径再应用。
3. 应用时同步仓内测试 `test/unit/membership-customer-service-face.test.ts` + 驾驶舱客服面（现未建）+ 升级队列，单提交+回读，不捆绑销账。

旁证 triad all PASS，REFERENCE 24,699B 子弹头 grep 1、行126（08:00 窗主席重落版，09:00 窗再核）。

## 记账
开关账开工 08:09:52 + 交付行（hot_auto 双 expect）两行；不自销账，待指挥官验收。

## 边界
只做本地判定脚本+补丁副本，未改仓内本体、未接总线、未部署、未开通客服、未收费、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。
