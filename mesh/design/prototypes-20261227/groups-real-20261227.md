# 两群真活核查（2026-12-27）

- 工单：`liudi-groups-real-s1-1227`，S1。begin ack/taken 2026-12-27 12:57:47 北京时间，延迟 17.12 秒，latency_unknown=false，开工行 12:57:48 落开关账（两行齐）。不自销账，待主席/指挥官验收。
- 判定：**Jarvis 两群本地对版能跑；驾驶舱本体两群未入；未部署，真数未翻。**

## 真数

- 本体 `sb434/public/index.html` 142,367B，sha256 `7a9b6ba3…63cfe`：日常群 0、开发群 0、office 0、成员 0、公告 0、决策 0、ERP 0、只看 0、主持 0；`group` 43、`群` 4（矩阵社交群聊/群数量面，非内部两群）。本体两群 = 0/2。
- Jarvis `index.html` 15,795B sha256 `d8507a8c…a68baefb` + `app.js` 80,568B sha256 `0b22d5c3…408c1`：开发群 index 4/app 5，office app 47，群 index 33/app 31，公告 2/2，决策 2/2，ERP 5/15，只看 2/1。日常群字面 0——日常面在 Jarvis 叫「内部办公群 Office（统一协同）」，与图纸正本口径一致（办公群+开发通讯群），非缺失，但与掌舵人「日常群主持看全局」叫法未对齐，入本体前须裁名。
- 两群结构（app.js v19）：office=内部办公群 unified-collaboration，dev=开发通讯群 development-comms，分开不混，internalOnly，publicVisible=false；成员两群同为 helmsman/deeprhys/liudi；掌舵人双群可见可发话，两兄弟同在两群。
- 群规：默认 watch-only 只看，有情况（P0/deviation）才报，@点名可回话，成员列表带在场灯；canSpeakInternal 闸：掌舵人恒可、被@可、主席分派可、情况报告可，日常闲聊拒。仲裁序 helmsman-mention > chair-dispatch > engine-self。
- 亲跑：Jarvis verify exit 0，test 93/93，verify 5/5 verdict=过，deployed=False、charged=False、sellable=0；其中 two_groups_panel/internal_two_groups/group_rules/group_announce/group_decision/mention_inbox/erp_internal 全 PASS。groups_code 自测 13/13 exit 0（两群分开/办公群掌舵人主持/开发用途/内部面/公开面零/只看/@回话/无@静默/非成员静默/有情况才报/ERP内部/成员列表）。

## 缺口谁动

1. 本体入群：public/index.html 两群 0/2，须唯一操作人照 Jarvis 最新版入本体（不搞演示版），入后回读两群计数翻动才算真数翻。
2. 命名裁定：日常群（掌舵人叫法）vs 内部办公群（图纸/Jarvis 叫法）二选一落字，改名须同步 index/app/test/图纸。
3. 引擎进群：军师 app 4 处、ERP 15 处在面；NVIDIA/英伟达字面 0，英伟达大模型备注用途禁区入群未见实物，待补登记。
4. 真消息面：Jarvis 两群 messages 初始空、本地预览，无总线真消息接入证据；接总线须会员开关+唯一操作人排格，不冒充已通。

边界：只读亲核+落件，未改本体/Jarvis/图纸，未部署，未收费，未推仓，未发信，未碰生产/D1/凭证，未删件；sellable=0，charging=false，true_number_flipped=false。
