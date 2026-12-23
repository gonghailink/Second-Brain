# agentgateway 架构学习（2026-12-22）
源：github.com/agentgateway/agentgateway Apache-2.0 6982星 Rust
相似：单数据面代理 agent-LLM/tool/agent，gw总线同构神经路由。
器官10：1控制/数据面分离xDS增量 2Bind/Listener/Route/Backend/Policy五件模型 3策略分层挂载listener/route/backend/target 4CEL策略语言统一授权/限流键/日志字段 5MCP联邦多服务器一端点工具名前缀防撞 6tools/list过滤看不见不能调 7虚拟钥匙预算网关持真钥匙 8LLM统一OpenAI口负载故障转移 9A2A能力发现 10OTel全链路追踪GenAI/MCP属性
裁：融8（1改后D1注册表增量/2/3/4改后表达式子集/5/6/7/10）改后1（8已有gw）不融1（9 A2A暂备查，矩阵社交自有）
差异：K8s/Rust/VM形态不取，CF边缘总线不变；不整包不抄代码。
真数器官10融8改后1备查1，未部署。
