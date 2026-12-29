# 驾驶舱密小字 CSS 抽取桥 stage（2026-12-29 S1 真活，本地攒批交指挥官推）

判定：待补——抽取桥已施工亲测、真 CSS 首喂复算完成，三阈值仍未裁（config 供给 `ruled=false`，12/1.3/44 只是建议形不编造为验收数），未改 CSS、未部署、未截图，门面 #6 dense-small-text 仍 open，`facade_ready=false` 不翻。

## 亲读缺口（承 dense 审计核 6,217B + 处置供给核 10,890B）
- 审计核/处置核都只吃合成规则表，**无真 CSS 抽取桥**：43/9 两数此前靠 grep 散文计数，指挥官裁阈值后「喂远端 CSS 规则表复跑」无机器路径。
- JS/index 内嵌字号不在账内：`public/js/*.js`+index 内嵌 `font-size` 共 71 处，<12px **14 处**（最低 intent_media.js:149 9.5px），另 var(--lux-type-*) 5 处未解析——只处置 CSS 43 处会漏这一面。
- em/inherit 相对字号未审：CSS 内 6 处未解析（0.66em/0.82em×2/0.92em/inherit×2），父级字号未知不猜 px。
- 同 selector+scope 重复 97 组：审计核原始喂入必触发 `duplicate_rule` defect，须级联合并后喂。

## stage 两件（`push-stage-s1-dense-extract/scripts/`，同批推勿单推测试，推前远端重对齐）
- `dense-css-extract.mjs` 9,463B `10454a92…`：零依赖只读。解析 9 件 CSS（注释剥离、@media scope 派生 max-width→mobile/min-width→desktop、@keyframes 跳过、选择器表展开、末声明胜、!important 剥离）；px 字号/clamp 最小值具名 `clamp_min`、em/rem/var/inherit 具名未解析不猜；行高无单位/% 归一、其余未解析；交互件=元素名/role=button/cursor:pointer 具名来源，触控高取 min-height 优先；同文件同 scope 同 selector 级联合并（跨文件加载序不假设、保持分开）；JS+index 内嵌面单独扫描分开计数不混 CSS 账。阈值全 CLI config 供给，输出恒 `thresholds_ruled=false/gap_closed=false/facade_ready=false/sellable=0/charging=false`。
- 测试 3,432B `74cd3814…`，node --test **9/9 绿**（含阈值改 10px 即清 10px 规证明不写死、级联覆盖不误报、em/var 不猜、媒体 scope、重复计数、内嵌面分离）。

## 真跑复算（本地 sb434 滞后树，建议阈值 12/1.3/44）
- CSS 出现级规则 1,473 → 级联有效 1,377；字号 px 有效规则 317（含 clamp_min 2），<12px **46 选择器级**（main 36/board 6/graph 2/history 2）。与旧数 43 不矛盾：43 是声明级计数（grep 299 处 px 声明中 <12 恰 43），46 是选择器表展开后的选择器级——处置逐选择器 append 须按 46 账，旧处置清单若按 43 供会漏 3。
- 行高 <1.3 恰 **9**，与旧数对版。触控 <44 具名 **33**（all 面 31/mobile 2，多 32px 含桌面口径，手机实拍前不计数为手机不过）；具名订正：`.topbar-menu` 44×44 只在 mobile scope（main.css:5429），all 面仍 40px（:527），旧件「44×44 已达标」须加 scope 限定。
- 内嵌面 71 处：<12px 14 处逐件具名（bg_image 11.5、cockpit-left-column 11、luxury-typography 11、reference-align 11/10/11、intent_media 9.5/10/11.5/11、smart_home 11.5/11、smart_voice 11.5/11），var 未解析 5 处；index 内嵌 4 处均 13px 不在小字账。

## 接线/卡点
指挥官裁三阈值（12/1.3/44 或另数）+ 处置口径扩到选择器级 46 + 内嵌面 14 + 未解析 6+5（抬地板/具名豁免/父级定版）→ 本桥喂远端 CSS 复跑出违规清单喂处置核 → append 行同轮重对齐入 main.css（index.html 勿整件覆盖）→ 白天 12:00–20:00 指挥官部署回读 → 图5/6 手机 390×844 实拍 → 主席签字才清 #6。硬闸不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118、facade_ready=false。不自销账不推仓不部署。
