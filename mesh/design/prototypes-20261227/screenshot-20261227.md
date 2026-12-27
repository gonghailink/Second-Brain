# 贾维斯截图验收准备 2026-12-27

判定：新截图已实拍，旧图不能证现貌；现貌有面板重叠偏差，截图验收不过·待修。未部署、真数未翻，sellable=0、charging=false。

## 开关账
- begin ack 2026-12-27 13:43:53 北京时间，taken 13:43:54，延迟 22.44 秒，latency_unknown=false，开工行 13:43:57 落账两行齐；交付行未投不冒充，不自销账。

## 旧图亲核
- `mesh/design/cockpit-jarvis-latest-20261227/screenshot.png` 101,004B，1440x900，sha256 `1b6deab1…22b5`，evidence.json 登记对版。
- 旧图时刻 2:12 AM，早于 app.js 价格配置改动（13:18 北京时间），不能证现貌。
- verify.py 亲跑 exit 0：93/93、5/5 verdict=过，deployed=False charged=False。

## 新图实拍
- 本地 Chromium headless 1440x900 实拍当前 index.html：`jarvis-screenshot-new-20261227.png` 323,399B，sha256 `7054d534…e922`。
- 中心大脑、星点连线、输入框、两群面板、图表面板都在面。
- 偏差：左侧多面板同时打开互相重叠遮挡文字；顶部按钮两行拥挤；天气仍 `--°` 占位；左下 ERP/矩阵文字被面板压住。旧图默认干净面与现貌不一致。

## 缺口谁动
- 唯一操作人修默认面板互斥/收起与顶部按钮收纳后重拍，evidence.json 随新图重生对版，主席验收才销账。
- 掌舵人不用动手。

边界：只实拍新图+落件，未改本体，未部署收费，未推仓发信，未碰生产/D1/凭证，未删件。
