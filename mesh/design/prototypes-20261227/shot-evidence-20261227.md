# 截图证据 S3（2026-12-27）

判定：新图替换+evidence 重生副本实测过，默认面干净；本体未改、真数未翻，sellable=0、charging=false。

- 开关账 begin ack 2026-12-27 13:51:53、taken 13:51:55 北京时间，延迟 23.46 秒，ledger_start 13:51:57，两行齐；交付行未投不冒充。
- 本体旧图 screenshot.png 101,004B sha256 `1b6deab1…fc22b5`，evidence 记 app.js 80,905B/index.html 15,795B，实 81,717B/18,069B（顶部收纳后），对不上。
- 顶部收纳后 Chromium headless 1440x900 实拍新图 `jarvis-shot-evidence-20261227.png` 194,181B sha256 `04a6c601…fca62`，时刻 5:52 AM：顶栏一行（更多 More/Groups/Team/Settings/EN中文），CATEGORIES 标题不再被压，常驻面全收，中心大脑/左右栏/dock 在面无叠压；天气 `--°` 仍占位。
- 副本 `/tmp/shot-evidence`：新图替换 screenshot.png，evidence.json 重生 1,145B sha256 `bb550cfd…7d275`，含其余 7 件字节+sha256（自身除外）；副本 verify.py 93/93、5/5 verdict=过，deployed=False charged=False。
- 本体目录 git 干净未改，旧图/旧 evidence 哈希不变。

缺口谁动：唯一操作人把新图替换本体 screenshot.png + 重生 evidence.json 入本体→verify 回读→主席验收销账；天气真源另线；掌舵人不用动手。

边界：只实拍+副本重生+落件，未改本体，未部署收费，未推仓发信，未碰生产/D1/凭证，未删件。
