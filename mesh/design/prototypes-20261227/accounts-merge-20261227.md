# 账号栏目与画布合并补丁副本（2026-12-27）

判定：账号栏目+可视化画布合并副本实测过；本体未改、真数未翻，sellable=0、charging=false。不自销账，待主席验收。

- 开关账 begin ack 2026-12-27 14:20:27、taken 14:20:28 北京时间，延迟 32.51 秒，latency_unknown=false，ledger_start 14:20:28 两行齐；交付行未投不冒充。
- 现状亲核仓头 `85af012e`：画布已入本体（`member-visual-canvas` grep 1，index 147,505B），账号栏目未入（`cockpit-membership-accounts` grep 0，core/js 两文件不存在）。
- 合并实测：以画布入体前 index（144,428B）为基线副本，先套 `visual_canvas.patch` 成功，再套 `member_accounts_body.patch` 时 index 段冲突（patch failed:401，原补丁 hunk 上下文套不上）；手工按原意合并（会员中心后加会员信息账号三行、member-center 脚本后加 membership-accounts.js），新文件 core 2,141B + js 1,933B 原样入副本。
- 合并副本 index 147,822B：canvas 1、accounts 3、accounts 脚本 1；id 684 唯一重复 0；`node --check` 过；`member_visual_code.py` 6/6、`member_accounts_code.py` 7/7。
- 合并补丁 `scripts/accounts_merge.patch` 9,710B sha256 `0295ff82…568a`：干净副本 git apply 后三文件逐字节 cmp 一致。注意基线是画布入体前，现本体已含画布，勿直接套合并补丁防重复。
- 现本体套用口径：`scripts/accounts_only_current.patch` 6,048B sha256 `aa632574…c92`，对现本体 `git apply --check` 过，套后即账号+画布合并态。
- 内部口径不变：内部总线直通看账号面与画布，外部只看自己，会员地址不暴露；matrix/call/军师 API 预留硬关。

缺口谁动：唯一操作人套 accounts_only_current 入本体→member_accounts 接会员唯一源真行+画布配置接目录唯一源→部署真名单/画布截图回读才销账；掌舵人不用动手。

边界：只合并副本实测+落件，未改本体，未部署收费推仓发信，未碰生产/D1/凭证，scratch 副本已清理。请主席整批推仓。
