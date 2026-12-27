# 验收包刷新 · 今晨真样机/补丁清单（2026-12-27 07:59 北京时间，S1）

代码 liudi-accept-refresh-s1-1227。只收尾、不弹新卡、不自销账，指挥官逐件验收。
开工登记：ack 07:59:12、taken 07:59:13 北京时间，真延迟 42.66 秒，latency_unknown=false。
亲核真数：sb434 本地 HEAD=`0d530b94`、工作树脏 0；fetch 后 **origin/main 已动到 `77a2e85c`（CMD434，07:58 北京时间落仓，mesh-only 一件）**，本单不合并、不代回，主席处理；派单仓头 0d530b94 与本地一致。triad all PASS。
旁证：REFERENCE 08:00 窗已覆盖回 24,293B、子弹头 grep 0，待主席重落，根治等 canonical 同步。

## 口径（先说清）
- 下列全部**本地样机/本地副本补丁，未部署、未接总线/生产、未收费 sellable=0、charging=false**；仓内本体未改。
- **件数不算疗效**：验收认代码/测试/截图/生产回读；样机自测过 ≠ 上线，补丁套用过 ≠ 已施工。
- 每件给唯一操作人建议与验收动作；涉口径裁定的先裁后施工，不自裁。

## 清单（07:33 后真样机/补丁，逐件）

