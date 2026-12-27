# 两群入本体施工包（2026-12-27 S3）

代码 liudi-groups-body-s3-1227。图纸行：驾驶舱两群（日常群掌舵人主持看全局+开发群专走开发通讯，默认只看/有情况才报/@回话/成员列表）。
判定：最新版 jarvis27 两群面已建成并亲跑过，本体 public 仍无两群；入本体施工包备齐，唯一操作人排格后单提交移植，不部署、sellable=0。真数未翻，明标本地准备。

## 亲核证据（2026-12-27 10:54 北京时间）
- begin ack 10:54:29、taken 10:54:31，真延迟 14.64 秒，latency_unknown=false，开工行 10:54:33。
- 仓头 sb434 `a74c3550`；最新版 `mesh/design/cockpit-jarvis-latest-20261227/` app.js 80,568B、index.html 15,795B，verify.py 亲跑 93/93、5/5 verdict=过。
- 两群面：office 内部办公群+dev 开发通讯群分开（groupsSeparate）、internalOnly、publicVisible=false、成员列表渲染、群规文案、会议→office/开发→dev 模式绑群，index 含 groupsBox+internalGroups 两面。
- 本体缺口：`public/index.html` 142,367B，日常群/开发群 grep 0，两群未入本体如实标。
- 检查脚本 `wiki/scripts/groups_body2_check.py` 自测 12/12 exit 0；triad all PASS。

## 入本体施工序（唯一操作人，逐件单提交）
1. 移植两群数据层（office/dev 定义+成员+群规）入本体，开关默认关 fail-closed。
2. 移植两面（groupsBox 列表+internalGroups 板）+模式绑群，默认只看。
3. @回话探针：被 @ 回、未 @ 静默；引擎成员开关关时零发言。
4. ERP 仅内部群可见，外部面 grep 0；会员地址零外露复核。
5. 回读：两面 grep 恰 1、verify 全过、截图；回滚 revert 单提交/开关关回只看。

## 边界
只备施工包+检查脚本，未改本体、未部署、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。不自销账，待指挥官排格验收。
