# 驾驶舱内部功能接 gw 总线（2026-12-27）

判定：内部功能盘点对应总线施工一批实测过，本地准备明标；本体未改、真数未翻，sellable=0、charging=false。

## 盘点亲数
- 本体 public/js 236 文件，其中 cockpit-* 88 个；index.html id 676 唯一。
- 现同源端点：/cockpit/api/call（201 处）、gw-ticket、batch、membership/tasks、membership/catalogue、groups/messages；贾维斯 /api/weather。
- 缺口：内部面（两群/ERP/管理员/审计/备份/协同/开发者）多为前端静态或各自端点，未统一经 gw 总线工具面对接。

## 对应施工
- 代码 scripts/cockpit_gw_code.py 2,563B sha256 d74020a9…20a，亲跑 12/12 exit 0。
- 十四内部功能映射总线工具面：groups/erp/admin/audit/backup/collab/developer 内部可信默认放行（内部不设层级权限）；data_sale/weather/membership/tasks 外部会员开关；language 基础免费；matrix/call OFF_RESERVED 全关含管理员。
- 保留域（收费/凭证/删除/生产切判/对外承诺）stop_for_james；未知功能拒绝 fail-closed。
- 走线：驾驶舱同源 → gw 总线拉线 → 器官/会员系统；会员判定归会员系统，总线只拉线验票；驾驶舱不直连器官、不暴露会员地址。

## 缺口谁动
唯一操作人：总线工具面逐个登记（groups/erp/admin/audit/backup/collab/developer）→驾驶舱内部面改走同源总线端点→真消息/真数回读+截图才销账。掌舵人不用动手。

边界：只盘点+映射代码实测+落件，未改本体，未部署收费推仓发信，未碰生产/D1/凭证，未删件。请主席整批推仓。
