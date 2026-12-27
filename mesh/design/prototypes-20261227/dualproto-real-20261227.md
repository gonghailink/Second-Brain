# 双协议单框真活（2026-12-27 S1 liudi-dualproto-real-s1-1227）

判定：Jarvis 单框双协议识别在位亲核；本体未接、模型选择缺、真调用未通，真数未翻。待验收，不自销账。

- begin ack/taken 2026-12-27 13:00:01/13:00:02 北京时间，延迟 21.49 秒，latency_unknown=false，开工行 13:00:03 落开关账两行齐。
- 定版口径：OpenAI 兼容与 Claude 原生两种协议放同一个 Key 输入框、自动识别、占位提示写在框内，用户只填 Key 选模型（James 2026-12-26）。
- Jarvis（mesh/design/cockpit-jarvis-latest-20261227/）：index.html 15,795B、app.js 80,568B。单框实数：keyInput 1 个、password 框 1 个，占位「Claude / OpenAI-compatible key」写在框内；app.js setByoKey 自动识别 sk-ant- 前缀判 claude、其余判 openai-compatible，打码只存用户层、sentToBus=false、会话-only 不持久。亲跑 verify.py exit 0：93/93、5/5 verdict=过、deployed=False、sellable=0。
- 本地双协议代码 dual_code.py 亲跑 selftest 12/12 exit 0。
- 本体 public/index.html 142,367B：openai/claude/api-key/byo 命中全 0，双协议单框未入本体。
- 缺口：①模型选择面 Jarvis 与本体均无（select model 命中 0），定版「只填 Key 选模型」只成一半；②识别只认 sk-ant- 前缀，其余一律 openai-compatible，无 base_url/协议显式面，误判面未堵；③真调用未通，未接总线/会员开关，未部署。
- 缺口谁动：指挥官裁模型选择面与识别口径，唯一操作人施工入本体；掌舵人不用动手。sellable=0、charging=false。

边界：只读亲核+落件，未改本体/Jarvis，未部署，未收费，未推仓，未发信，未碰生产/D1/凭证，未删件。
