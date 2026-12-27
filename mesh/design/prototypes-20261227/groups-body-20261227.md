# 两群本体补丁实测（2026-12-27）

- 工单：`liudi-groups-body-s2-1227`，S2。begin ack 2026-12-27 13:25:16 北京时间、taken 13:25:18，延迟 22.86 秒，latency_unknown=false，开工行 13:25:19 落开关账（两行齐）。不自销账，待主席验收。
- 判定：**两群本体补丁副本实测 11/11 过；本体未改、未部署，真数未翻。**

## 实测

- 本体 `sb434/public/index.html` 142,367B，sha256 `7a9b6ba3…63cfe`，补丁前后哈希不变（orig_unchanged PASS）。本体现状两群 0/2（日常群/开发群字面 0，承 groups-real 核查）。
- 补丁脚本 `wiki/scripts/groups_body_patch.py`：本体副本注入 `#internal-groups` 面板（日常群掌舵人主持看全局 + 开发群开发通讯，成员列表、默认只看有情况才报@成员才回话、internal-only、public 不可见），输出 `/tmp/groups-body-patched.html` 142,966B，sha256 `27f16e4d…a2e08f`，增量 +599B。
- 检查 11/11 ALL PASS exit 0：日常群/开发群在面、两 id 各唯一、internal-only、public-invisible、成员列表×2、只看规则×2、掌舵人主持、无重复 id（全文件 id 唯一）、原本体未改。
- groups_code 复跑 exit 0：日常群/开发群结构（主持/用途/成员/只看规则）与补丁口径一致。

## 缺口谁动

1. 唯一操作人把补丁套入本体（锚点 </body> 前或团队面板区排格），套后回读日常群/开发群计数翻动、id 唯一、截图验收，才算真数翻。
2. 命名：补丁用掌舵人叫法「日常群/开发群」；Jarvis/图纸叫「内部办公群」，入本体前裁名同步 index/app/test/图纸。
3. 真消息面未接：补丁只有面板与成员列表，无总线真消息；接总线走内部不设权限+唯一操作人排格，不冒充已通。英伟达大模型入群登记仍待补。

边界：只做副本补丁实测+落件，未改本体，未部署，未收费，未推仓，未发信，未碰生产/D1/凭证，未删件；sellable=0，charging=false，true_number_flipped=false。
