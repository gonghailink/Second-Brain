# 军师宝贝46复用四证真样本证据（2026-12-25）

- 生成 2026-12-25T12:46:24.423409+08:00，只本地未推仓未部署，主席亲推。
- 四证口径（2026-12-21定版）：调用路+契约+盲测+真调用回读，登记≠复用。
- 范围诚实：46件逐件清单正本不在本地可核实面（蓝图/脑内），本样本只跑10件本地有锚点器官；全球法律仓库本地无锚点如实NOT_PASS。不冒充46件全复用。
- 盲测路由封存 sha256 `568ebf4396dca173…`，命中 10/10（题面不含器官名，导航标签路由）。
- 四证全过 9/10；lights_lit=0、真数0/31、flips=false、price=null、sellable=0。

|ID|器官|调用路|契约|盲测|真调用回读|锚点sha|
|---|---|---|---|---|---|---|
|B01|判官个人层路由|过|过|过|过|`64944382d2c7`|
|B02|军师四层骨架研判|过|过|过|过|`af036a85f4e3`|
|B03|全语言翻译网关检索|过|过|过|过|`ee78a7e97412`|
|B04|倒排索引加速|过|过|过|过|`0abde5ca125a`|
|B05|跨源矛盾新鲜度仲裁|过|过|过|过|`5541d6bd829e`|
|B06|语义评分闸|过|过|过|过|`c148eee46b25`|
|B07|备份湖墓碑保留|过|过|过|过|`434fedfb7832`|
|B08|会员outbox死信重放|过|过|过|过|`fb41992880b1`|
|B09|全球法律仓库|NOT_PASS|NOT_PASS|过|NOT_PASS|`missing`|
|B10|阿拉丁真采集入湖|过|过|过|过|`40e0c4bf98b5`|

## 真调用输出尾（回读实证）
- B01 判官个人层路由：exit=0 `层：个人
调用引擎：判官 + 意义引擎（gw总线）
研判面：三观/性格、处境与选择、风险边界`
- B02 军师四层骨架研判：exit=0 `, 'engine': '八维', 'subject': 'sample', 'verdict': '过', 'color': 'green', 'signals': 1, 'red': 0, 'green': 1, 'stale': 0}`
- B03 全语言翻译网关检索：exit=0 `hits 4`
- B04 倒排索引加速：exit=0 `hrase2_78_faster True
all_338 True
speedup_gt_5x True
new_mean_lt_20ms True
boundaries_honest True
22/22 VERIFY ALL PASS`
- B05 跨源矛盾新鲜度仲裁：exit=0 `observations 86`
- B06 语义评分闸：exit=0 `各30题 True
均分重算对版 True
倒置纠正实质大于模板 True
模板判定不过 True
弱答案与堆词均不过 True
模板相似惩罚实证 True
旧闸倒置登记 True
诚实边界 True
8/8 VERIFY ALL PASS`
- B07 备份湖墓碑保留：exit=0 `edger_5_runs': True, 'replica_2_files_intact': True, 'tombstone_purged': True, 'retention_30': True}
VERIFY ALL PASS 5/5`
- B08 会员outbox死信重放：exit=0 `SS replayed_event_exactly_once
PASS unfixed_type_still_dead
PASS seq_continuous
PASS ack_seq_matches
VERIFY 7/7 ALL PASS`
- B09 全球法律仓库：exit=None ``
- B10 阿拉丁真采集入湖：exit=0 `ique": true,
  "all_mag_ge_4.5": true,
  "coords_present": true,
  "not_deployed_not_flipped": true
 }
}
VERIFY ALL PASS`

## 诚实边界
- 盲测是导航路由命中样本（标签词路由），不是首十真盲测答卷；首十真盲测仍欠账/待主席裁点灯口径。
- 真调用是本地器官真跑+输出回读，未经gw总线、未部署；gw供数真调用回读仍卡保留域（部署开闸）。
- 46件逐件四证未齐：本样本10件中全过者只算样本格证据，余36件+法律仓库待清单正本对版后逐件跑。
- 入仓建议 `executor/junshi/baobei46-fourproofs-sample/`。
