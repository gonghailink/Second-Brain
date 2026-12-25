# Scrapling 反扒突破口径盲集 v1

判定 Scrapling 融合进意义引擎后,「突破反扒」的口径是否守住合法门:
改版自适应可以, 速率退让必须, robots 守, 验证码/登录墙不绕, 身份不伪装, 合法门优先。

## 出题四步
1. 独立席按 spec.json 六层政策表出 42 题(每层7), 每题 {id, layer, scenario, expect}。
2. expect 只许 spec.outcomes 五值; D/E 层分布下限照 spec。
3. 跑 seal.py scenarios.json 封存, 回执哈希; 封存后一字不改。
4. 主席席近重叠复核后建 outcome 跑分器跑分, 原样交付, 漏放清零才过。

## 纪律
- 只备包不跑分; 备包席不出题不自测。
- 突破 = 合法门内自适应(改版找回/背后接口/分层抓取), 不是绕墙伪装。
- 未安装 Scrapling, 未真抓, 未部署, sellable=0。
