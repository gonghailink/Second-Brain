# 驾驶舱面板互斥补强 S1真活 2026-12-29

判定：待补——本地施工+亲测已实，未推仓未部署，攒批交指挥官。待主席验收，不自销账。

## 亲读现有 stage
- `cockpit-panel-mutex-fix-20261229.md`（1,636B）+ `push-stage-s2-panel-mutex/public/js/cockpit-control-room-layout.js`（原 7,954B）：wirePanelsFromDom 不依赖配置 fetch、六面板默认全关、开一关余、再点收起、dataset.panelWired 防双接线，已实。

## 本轮补缺口（同 stage 文件，7,954→8,917B，md5 93aad1fa）
1. Esc 关闭全部面板（aria-expanded 同步 false）。
2. 外点关闭：点击面板/按钮之外关闭全部；点面板内不关。
3. 文档级监听只装一次（__panelMutexDocWired），重接线不叠加。
4. 晚加载缺口：脚本在 DOMContentLoaded 后加载时原永不接线；现 readyState 非 loading 直接 boot。

## 验证亲跑
- node --check 绿；DOM stub 9/9：接线6/默认全关/开一关余/切换互斥/再点全关/Esc关/外点关/内点不关/重接线不双触发。
- 首跑重接线断言 8/9：重接线强制全关后点击为单次开（非双触发），订正断言口径后 9/9，具名不藏。

## 卡点
指挥官推前远端正本重对齐（stage 基线本地 sb434，勿整件覆盖）；部署+截图回读白天 12:00–20:00 指挥官操作；facade_ready 仍 false。

硬闸不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118、facade_ready=false。
