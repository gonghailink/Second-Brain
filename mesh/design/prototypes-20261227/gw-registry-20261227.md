# 内部十四功能 gw 总线登记（2026-12-27）

判定：十四功能登记模块施工实测过，本地准备明标；未部署、真数未翻，sellable=0、charging=false。

## 开关账
- begin ack/taken 2026-12-27 14:12:57 北京时间，延迟 23.29 秒，latency_unknown=false，ledger_start 14:12:59 两行齐；交付行未投不冒充。

## 施工实物
- gw 仓 `packages/tool-engines/src/cockpit-internal/index.ts` 2,931B，sha256 `9982e9a4…3849`；`package.json` 新增 export `./cockpit-internal`；根 `CHANGELOG.md` Unreleased 登记一行（照 gw 仓规矩）。
- 十四功能登记表：groups/erp/admin/audit/backup/collab/developer 内部七件走总线直通默认放行（内部不设层级权限、不暴露公网面，管理方便不易受攻击）；data_sale/weather/membership/tasks 外部会员开关验票；language 基础免费；matrix/call OFF_RESERVED 全关含管理员。
- 走线定版：内部总线直通，外部会员验票；总线只拉线接线，不持有套餐/权限判定，会员地址不暴露。
- 保留域（钱/凭证/删除/生产切判/对外承诺）stop_for_james；未知功能 fail-closed 拒绝。

## 实测
- node --experimental-strip-types 亲跑登记判定 **14/14 exit 0**：十四件唯一、工具名唯一、内部直通、外部无会员拒绝、会员开放行、语言免费、预留全关、保留域停、未知拒绝、via 全 gw_bus、sellable 全 0、内部七件。
- gw 仓工作区三处变更未提交（新模块 + export + CHANGELOG），请主席整批推仓；typecheck 未跑（仓内无 tsc 二进制），不冒充。

## 缺口谁动
唯一操作人：主席推 gw 仓→总线工具面逐个接真器官（groups/erp/admin/audit/backup/collab/developer）→驾驶舱内部面改走同源总线端点→真消息/真数回读+截图才销账。掌舵人不用动手。

边界：只登记模块施工+实测+落件，未改本体，未部署收费推仓发信，未碰生产/D1/凭证，未删件。请主席整批推仓。
