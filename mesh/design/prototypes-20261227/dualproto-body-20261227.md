# 双协议单框本体补丁实测（2026-12-27 S1 liudi-dualproto-body-s1-1227）

判定：本体补丁副本实测 15/15 过，本地准备明标；未改本体、未部署、真数未翻。待验收，不自销账。

- begin ack/taken 2026-12-27 13:26:33 北京时间，延迟 19.46 秒，latency_unknown=false，开工行 13:26:34 落开关账两行齐；交付行未投不冒充。
- 定版口径：OpenAI 兼容与 Claude 原生两种协议放同一个 Key 输入框、自动识别、占位提示写在框内，用户只填 Key 选模型（James 2026-12-26）。
- 现况亲核：本体 `public/index.html` 142,966B sha256 `27f16e4d…e08f`，openai/claude/api-key/byo 命中 0，双协议未入本体；Jarvis app.js 80,905B 单框在位，verify.py 93/93、5/5 verdict=过、deployed=False、sellable=0。
- 补丁实测件 `scripts/dualproto_body_code.py` 3,374B sha256 `b2ce38f2…37b`，亲跑 15/15 exit 0：锚点 `settings-sheet` 唯一注入、单 Key 密码框 1 个、占位提示在框内、模型选择面补上、base_url 显式面补上、id 全唯一、sk-ant- 判 claude、其余判 openai-compatible、短钥匙拒、打码不露原文、用户层 sentToBus=false、不持久、幂等、本体字节未动。补丁后副本 143,907B（+941B）。
- 缺口：①模型清单来源未接（下拉为空壳，须接目录/总线模型表）；②真调用未通，未接总线/会员开关；③识别仍靠 sk-ant- 前缀，base_url 显式面已补但误判兜底（显式选协议）待裁。
- 谁动：唯一操作人套补丁入本体+接模型清单，指挥官裁识别兜底；掌舵人不用动手。sellable=0、charging=false。

边界：只改副本实测+落件，未改本体/Jarvis，未部署，未收费，未推仓，未发信，未碰生产/D1/凭证，未删件。
