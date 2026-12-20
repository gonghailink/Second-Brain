# 意义引擎剩余6类真卡入层（batch253，2026-12-20）

承 batch245 真卡 2（cn-tax/us-labor）、余 6 类待入、long-en 待裁。
掌舵人 15:42 令指挥官按最完美做主不用等裁，指挥官裁定：**long-en 纳入
semantic-legal，标 FAR 等价待核（equivalence_pending），不冒充已裁定等价。**
batch245 原闸仍拒 long-en，本层按新裁定入卡并留痕，两处口径差在此登记。

**判定：部分过/待补（新入 6 卡含 long-en，真卡累计 8/9 类；eu-trade 门墙待补；
测试 7/7，batch245 回归 6/6）。未部署未接生产总线。**

## 实拉入卡（2026-12-20 官方合法门，cards2.json）

| 类 | registry_id | 字数 | 切段 | 门 |
|---|---|---:|---:|---|
| cn-court | semantic-legal | 3,975 | 2 | 原公报门 302 WAF 重定向环，改同机构 court.gov.cn 权威发布司法解释门（两高兴奋剂解释） |
| us-housing | semantic-legal | 28,160 | 15 | HUD 官方页（page/538 重定向 tenants 页） |
| cn-health | semantic-legal | 5,517 | 3 | NHSA 规章 PDF（基本医疗保险用药管理暂行办法）pdftotext |
| us-sec | sec-edgar | 2,116 | 2 | EDGAR filing index 原文面；XBRL 归阿拉丁不双采 |
| long-cn | gov-policy-cn | 349,895 | 175 | NPC 公报 PDF 切段不整塞 |
| long-en | semantic-legal | 37,734 | 19 | acquisition.gov FAR 52.212-4 PDF；等价待核标 |

每卡：registry_id/proposed_id、三坐标（country/original_lang/kind）、原文 sha256、
摘录、索引词、切段哈希、货架指针、卡面「原文卡（非八维判定）」。
词索引检索实跑通（housing/医疗保障）。

## eu-trade 待补（不绕墙）

EUR-Lex 全门 CloudFront WAF challenge（202，x-amzn-waf-action: challenge，
正文 0 字），合法门纪律不绕墙、不冒充入卡；EU 税务海关总司页 429 已停手。
待合法门（官方 API/注册门）再入。真卡 8/9，盲测语料门仍差 eu-trade 一类，
不出分数。

## 冲突宪法闸（audit_card，测试覆盖）

registry_id 须在 batch244 注册表；claims_bawei_verdict 禁止（冒充八维判定
直接不过）；卡面须标非八维判定；long-en 须标等价待核。八维仲裁层在引擎
之上、引擎供原文不判定；同机构分工边承 batch245（SEC/EUR-Lex/gov.cn）。

## 待补

eu-trade 合法门入卡后 9/9 + 32 题复跑（拒答组污染检查）；注册表拆分
sem-* ID；FAR 等价核定（原词 vs 语义等价实测）；目录卡入台账 5356d4c6
（脑嵌入 HTTP400 阻断，备稿不冒充）；真嵌入/重排经 gw 总线；货架入仓；
生产时点属掌舵人保留。D1 只目录卡+热聚合先算预算。
