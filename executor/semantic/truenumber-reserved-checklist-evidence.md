# 语义真数保留域清单真样本 (2026-12-25,只本地,未推仓,主席亲推)

- 真数 **0/68 未翻**,flips=false,sellable=0,price=null,未部署
- 清单只枚举保留域闸门,不构成批准;未碰密钥/未部署/未真送gw/未对外

## 1-gw登记/入湖门 — NOT_PASS
- 过格标准:gw暴露经审计register_source/ingest_entries(或等价总线端点)+真送一源包+阿拉丁读回源与条目
- 本地证据:feature-registry-inrepo/executor/gw-aladdin-delivery-adapter-20261225/evidence-gw-aladdin-delivery-adapter-20261225.md exists=True 1411B sha256=588785f080f3dd06…
- 本地证据:semantic-true-fetch-arxiv-20261225/catalogue-card.json exists=True 1709B sha256=6d26b8e32afbf148…
- 闸1a [部署] gw register/ingest端点部署 | 批:掌舵人点头 | 执行:主席督导 | 回执:端点版本号+工具清单回读含新工具 | 回滚:停用端点回滚上一版
- 闸1b [生存线/配额] D1写入预算批额(逐源行数封顶) | 批:掌舵人知晓 | 执行:主席 | 回执:预算表+写闸阈值回读 | 回滚:熔断停派生写
- 闸1c [远端写] 真送arXiv包+阿拉丁读回 | 批:随1a | 执行:主席亲手 | 回执:回执id+源/条目读回哈希对平 | 回滚:按幂等键标记撤销,不硬删

## 2-源凭证/密钥面 — NOT_PASS
- 过格标准:需钥源逐源密钥登记入匹配保险库+只读验收回读,值永不入聊/文件/日志
- 本地证据:semantic-true-fetch-datagovsg-20261225/catalogue-card.json exists=True 1238B sha256=509e395af40ee4da…
- 本地证据:semantic-true-fetch-dadosgovbr-20261225/catalogue-card.json exists=True 1258B sha256=4bf78645105d290a…
- 闸2a [账号/凭证] 逐源账号/密钥申请与登记 | 批:掌舵人批 | 执行:主席亲手,值不露 | 回执:登记回读(只名称/时间/用途) | 回滚:吊销密钥
- 闸2b [外部承诺] 限流/配额口径确认 | 批:随2a | 执行:主席 | 回执:配额表+429处置回读 | 回滚:停该源采集

## 3-embedding恢复面 — NOT_PASS
- 过格标准:nemotron embed恢复(DEGRADED解除)+脑写回读+混合召回盲测,不用临时模型冒充
- 本地证据:semantic-retrieval-result-package-20261225/evidence-result-package-20261225.md exists=True 4026B sha256=f31f33c8370c3e07…
- 闸3a [方向] 等供应线恢复,不切CF/临时模型 | 批:掌舵人既定 | 执行:主席监测 | 回执:健康探针真数+恢复时刻 | 回滚:继续词法/网关腿,明标degraded
- 闸3b [脑写入] 恢复后书办欠账亲写回读 | 批:随3a | 执行:主席亲手 | 回执:逐篇回读字数 | 回滚:原地改回

## 4-检索对外面 — NOT_PASS
- 过格标准:gw检索门+驾驶舱注入+新盲测达标+许可/法律审查,才谈对外
- 本地证据:semantic-blind-liudi-half-run-20261225/evidence-blind-liudi-half-run-20261225.md exists=True 3803B sha256=38e504ad3d9174d7…
- 本地证据:semantic-retrieval-multilingual-gateway7-20261225/evidence-multilingual-gateway7-20261225.md exists=True 4711B sha256=8a0d416f6f961e7a…
- 闸4a [法律/外部承诺] 数据许可逐源法律审查 | 批:掌舵人批 | 执行:主席备审 | 回执:许可清单+审查结论 | 回滚:下架该源
- 闸4b [钱] 定价/售卖开通 | 批:掌舵人终裁 | 执行:主席 | 回执:价格配置回读+开关状态 | 回滚:关开关price=null
- 闸4c [方向/新开层] 公共用户开放时点 | 批:掌舵人令 | 执行:主席督导 | 回执:开放回读+灰锁解除证据 | 回滚:恢复OFF_RESERVED

## 执行顺序(依赖写死)
1. 1 gw登记/入湖门(部署点头→预算→真送读回→首格可翻)
2. 2 源凭证面(逐源批钥→登记→只读验收)
3. 3 embedding恢复(等恢复→书办回读→混合盲测)
4. 4 对外面(许可审查→定价终裁→开放令)

## 诚实边界
清单为语义真数0/68保留域闸门枚举样本:本地真抓/检索/适配器证据哈希见各格,翻格均卡保留域一步,未批未执行,真数0/68未翻;清单本身不构成批准,不碰密钥/不部署/不真送gw/不对外开放
入仓建议 `executor/semantic/truenumber-reserved-checklist-evidence.md`。
