# 接口协议证据 2026-12-19

掌舵人13:00问：用户自加接口是不是主流数据接口，协议是什么。
落实：设计+样机，待指挥官验收，不自销账。未部署。

- 设计稿 `interface-protocol-design-2026-12-19.md`：纲 MCP+API 双协议插座；
  API 内分 REST/GraphQL/WebSocket实时/Webhook推送/文件导入，加 MCP 共六种主流；
  鉴权 OAuth 优先、Token 备选、无需鉴权；钥匙用户层只登记 keyRef；只读默认。
- 核心 `interface-protocol-core.mjs`：协议注册表大白话、按需求推荐、登记校验
  （https/wss 加密通道、钥匙值拒绝、写权限拒绝、Webhook 只 Token、文件导入免鉴权）。
- 样机 `mothership-cockpit-slice.html` 我的数据区新增接口类型选择
  （六选一+地址+鉴权+只读登记，aria-live 状态，改前快照 .bak-pre-protocols）。
- 验证 `verify-interface-protocol.mjs` **24 pass / 0 fail**，输出同目录 txt；
  回归我的数据 27/0（复跑三次稳定，首跑曾 26/1 一次性波动）、十二图智能 33/0；
  内嵌 JS 语法过。
- 诚实边界：本地占位登记未真拉数；生产须服务端按用户鉴权存储钥匙引用+服务端拉数，
  前端校验不算鉴权；非浏览器截图实测。
