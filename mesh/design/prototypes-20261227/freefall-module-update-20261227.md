# 手脚模块更新（S2 · liudi-freefall-module-update-s2-1227 · 2026-12-27 13:12 北京时间）

判定：手脚模块适配器已更新内部协同总线不设权限口径并自测全过，本地准备明标；模块注册面本体/gw 仓仍未接，真数未翻，不冒充已集成上线。待主席验收，不自销账。

## 开关账
- begin ack 2026-12-27 13:12:26、taken 13:12:27 北京时间，延迟 19.25 秒，latency_unknown=false，开工行 13:12:28 落账（两行齐）；交付行未投，不冒充。

## 注册/适配器真数亲核
- 本体面：`src/lib/entitlement.js`、`public/index.html`、`src/lib/feature-registry-core.ts` 内 freefall 命中 0（rg exit 1）；executor/skill 注册表无 freefall 模块行，未入会员开关表、未入驾驶舱。
- gw 仓面：`octafuse-gateway/packages/tool-engines/src/` 现有模块 6 个（ai-detection/deepseek/tencent/web-deep-search/web-fetch/web-search），freefall 模块 0——模块化集成位在 tool-engines 包，不是 Workers 方式，待更新仓库加模块行。
- 本地适配器：`wiki/scripts/freefall_code.py` 更新后 5,399B，sha256 `80242009…a427`，自测 **18/18 exit 0**（原外部口径 10 + 内部新口径 8）。
- 旁证复跑：`internal_allow_code.py` 15/15、`gwops_code.py` 28/28（ops.hands 面在内），均 exit 0。
- 设备面未变：Freefall 包 77,621,752B 在盘，libpipewire ldconfig 命中 0，installed=0、paired=0、driven=0、sellable=0、charging=false。

## 口径更新（James 2026-12-27 定版）
- 协同和总线内部不设置权限，别人进不来：内部可信席（liudi/deeprhys/james/sentinel/gw）经内部通道（mesh/gw/internal/cockpit_internal）且已认证，默认放行 read/guide/drive，不查会员档位、不查开关、不逐动作授权——两兄弟都代表掌舵人，不用互相授权，自己不卡自己。
- 权限只在外部入口：外部用户走会员开关默认关 fail-closed，档位决定模式（free=off/entry=read/medium=guide/advanced=drive），drive 须用户授权，用户权限=用户 AI 权限同一开关。
- 保留域内部也停掌舵人：money/credential/physical/deletion/external_commitment/production_cutover 一律 `stop_for_james`，不试错。
- 配对是设备连接不是权限层：未配对技术上驱动不了，内部外部同判 `not_paired`；未知席/公开通道/未认证冒充内部全拒。
- 形态不变：模块化集成 gw 总线（executor/skill 模块注册适配器），装设备本地，gw 只发任务收状态，屏幕帧留本地层，不装云端远程控制；四系统不另起第五。

## 缺口与谁动
1. gw 仓 tool-engines 加 freefall 模块行 + executor/skill 注册行（六弟施工，更新仓库和 gw 对应模块，不用指挥官授权）。
2. 本体会员开关表加 freefall 行、驾驶舱点亮（唯一操作人施工，sellable 仍 0，真开等法律+掌舵人首收）。
3. libpipewire 补库后只读观察实测、两席配对测试（合并卡一张，掌舵人已放行装系统库）。

边界：只改本地适配器代码+落件，未改本体、未改 gw 仓、未部署、未安装、未配对驱动、未推仓发信、未碰生产/D1/凭证、未删件；true_number_flipped=false。
