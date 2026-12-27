# 翻译网关样机（S2 · liudi-translate-proto-s2-1227）

判定：本地样机建成并亲跑自测 9/9 过；未接总线、未部署、未收费 sellable=0、charging=false，不自销账待指挥官验收。

## 接单
- `dispatch_wire begin` ack 2026-12-27 08:20:57、taken 08:20:58 北京时间，真延迟 29.46 秒，latency_unknown=false，开工行 08:20:59。
- 仓头亲核：sb434 fetch 后 HEAD=origin/main=`2c9ddede`（LIUDI079），与派单仓头一致。

## 实物
- `wiki/scripts/translate_proto.mjs` 5,272B，sha256 `0f5a3f59…d41`。
- 登记表 14 语：实测 7（en/zh/es/de/fr/ja/ko）+ pending 7（it/pt/nl/sv/pl/ru/ar）；`coverage()` 明标 `fullCoverage=false`，未测不冒充全覆盖。
- 原词译词并行：`expandQuery` 原词 kind=original 权重 1 置首，实测语译词并行扩展；pending/未登记语译词不扩展、列入 pending 清单不垫数；空查询拒。
- 原文证据带语言标签：`tagEvidence` 缺 text/lang 拒，证据保留原文+lang+source+url+langStatus（measured/pending/unregistered）。
- 权重按语言人数配置：人数对数带，floor/cap/ref 全走 cfg 可调不写死；登记表人数为示意占位、非定版真数，人数源与校准待指挥官定版（承 translation-weight 核）。
- 合并去重：url+text 去重、无标签命中剔除、原词组恒权重 1 不降权。

## 亲跑
- `node --check wiki/scripts/translate_proto.mjs` 过；`node wiki/scripts/translate_proto.mjs --selftest` exit 0：`selftest ok pass=9 fail=0 registered=14 measured=7 pending=7 fullCoverage=false sellable=0`。
- 旁证 triad all PASS；REFERENCE 24,699B 子弹头 grep 1（canonical 已推 f542821，09:00 整点镜像验根治）。

## 边界
只做本地纯逻辑样机，未接总线/检索面、未部署、未上线、未收费、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0，embedding 仍 DEGRADED。下一步：指挥官定人数源/权重校准过门线、pending 七语逐语实测后才升级 measured。
