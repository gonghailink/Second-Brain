# S3 贾维斯蓝图真活核查 · 2026-12-27

- code: `liudi-jarvis-blueprint-s3-1227`（S3，不自销账，待主席/指挥官验收）
- 开关账：begin ack 2026-12-27 12:45:14、taken 12:45:15、开工行 12:45:16 北京时间，延迟 17.94 秒，latency_unknown=false
- 口径：不搞演示版，只核图纸最新版 jarvis27 快照；本地核查，未部署、未改本体、未推仓、未发信
- 图纸正本：`mesh/design/blueprint-rulings-full-20261227.md` 28,843B sha256 `ceae519b…a189`；`mesh/design/hot-sense-cockpit-group-DESIGN.md` 6,772B
- 被核实物：`mesh/design/cockpit-jarvis-latest-20261227/`（8 件，仓头核查时 `cf6df64c`）

## 判定

**jarvis27 对图纸主项对版、亲跑过；但有 4 处缺口未闭合，未部署、真数未翻。**
`python3 verify.py` 亲跑 exit 0：test 93/93 全 PASS，verify 5/5 verdict=过，deployed=False、charged=False、sellable=0。

## 对版实数（亲跑/亲数，非转述）

| 项 | 实数 |
|---|---|
| test_cockpit | 93/93 PASS（centre_brain/no_decorative_rings/stars_knowledge/brain_spin/two_groups_panel/internal_two_groups/group_rules/seven_langs/membership_same_origin/charging_off/addr_not_shown/weather_honest/group_announce_logic/group_decision_logic 等） |
| index.html | 15,795B sha256 `d8507a8c…baefb`，id 113 个、唯一 113、重复 0，section 15、script 1 |
| app.js | 80,568B sha256 `0b22d5c3…408c1`，1,025 行 |
| 中心大脑旋转 | brainSpin 出现 15 处，`rotate(360deg)` 1 处，brain_spin PASS |
| 会员地址零外露 | 域名串 `333200` 出现 0，same-origin 3 处，exposedUrls=[]，checkout 0 |
| 矩阵社交灰锁 | reserved 14 处，matrixSocial enabled=false/locked=true/visible=true/dailyReminder=true |
| 两群分开 | office 48 处，postGroupAnnouncement/recordGroupDecision 各 2 处，公告/决策逻辑 PASS |
| BYO-Key 一口 | byo 24 处，byo_key_ui/byo_key_user_layer PASS，文案明标只存用户层不进总线 |
| 演示版混入 | demo 0、演示 0（app.js+index.html） |
| 真数 | REPORT 明标会员 0/15、军师 0/31、语义 0/68、备份 0/4 = 0/118，未翻 |

## 缺口（未闭合，明标）

1. **evidence.json 对不上实物**：5 件中 3 件对版（index.html/verify.py/REPORT.md 字节+sha 全对），2 件不对——app.js  claimed 80,576B 实际 80,568B（差 -8）、test_cockpit.py claimed 32,457B 实际 32,449B（差 -8），sha 均不对。仓史 `e52bd25d jarvis27 fix app.js`、`5fb1b365 jarvis27 fix test_cockpit.py` 在 evidence 生成之后改过两件，evidence 未重生成。验收前须重算 evidence 再对版，不得按旧 evidence 销账。
2. **价格写死**：app.js:8 `TIERS=[free:0, entry:15, medium:35, advanced:70]` 硬编码，违「价格/数值不写死、会员系统灵活配置」；目录价应由会员系统配置下发，驾驶舱只读。当前 charging=off、sellable=0，未收费，但入本体前必须改配置读。
3. **旋转定版未入图纸正本**：掌舵人口头定版「中心大脑是旋转的」已在代码实现（brainSpin），但 blueprint-rulings 与 hot-sense 设计稿、BLUEPRINT-POINTER 中 grep「旋转/brainSpin」均为 0——图纸缺行，醒来照图纸核会漏。须回填图纸一行+保留 brain_spin 断言。
4. **截图与天气占位**：screenshot.png 101,004B 时间早于 app.js/test 两次 fix，不能证明当前 jarvis27 面貌，验收截图须重拍；天气 `--°` 占位 3 处（weather_honest PASS 为诚实占位），真天气未接，顶边「时间天气」只对一半。

## 边界

- 本地快照未入驾驶舱本体（public/index.html 142,367B 未动）、未部署、charged=False、sellable=0、真数 0/118 未翻。
- 总线撤退仍 local_ready_production_not_cut，生产切换归掌舵人，本核查不冒充已撤退/已上线。
- 下一件建议（主席派）：重生成 evidence 对版 → TIERS 改配置读 → 图纸回填旋转行 → 重拍截图，四件齐再呈验收。
