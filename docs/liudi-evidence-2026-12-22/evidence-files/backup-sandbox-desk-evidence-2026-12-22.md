# S5 备份沙箱台证据 2026-12-22（待指挥官验收，不自销账）

## 真功能
沙箱实例登记 + 七腿隔离推导（断网隔离/无生产挂载/临时存储/配额封顶/销毁期限已定/批准人≠操作人/残留核查已排），不信自报：自报 ready/isolated、凭证、金额字段整条拒。tmp-dir 与主机共用网络栈，宣称断网隔离整条拒（诚实口径，合成解密沙箱即此类）。状态推导：生产挂载判 containment-violation、销毁残留>0 判 residue-violation、活过销毁期限判 overdue-teardown、七腿齐判 ready-awaiting-operator。与解密沙箱脚本（合成运行）、恢复台（恢复运行）分工：本台登记隔离环境本身。台永不开/销毁沙箱、不碰真包。

## 实物（comms-methods/）
- 核心 backup-sandbox-desk-core.mjs 7,950B sha256 2fd37d73
- CLI backup-sandbox-desk.mjs 1,541B sha 272d32f6（无参出台账；--check 只校验，自报 ready 实测拒收 exit1）
- 台账 backup-sandbox-desk-2026-12-22.json 741B sha d8615898 + .md 459B，CLI 实跑生成回读对版
- 验证 verify-backup-sandbox-desk.mjs 3,805B sha 83ebf585：实跑两遍均 27 pass / 0 fail

## 现状真数
登记沙箱实例 0（真包沙箱未开；合成解密沙箱 tmp-dir 样本销毁零残留不计入登记，syntheticSampleCounted=false）；两包 pack-2026-12-19 GitHub 腿 526,741B / pack-2026-12-17 网盘腿 518,508B；指纹仍缺 14 字段；四证 0/4，recoverableProven=false，ruling=null，executed=false，productionReady=false，未部署。

## 待指挥官裁
七腿隔离口径定版、真演练沙箱规格（container/vm 断网）与首开排程唯一操作人（指纹登记齐后）、销毁期限与残留核查口径；介质三决策与购买归 James（钱只列不买）。
