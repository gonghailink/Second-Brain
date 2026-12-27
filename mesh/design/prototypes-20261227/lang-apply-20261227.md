# 语言补丁施工包 · S2（liudi-lang-apply-s2-1227，2026-12-27 北京时间）

图纸行：语言总设置唯一入口（CMD427）。判定：补丁施工包亲跑过，本体未改，待指挥官排格唯一操作人施工。不自销账。
接单：ack 10:54:33、taken 10:54:35 北京时间，真延迟 20.24 秒，开工行 10:54:36。仓头 a74c3550。

## 现状真数（亲核）
- 本体双入口仍在：public/index.html:1282 locale-toggle 12 按钮 + :1336 setting-ui-language 总设置下拉；grep locale-toggle 三文件各 1。
- 补丁 wiki/lang-entry-removal-20261227.patch 373,181B（i18n 单行 JSON 故大），改三文件：删第二入口、删 i18n 同步三行、收窄 cockpit-en-labels 选择器、删孤儿词条 36。

## 施工包亲跑
- scripts/lang_apply_check.py 干净副本 git apply --check+apply 成功，5/5：locale-toggle 0、data-locale-val 0、总设置入口恰1、下拉12、theme-toggle保留。exit 0。
- 既有实测：补丁后 vitest i18n 13/13，id 661 unique。

## 施工序
指挥官排格唯一操作人→单提交应用补丁→grep前后数→i18n测试→截图回读→整批推仓。回滚单提交 revert。服务端记忆另一偏差未闭。
边界：未改本体、未部署、sellable=0、charging=false。
