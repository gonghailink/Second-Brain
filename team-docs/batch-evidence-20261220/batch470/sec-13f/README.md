# SEC 13F 持仓（batch470/sec-13f）

承 batch434 待补「13F 持仓面」销账：10 家管理人最新两季（2026-06-30 / 2026-09-30）13F 信息表真拉落架。分类阿拉丁结构化面；行不冒充八维判定。

## 实拉落架（2026-12-20，SEC EDGAR submissions + Archives 信息表 XML，无钥匙，UA 标识+限速，190.41s）

- 货架 `shelf/sec-13f-holdings.jsonl.gz` **339,947 行 / 8,753,732B**，sha256 `b91f8057…d1af2`，manifest 逐申报对账+哈希，错误 0
- 管理人 10：Berkshire / Vanguard / BlackRock / State Street / JPMorgan / Goldman / Morgan Stanley / Citadel / Renaissance / Bridgewater；同报告期取最新申报（含 13F-HR/A 修订件：State Street 2026Q2、Morgan Stanley 2026Q3、Citadel 2026Q2）
- **对账硬证据：18 份 13F-HR(/A) 信息表行数与主文档 tableEntryTotal 逐份全等、value 合计与 tableValueTotal 逐份全等**（entries_match/value_match 全 True，单测闸守）
- 锚点（2026-09-30）：BlackRock 50,911 行 / $6.792tn、State Street $3.436tn、Morgan Stanley $1.946tn、JPMorgan $1.843tn、Goldman $1.167tn、Citadel $0.900tn、Berkshire 89 行 / $304.2bn（前三 Apple $75.90bn / Amex $46.10bn / Coca-Cola $34.43bn）、Renaissance $73.4bn、Bridgewater $23.0bn
- CUSIP 查询面：Apple（037833100）2026Q3 BlackRock $385.78bn、State Street $207.31bn、Morgan Stanley $81.24bn、Berkshire $75.90bn

## 口径坑实证

- **Vanguard 两季均 13F-NT**（通知件、无信息表，持仓由其他管理人申报）：manifest 如实登记 rows=0+note，货架零行不填零、不冒充无持仓。
- value 现行口径为**美元**（2023 起规则；历史申报为千美元，回填长历史须分段标，禁直拼）。
- 13F 仅多头 13(f) 证券季末快照：不含空头、非 13(f) 资产、季内交易；申报滞后 45 天，report_date≠filing_date 逐行双标。
- 同 CUSIP 多行（otherManager/裁量分拆，如 Berkshire Ally 四行）原样保留不合并；CUSIP 聚合只在查询面，货架行与申报逐行对应（对账全等即证）。
- put/call、shares_type（SH/PRN）、投票权三面逐行保留；期权行 value 与股数禁与普通股直加解读，查询面聚合未分 put/call 须注意。

## 查询样机

`sec_13f_query.py --managers | --top BERKSHIRE | --cusip 037833100 | BERKSHIRE`，实跑通，输出带冲突标签。

## 判定

过（真拉落架+18 份申报双对账全等+NT 如实登记+查询，测试 6/6 本席实跑，凭证扫描 0）/ 待补——管理人扩至全市场（13F 申报人约数千，先算货架预算）、长历史回填（千美元/美元口径分段）、CUSIP→ticker 映射面、目录卡入台账（脑嵌入阻断）、货架入仓、观势接线、季频增量节律、生产时点属掌舵人保留。未部署未接生产总线。
