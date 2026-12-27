# 语言第二入口撤除补丁 · S2（liudi-lang-entry-patch-s2-1227，2026-12-27 北京时间）

判定：补丁在本地副本上做成并实测过，未改仓内本体、未推仓、未部署；唯一操作人排格待指挥官，补丁供其验收施工。不自销账。只收尾、未弹新卡。
接单：ack/taken 2026-12-27 07:35:23 北京时间，真延迟 51.09 秒，latency_unknown=false，开工行 07:35:25。
仓头亲核：sb434 fetch 后 HEAD=origin/main=`0d530b94`、工作树脏 0（施工前后同，仓内本体未动）。
依据：`lang-fix-20261227.md` 七步 + CMD427「语言设置集成总设置里面」入口只有一个。

## 补丁实物
- `wiki/lang-entry-removal-20261227.patch` 373,181B，sha256 `ecab79a9…e04703e`。体积大因 i18n.js 十语词表为单行 JSON，删孤儿键整行进 diff；实际改动面三文件（见下）。
- 工作副本 `wiki/lang-patch-work/`：`orig/` 与 `patched/` 三文件对照 + 顶层 `index.html`（补丁后 140,663B）+ `verify.json` 真数。
- 三文件字节/sha（前→后）：`public/index.html` 142,367B `7a9b6ba3…963cfe` → 140,663B `2432021f…aed7c0`；`public/js/i18n.js` 321,935B `e811a57b…da3fe9` → 320,977B `d5cf5b5a…47c0b6`；`public/js/cockpit-en-labels.js` 6,710B `2edd6012…a2858` → 6,675B `3f48e140…ebb8f15`。

## 改了什么（照七步第 2/3 步 + 两处实测发现）
1. index.html 删语言 theme-row 第二入口（原 1280-1287，含 Language 标签与 `locale-toggle` 12 按钮）；Appearance 行保留、与菜单组同行结构不破、无空白行残留。
2. i18n.js `applyLocale()` 删 `#locale-toggle [data-locale-val]` 同步三行；下拉回填 `setting-ui-language` 与 `setLocale()` 保留。
3. **新发现牵连面**（施工单只记 2 处）：`cockpit-en-labels.js:68` `inLanguageSelector` 选择器含 `#locale-toggle, [data-locale-val]`，补丁收窄为 `#setting-ui-language`，否则全仓 grep 不清零。
4. **孤儿词条**：删按钮后 `menu.localeEn/localeIt/localeZh` 无消费者，i18n 测试未用键检查红 1（12 过 1 红）；补丁删 12 语词表共 36 条（对象式 6 + JSON 式 30），复跑转绿。不改词表其余、不改 12 语口径、不接服务端记忆（另一偏差仍 `no_server_memory_pending`）。

## 验证真数（亲跑）
- 补丁后三文件合计：`locale-toggle` 3→0，`data-locale-val` 14→0。
- index.html：`setting-ui-language-row` 恰 1、下拉 option 12 齐、id 662→661 unique 661 重复 0、section 54/54、script 227/227、theme-toggle 1、Appearance 按钮 3 未受影响。
- 干净副本 `git apply --check` + `git apply` 成功，应用后三文件与 patched 副本 cmp 一致；`grep -rn locale-toggle|data-locale-val public/` 0 命中。
- `node --check` i18n.js / cockpit-en-labels.js 过；`lang_fix.py --selftest` ok 8（current=second_entry，修后 no_server_memory_pending）。
- 补丁后整仓副本跑 `npx vitest run test/ui/i18n.test.ts`：**Test Files 1 passed，Tests 13 passed**（删孤儿键前 12 passed/1 failed，原文数如上）。
- 旁证 triad all PASS；REFERENCE 24,659B 子弹头 grep 1、行126（07:00 覆盖后主席重落版，08:00 窗再核）。

## 边界与下一步
- 未改仓内本体（脏 0）、未推仓、未部署、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。
- 指挥官排格点名唯一操作人后：单提交应用本补丁→grep 前后数→截图/回读→批量推仓避 CI 取消窗；回滚单提交 revert，`sb-locale` 不动。
- 开关账开工 07:35:25 + 交付行（hot_auto 双 expect）；不自销账，待指挥官验收。
