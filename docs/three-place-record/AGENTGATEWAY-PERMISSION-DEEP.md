# agentgateway 权限代码结构深读
源: github.com/agentgateway/agentgateway main a0979709, Apache-2.0, 6982星(2026-12-22抓取); 官方docs authorization/tool-access; DeepWiki源码索引(78天前,行号可能漂移,结构对版)
我们搞数据他们搞接口,功能不变: 神经路由同,借权限器官不整包不抄代码,K8s/Rust形态不取,CF边缘总线不变。

## 代码结构(权限面)
- crates/agentgateway/src/http/authorization.rs: HTTPAuthorizationSet/NetworkAuthorizationSet/RuleSet/PolicySet/RuleSets
- crates/agentgateway/src/mcp/rbac.rs: McpAuthorizationSet/ResourceType/ResourceId
- crates/agentgateway/src/http/jwt.rs, basicauth.rs, require_authentication.rs, cel/mod.rs
- 配置面 AgentgatewayPolicy: targetRefs/targetSelectors挂载; frontend/traffic/backend三段; backend.mcp子段; inline backend policies.authorization

## 分配方式
挂载: Gateway<Listener<Route<RouteRule<Backend/Service,特异优先,字段级浅合并(非深合并)
四授权位: frontend.networkAuthorization(L4 CIDR/TLS) / traffic.authorization(路由级) / backend.authorization(选后端后) / backend.mcp.authorization(工具级)
顺序: Frontend->PreRouting->选路->PostRouting->Backend; traffic内 jwt/basic/apiKey认证先,extAuth,authorization后,rateLimit后
动作: Allow(OR,有Allow无匹配默认拒) / Require(AND,必备条件) / Deny(OR,覆盖Allow;表达式求值失败不拒,官方慎用,关键检查用Require)
合并: 任一Deny即拒; Require全AND; Allow跨集OR
CEL: 配置期预编译,请求期Executor绑上下文; 命名空间 request/jwt/apiKey/basicAuth/source(SPIFFE identity优于unverifiedWorkload)/mcp(tool/prompt/resource/task target+name)/backend/llm/env; jwt.rawToken默认脱敏
MCP: ResourceType=Tool/Prompt/Resource/Task; tools/list过滤+tools/call拒绝双闸,看不见不能调; 注意list过滤在target响应后,全隐藏仍联系target,须target condition前置排除
后端凭证: backend.auth secretRef,调用方身份与上游钥匙分离,网关持真钥匙

## 器官14件: 融10/改后融3/备查1
融: 1targetRefs挂载特异优先 2四层授权位 3认证授权分离顺序 4Allow/Require/Deny三动作(deny慎用) 5RuleSet合并语义 6CEL上下文命名空间+脱敏 7MCP资源四型+target/name 8list过滤+call拒绝双闸 9后端凭证分离 10决策审计留痕
改后融: 11CEL预编译(取表达式子集,不全量引入) 12extAuth条件外授权(总线内判定优先) 13networkAuthorization(CF边缘只有部分source信号)
备查: 14K8s CRD/controller形态(我们D1注册表替代)

诚实边界: 学习件未部署未入Skill/脑; DeepWiki行号旧,结构以官方docs复核; 已部署0不变。
