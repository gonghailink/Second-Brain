# 注册表 v5 备稿（batch481/registry-v5-prep）

判定**备稿过 / 正本切换待指挥官裁**。承掌舵人 2026-12-20 18:15 令「采集方式和轮数和原因记录到采集源里面」+ 裁定信 CMD202612200065 + batch478 排期表。本件只备 patch 与候选册，不覆盖 v4 正本、不改消费者、未点火。

## 实物
- `source-registry-v5-candidate.json` 190,832B，sha256 `9e7f8bcf…fe7adb`：**82 源 / 25 边 / 炼金 7**，`registry2_audit.audit()` 实跑过；与 v4 同源同边同炼金（严格超集、无虚增）。
- `registry-v5-patch.json` 1,805B，sha256 `148af081…2538e6`。
- `test_registry_v5_prep.py` **6/6 过**（本席实跑）；凭证扫描 0 命中。

## 采集方式/轮数/原因逐源入册（82/82）
每源新增 `collection{method, lane, eligibility, rounds_per_day, round_times_cst, reason, budget, ignition_gate}`，顶层 `collection_policy` 带四轮表/预算/降轮/点火门/四轮原因。
- **4 轮/日 12 源**（快道已采可增量，SLA≤2 日）：北京时间 10:00/17:00/22:00/02:00 卡亚洲/欧洲/美东/美西官方早上，防 2 轮迟半天；方式=官方入口增量只抓变更、timeout 封顶、slim 逐件验。
- **快道待授权/首采 3 源**（eia/iaea-pris/wfp）：0 轮不冒充，授权或首采后转 4 轮。
- **慢道 67 源**（周/月/季/年/版本）：0 轮/日，按官方发布日历采；原因=进每轮只会空查烧采集档 600 标准等效分钟/月（单轮≤5 标准等效、slim≤15 实际分钟，80/90/95 降轮）。
- 点火门逐源写死：授权/三锁未过不首抓，本登记只定节奏不定放行。

## 状态修册 9（v4 后真交付）
ecb（MIR 9,280+BSI 贷款 8,132 行）、who-gho（城乡 27,410 行）、noaa-ibtracs（WP 入并集 7,882 风暴）、unesco-uis（SDG4 104,343+教师性别 103,258 行）、eia-steo（曼德油流）、sec-edgar（扩面 4,283 行）；ofac/un-sc-sanctions v4 误标「全新」修为已采（batch243 SDN 19,635 行/batch247 落架）；eu-sanctions 名单面本机与 Actions 双出口同墙未落架（batch417/468），下一合法门云端浏览器、EU Login 保留域。

## 缺口（不冒充）
batch455/458/470/475/479 无 README 交付证据不入册；地域逐源归轮 pending 六弟逐件验；slim 清单与降轮回执待补；目录卡入 5356d4c6 待 embedding；FFPI 入口未恢复；v5 切换（消费者改指 v5）待指挥官裁后另线执行。
