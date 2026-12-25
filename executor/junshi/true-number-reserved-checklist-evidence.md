# 军师真数保留域清单真样本证据（2026-12-25）

- 生成 2026-12-25T12:40:45+08:00，只本地未推仓未部署，主席亲推。真数 **0/31**、lights_lit=0、flips=false、price=null、sellable=0——清单本身不翻数。
- 清单 14 项：挡翻数 10 项；掌舵人保留 5、主席裁 3、外部等待 2、两席可做 4（一项可跨类）。
- 实查锚点：inventory31 证据在（31/31样本全检、未点灯）；ROLES.json/SEAL.json 实件不存在、只有模板；真盲测交卷证据在（73.97过、待主席裁点灯）；语义评分闸证据在（本地词表非裁判）。

|ID|保留项|归谁|状态|解锁条件|挡翻数|
|---|---|---|---|---|---|
|R01|军师真数逐格定义定版（31格官方逐格表）|主席裁/掌舵人方向保留|待定版|主席定版逐格定义并登记正本，逐格点亮证据口径写死|是|
|R02|ROLES.json 三方名单实件登记+主席批|主席裁|NOT_REGISTERED 模板期|六弟出题/军师管线答/DeepRhys评分三方 seat_id 登记、隔离 attest、overlap 核、主席批|是|
|R03|SEAL.json 封存实件（题+rubric双哈希）|两席可做/主席验收|模板期|SEAL 实件与 ROLES 三字段逐字对版后才发题|是|
|R04|真盲测过后是否点灯/真数推进裁定|主席裁|待裁|主席裁点灯口径（合成情景样本是否计格、计几格）并登记；未裁不翻数|是|
|R05|独立评分复核（评分席=rubric封存席同一职能）|两席可做/外部裁判待定|待补|人工或模型裁判独立复核同一封存答卷，分数对账|是|
|R06|gw总线供数真调用回读（全引擎经gw供给军师）|掌舵人保留（部署开闸）|未接生产|掌舵人点头部署后 gw 路由真调用+回读证据|是|
|R07|阿拉丁 register/ingest 写门|掌舵人保留（部署开闸）|gw无此工具|gw暴露审计写门+写预算，部署闸过后真送一包并阿拉丁读回|是|
|R08|embedding 恢复（语义供数/脑写）|外部等待（掌舵人令：等恢复不用CF/临时模型）|DEGRADED 自2026-12-20 09:00|embedding 恢复后主席亲写回读销账，语义供数真调用|是|
|R09|31格手工名单机构逐项核验|两席可做|未核验|逐格一手源核验登记（源+日期+口径）|否|
|R10|宝贝46复用四证（调用路+契约+盲测+真调用回读）|两席可做|登记≠复用|逐件四证齐才算复用|否|
|R11|生产部署/上线|掌舵人保留|未部署 sellable=0|掌舵人部署点头+全链验收|是|
|R12|售卖与定价|掌舵人保留（钱）|price=null；现口径军师不卖、只卖数据|掌舵人改口径+定价数据案；未改不卖|否|
|R13|凭证/API Key 经gw发放|掌舵人保留（账号凭证）|未办|凭证门清单+主席亲力/督导+回读|是|
|R14|脑内正本对齐登记（军师/工作模式/Skill）|外部等待 embedding+主席亲写|待登记回读|embedding恢复后原地登记+D1回读字数|否|

## 证据锚点（实查字节/sha）
- inventory31_evidence: inventory31-20261225/evidence-inventory31-20261225.md exists=True 16572B sha256 `5343cbcafd6bf6f1d4b9a3e040f276d5094d92ad81c5d88b6bb1902a5c33438d`
- roles_md: ROLES.md exists=True 1536B sha256 `8c9624f1aa2bbfcc777f2e3a4db48cc2a4cfc5cc8fb3b37de9cd720a681a78cc`
- roles_template: ROLES.template.json exists=True 1261B sha256 `7a74bfe0492f7f649c32078bf46971a2d7ddf6ab42bd226d4e47c24987eafc7e`
- roles_real: ROLES.json exists=False
- seal_template: SEAL.template.json exists=True 1644B sha256 `0f7347c8d921f69c011d6a44740da0411158e4af91f4a9019c0d760c1f6de18e`
- seal_real: SEAL.json exists=False
- blind_true_sealed_evidence: blind-true-sealed-20261225/evidence-20261225.md exists=True 1039B sha256 `01630668e9bd8dfc89ef1e0160acc9d010d3090dce8b4f39b55bb7572ceb8356`
- blind_true_submission_evidence: blind-true-submission-20261225/evidence-20261225.md exists=True 1999B sha256 `1debfee36a1ccd3a24eb7816384e46b375efa39a4c600dfcc10d59e486121d6e`
- blind_true_scores: blind-true-submission-20261225/scores.json exists=True 21464B sha256 `f7d92ef25ebd439238c360d319442502d854c45547a999298c2813c16d313d80`
- semantic_gate_evidence: semantic-scoring-gate-20261225/evidence-20261225.md exists=True 1467B sha256 `0c12e7cecc808853f9fcccacce447547998a6f51537b2dae1a709224cde77189`

## 诚实边界
- 本清单是保留域导航，不是点灯、不是部署、不是售卖；合成盲测过≠真数翻，须主席裁口径。
- 掌舵人保留项（部署/钱/凭证/方向）两席不自开；外部等待项（embedding）不拿临时模型冒充。入仓建议 `executor/junshi/true-number-reserved-checklist/`。
