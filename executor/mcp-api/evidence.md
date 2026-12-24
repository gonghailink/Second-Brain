# MCP/API双协议真跑一格证据(2026-12-25 04:36 CST)

掌舵人定版落地格:MCP+API双协议插座,功能建一次多门面。
同一核心服务(会员执行器真账本)双门面真跑,跨协议读写一致。

## 实物
- `dual_protocol_server.js`(6,792B):核心dispatch唯一入口;
  MCP门面 JSON-RPC 2.0 over stdio(initialize/tools/list/tools/call);
  REST门面 HTTP 127.0.0.1(GET /api/tools, POST /api/users,
  POST /api/activate, GET /api/users/:id)。工具三件:
  brain_register_user / brain_activate_membership / brain_get_user。
- `run_evidence.js`(6,758B):真MCP stdio子进程+真REST HTTP子进程实跑。
- `verify_dual.js`(951B):独立进程读回账本对账。
- `dual-ledger.json`(2,227B,sha256 3b435e76…83c4):双门面共用真账本。

## 真跑结果 ALL PASS(exit 0)
1. MCP握手 initialize protocol=2024-11-05,serverInfo=nexus-brain-dual
2. 双门面工具表对版(三工具同名同序集合一致)
3. REST注册 free 落账本
4. MCP读到REST注册的用户+数据(跨协议读)
5. MCP激活 medium:真开 virtual_shop/virtual_ads/iot_connect/data_interface,
   matrix_social 保留关(双门面都开不了)
6. REST读到MCP激活结果:tier=medium,storageMB=1024,matrix_social=false
7. 凭证字段双门面同拒(apiKey / data.nested.secret 只报字段名),账本sha不变
8. 未知工具(-32602)/未知路由(404)/未知方法(-32601)真报错
9. MCP重放激活 already_active 幂等,账本sha不变
- 独立读回 verify_dual 7/7 PASS(history=registered>activated,账本无凭证值)

## 诚实边界
本地双门面真跑一格,不是生产双协议上线:未接gw总线(总线神经定版:
生产须走gw已分api key)、未接生产DB/驾驶舱UI、无鉴权/OAuth/多租户/
限流,REST只绑127.0.0.1,MCP只stdio本地。price=null,sellable=0,真数未翻。
下一步真链:双门面挂gw总线+OAuth鉴权+驾驶舱/用户agent真连,需主席定落点。
入仓建议 executor/mcp-api/dual_protocol_server.js + 本证据档,主席亲推。
