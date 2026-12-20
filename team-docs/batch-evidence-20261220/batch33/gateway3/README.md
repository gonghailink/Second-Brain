# 网关备份三：导出核心本地样机（2026-12-20）

承 batch30 盘点设计、batch31 导出规格；本件落本地可测核心，未读生产、未碰凭证值、未部署、未上传。

- `gateway_backup.py`：38 表 A–E 分级表（与 batch31 对平）；敏感列名（api_key/token/secret/password/credential/private）逐列脱敏为 REDACTED+sha256 指纹前 12 位；system_config 按键名脱敏；C/D/E 级只登记行数不导出行；未知表停报、A 级空表拒封包、较上包行数突变 >50% 停报；导出全文高熵/钥匙形态泄漏扫描命中整包作废；manifest 逐表 {级/行数/脱敏列数/sha256}+包 sha256；同日重跑幂等判定（skip/upload/conflict_stop）；keep-2 只报待删清单永不删。
- `test_gateway_backup.py`：10 项测试（分级 38、脱敏指纹、config 键脱敏、不导出级、未知表、空 A 表、突变闸、泄漏作废、幂等、keep-2）。

判定：样机过。待补：生产 sqlite_master 对表、D1 HTTP API 分页导出接线（凭证经总线注入不落文件）、gpg 封包与 R2 gw-cold/ 上传拉回验真、隔离恢复演练、06:20 handler+cron 挂载、登记《数据源总台账》+维护日志。secret 重登记与钥匙重铸为指挥官亲手件，旧包删除属掌舵人保留域。不称网关已备份。