| # | 件 | 路径（wiki/ 下） | 自测真数 | 唯一操作人建议 | 验收动作 | 风险 |
|---|---|---|---|---|---|---|
| 1 | 语言第二入口撤除补丁 | lang-entry-patch-20261227.md 3,712B + lang-entry-removal-20261227.patch 373,181B | locale-toggle 3→0、总设置行恰1、下拉12、id661重复0、vitest i18n 13/13、git apply 干净副本过 | 指挥官排格点名一人 | 单提交应用+截图回读+仓内测试 | patch 体积大（i18n 单行 JSON）；第三处选择器与36条孤儿词条已清，应用时复核 |
| 2 | 语言服务端记忆样机 | lang-server-mem-20261227.md 2,756B，scripts/lang_server_mem.mjs | pass=18/18，12语白名单、跨设备恢复、未登录只本地 | 指挥官排格（建表/API 面） | 裁存储面后接线+跨设备回读 | 生产 no_server_memory 仍未闭合，样机不冒充 |
| 3 | 矩阵开关统一 A案补丁 | matrix-fix-patch-20261227.md 4,864B + matrix-fix-A-20261227.patch 3,648B | 判定 20/20，三面 reserved 闸在管理员直通前 | 指挥官先裁 A/B，裁A后点名一人 | 仓内 typecheck+测试+生产回读 | 裁B则补丁作废；TS 本体未编译 |
| 4 | 两群样机 | groups-proto-20261227.md 2,207B，scripts/groups_proto.mjs + 静态页 | selftest 21/21，两群隔离/@触发/未@静默 | 指挥官排格进本体 | 六步施工+截图+成员面回读 | 未接后端；与 AB2H 分离勿混 |
| 5 | AB2H 样机 | ab2h-proto-20261227.md 3,807B，scripts/ab2h_proto.mjs | pass=30/30，reservedOff 全拒、出站 scrub | 矩阵裁定后排格 | 开关面登记+外部桥评审 | 外部平台未接；reservedOff 未开前全拒 |
| 6 | 双协议单框样机 | dualproto-proto-20261227.md 2,804B + .html，scripts/dualproto_proto.mjs | pass=24/24，四态识别、前缀7字符、默认关 | 指挥官排格八步进本体 | 本体单框+placeholder 回读 | 未收真Key；整Key只留用户层须施工时守 |
| 7 | BYOKey 前缀审计 | byokey-audit-20261227.md 2,424B，scripts/byokey_audit.mjs | pass=23/23，撤销即失效、审计不含整Key | 随双协议同线 | 接总线时审计面回读 | 全假Key；真Key面保留域 |
| 8 | 模型登记样机 | model-registry-proto-20261227.md 3,077B，scripts/model_registry_proto.mjs | pass=29/29，凭证字段硬拒、调用闸 fail-closed | 指挥官排格入开关表 | 登记面+总线闸回读 | 英伟达行 switchOn=false，开启须裁 |
| 9 | 热力四灯台账样机 | hotlights-ledger-20261227.md 3,660B，scripts/hotlights_ledger.mjs | pass=28/28，沙箱14事件回放、去重1隔离1 | overview 白名单裁后排格 | 灯面 UI+台账订阅回读 | sellable=0 付费灯不亮属正确 |
| 10 | 任务中心样机 | taskcenter-proto-20261227.md 3,002B + .html，scripts/taskcenter_proto.mjs | 24/24，五态流转、tier_mode=pending 双报 | 档位裁后排格 | 门牌/容器/JS 进本体+截图 | free vs medium/draft 未裁 |
| 11 | 工作台刷新样机 | workbench-refresh-proto-20261227.md 3,143B，scripts/workbench_refresh_proto.py + visual json | 自测 17/17，stale 判定、fresh 两案可切 | fresh 口径裁后排格 | 定时刷新+两席同源回读 | 只有六弟本地状态，paired 未证 |
| 12 | 星图门牌补丁 | star-doorplate-patch-20261227.md 3,871B，star-patch-work/ 副本 | 无id 5→0、id 4,221 unique、守卫副本 pass/原件拒 | 冻结窗放行后点名一人 | 窗内应用+守卫放行回读 | 冻结两裁未到不进窗 |
| 13 | 星图索引重建样机 | star-index-rebuild-20261227.md 3,378B，star-index-proto-20261227.json 576,433B | 星4,221/缺口0/覆盖100%，自测16/16，productionReady=false | 随星图窗同线 | 窗内重建+覆盖三数回读 | 不顶替正式索引；分母已切4,221勿混引旧数 |
| 14 | 撤离影子差异归因闸 | evac-shadow-attr-20261227.md 2,799B，scripts/evac_shadow_attr.py | 16/16，未归因>0 拒切 exit3 | 撤离线（生产面口径待裁） | 真影子数据喂入+未归因清零 | 728/704/24 为合成形态，指挥官真数六弟未亲核 |
| 15 | 切流回滚演练 | evac-rollback-drill-20261227.md 3,187B，scripts/evac_rollback_drill.py | 21/21，原子翻转/双写拒/半写恢复 | 同上 | 冻结窗内真面演练回读 | 本地演练≠生产切流 |
| 16 | 驾驶舱 mock 闭环样机 | cockpit-mock-loop-20261227.md 3,004B + .html，scripts/cockpit_mock_loop.mjs | 20/20，选档→mock→自动开开关→总线放行 | 撤离第4步同线 | 本体闭环截图+代码路径 | 真付款事件拒；价格读配置不写死 |
| 17 | 撤页八回读闸 | withdraw-check-20261227.md 2,295B，scripts/withdraw_check.py | 自测10/10；本地面 pass1/8、生产7件 pending | 撤离第5步同线 | 生产八件证据逐件回读 | 未称撤页完成；DNS/路由未查 |
| 18 | GBA 防双点补丁 | gba-guard-patch-20261227.md 2,759B + gba-guard-20261227.patch | 判定7/7，周键2026-W53、permissions最小段 | 12-28窗后点名一人 | 窗后应用+首跑三数回读 | 服务端认周键未亲核；窗前不 dispatch |
| 19 | 备份解密复验准备 | backup-decrypt-prep-20261227.md 3,278B，scripts/backup_decrypt_prep.py | 合成演练13/13，缺证不升 | 12:00主查后点名一人亲操 | 真包七步+逐件落证 | 真四证仍0/4，合成不升真证；凭证进程内存 |
| 20 | D1 写治理探针 | d1-write-probe-20261227.md 2,879B，scripts/d1_write_probe.py | 自测21/21，投影日志5,210→571（假设明标） | gw 面唯一操作人口径待裁 | 影子计数一额度日对实数 | 投影非实测；切 graded 须裁定 |
| 21 | 五中心档位对版闸 | centers-tier-check-20261227.md 3,534B，scripts/centers_tier_check.py | 自测12/12；真仓五中心全 pending_ruling，--strict exit3 | 指挥官逐中心落字 | 裁后照 needs_fix 面施工 | 冲突/缺行不自裁；技能/会员缺开关行 |

## 验收序建议
1. 先裁口径：矩阵 A/B、五中心档位、fresh 两案、生产 gw 面唯一操作人、星图冻结两裁。
2. 裁到哪件施工哪件，单提交、截图/回读、仓内测试，完一销一，不捆绑销账。
3. CMD434 已落仓（07:58），主席先取信回执再排今晨线；08:50–09:00 敲指挥官核恢复（持续补位/四系统复述/取信/实物，一封信不算恢复）。

## 边界
只登记清单，未施工、未推仓、未发信、未部署、未收费、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。
