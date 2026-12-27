# 双协议补丁副本复核（2026-12-27 S3 liudi-dualproto-apply-s3-1227）

判定：补丁副本复核 15/15 过，本地准备明标；未改本体、未部署、真数未翻。待验收，不自销账。

- begin ack 2026-12-27 13:31:30、taken 13:31:31 北京时间，延迟 22.32 秒，latency_unknown=false，开工行 13:31:33 落开关账两行齐；交付行未投不冒充。
- 复核对象：`dualproto-body-20261227.md` + `scripts/dualproto_body_code.py` 亲跑 exit 0，15/15：锚点唯一注入、单 Key 密码框、占位提示在框内、模型选择面、base_url 显式面、id 全唯一、sk-ant- 判 claude、其余判 openai-compatible、短钥匙拒、打码不露原文、用户层 sentToBus=false、不持久、本体未动、幂等。
- 本体亲核：`public/index.html` 142,966B sha256 `27f16e4d…e08f`，复核前后哈希不变；补丁副本 143,907B（+941B）。sellable=0、charging=false。
- 缺口：模型清单来源未接、真调用未通未接总线/会员开关、识别前缀误判兜底待裁。唯一操作人套补丁入本体，掌舵人不用动手。

边界：只复核副本+落件，未改本体，未部署，未收费，未推仓，未发信，未碰生产/D1/凭证，未删件。
