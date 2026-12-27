# 驾驶舱本体三偏差补丁序判定表 · 2026-12-27

代码 liudi-cockpit-patch-s4-1227，S4。只备判定表，不改本体、不部署、不收费，sellable=0、charging=false。不自销账，待指挥官排格点名唯一操作人+验收。

开工登记：ack 2026-12-27 09:16:12 北京时间、taken 09:16:14，真延迟 18.42 秒，latency_unknown=false，开工行 09:16:16。

## 仓头与本体亲核

- sb434 fetch 后 HEAD=origin/main=`6c631048`（batch7 prototypes pushed），工作树干净，与派单仓头一致。
- 本体 `public/index.html` 142,367B，sha256 `7a9b6ba3…3cfe`，id 662、重复 0（uniq -d 无输出），`public/js/cockpit-*.js` 88 件。
- 三偏差现状亲核（本体未改）：
  1. **语言双入口**：菜单 `locale-toggle` 在 index:1282（grep 恰 1）+ 总设置语言行 `setting-ui-language-row` index:1336、下拉 `setting-ui-language` index:1339——双入口仍在。本地撤除补丁已备并入仓（`mesh/design/prototypes-20261227/lang-entry-removal-20261227.patch` 373,181B，含第三联动 `cockpit-en-labels.js:68` 选择器+36 孤儿词条，补丁后 vitest i18n 13/13、设置入口恰 1、下拉 12、id 661 唯一）。服务端记忆偏差另开（`setLocale()` 只 localStorage，本地样机 18/18 已备），不与本补丁捆绑。
  2. **任务中心缺门牌**：本体五中心 4/5（技能/数据/创作/会员有门牌+JS），任务中心缺。本地样机已备入仓（`taskcenter-proto-20261227.md`+html，五态自测 24/24）。**五中心档位全 pending_ruling**（centers-tier-check：技能缺行、数据入门/中级、创作入门/免费、任务免费/中级草案、会员缺行，--strict exit3）——档位未裁前任务中心门牌不进本体，裁到再施工。
  3. **双协议单框不在本体**：placeholder「填 Claude / OpenAI 的 Key，系统自动识别」本体 grep 0。本地样机已备入仓（`dualproto-proto-20261227.md`+html，自测 24/24，单 Key 框四态、前缀 7 字符、开关默认关）+ BYO-Key 审计样机 23/23。开关行 `byo_key_ai` 在 entitlement.js 在册（advanced/entry 草案，档位口径待裁）。

## 补丁序判定表（裁到哪件开哪件，不捆绑一锅）

| 序 | 偏差 | 前置裁定 | 施工（唯一操作人单提交） | 回滚 | 回读验收 |
|---|---|---|---|---|---|
| 1 | 语言双入口撤除 | 指挥官排格+点名唯一操作人（补丁已备无档位依赖，可先行） | 套 `lang-entry-removal-20261227.patch`：删 locale-toggle 12 钮+i18n 同步 3 行+en-labels 选择器+36 孤儿词条 | 单提交 revert 即回双入口，无数据迁移 | 本体 grep locale-toggle=0、设置入口恰 1、下拉 12、id 唯一、vitest i18n 13/13、截图语言设置面 |
| 2 | 双协议单框进本体 | 指挥官排格+`byo_key_ai` 档位口径落字 | 单 Key 框+placeholder 逐字入本体、识别纯函数接线、开关默认关 fail-closed、全 Key 不登记只前缀 7 字符 | 开关关即隐面；单提交 revert | placeholder 本体 grep=1、四态亲测、审计无全 Key、开关关拒、截图输入框面 |
| 3 | 任务中心门牌 | **五中心档位裁定先行**（任务档位未裁不施工） | 门牌+JS 入本体、五态接线、档位照裁定入表 | 单提交 revert 摘门牌 | 五中心 5/5、档位表与裁定逐字对版、截图任务中心面 |

- 序的理由：语言补丁无裁定依赖、证据最齐，先行风险最低；双协议只差档位口径一句；任务中心被五中心档位裁定整体挡住，最后。
- 三件同属本体 `public/index.html` 面，**同一时间只许一个唯一操作人动本体**，逐件单提交、逐件回读，不并行改同一文件防撞。
- 每件施工前 fetch 仓头防新 CMD、施工后推仓带路径+字节+sha+复跑命令，指挥官验收才销账；非 mesh 改动会触发 CI，推仓间隔避开取消窗。
- 服务端语言记忆、五中心其余档位两案补丁（技能/数据/创作已备）不在本表三件内，裁到另排，不借本表偷开。

## 边界

只备判定表+亲核证据，未改本体、未套补丁、未部署、未推仓、未发信、未碰 D1、未删件、未弹新卡。delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。
开关账开工 2026-12-27T09:16:16+08:00 北京时间 + 交付行（hot_auto 自动）；交付走 hot_auto deliver 带双 expect，不自销账。
