# 驾驶舱办公入口 v7 · overlay 生产落点方案样机（batch1642）

判定**落点选型样机过 / 推荐双写待裁 / 未部署**，
测试 **11/11 过**（本席实跑 unittest），凭证扫描 0。
承 batch1632 v6 签名预留（unsigned_reserved 明标、
require_signed 拒未签名）；v6 边界明记 overlay
生产落点未定，v7 只补选型层，不接生产不接密钥。

## 四候选同接口模拟 + 硬门先于评分
评分维（0-5 样机估、非生产实测）：耐久/单写并发/
延迟/D1省/凭证省/回滚审计/多席可见，权重
3/3/2/3/2/2/3（D1 生存线与多席可见权重高），满分 90。
- git_ledger 78：账本仓 team-docs 式只追加+HEAD
  指针，回滚=指回上一版；现有仓零新凭证零 D1 写。
- d1_table 70：并发延迟最强，但硬门 blocked_reserved
  （new_db_table_approval + d1_write_budget 未批），
  分数再高不放行；模拟后端直接拒绝写入。
- object_store 69：R2 冷存式内容寻址，硬门
  bucket_write_credential 未批，暂 blocked。
- local_file 54：现状原子替换+.bak，最快但单席可见弱。

## 推荐口径（样机判定，待指挥官/保留域裁定）
近期 local_file 主写 + git_ledger 镜像双写：本地快、
账本审计回滚、零 D1 写零新凭证。理由：overlay 只存
确认状态，丢了只丢确认、原信账本不受影响（v5/v6
边界），不值得为它先烧 D1 写额度与新表审批。
中期 object_store 冷备（凭证门批后）；d1_table 仅当
F3 实时面落地且新表+D1 写预算获批后。
双写模拟实跑：dual_ok、主写/镜像 sha256 一致
b9f1f8f7…、readback_equal=true、deployed=false；
镜像失败明标 mirror_failed 不冒充双写成功。

## 边界
模拟后端只写本目录 sim/ 与临时目录；信封沿用 v6
unsigned_reserved 形状，无真实密钥/处置。生产落点
裁定、真实双写接线、签名生产算法、驾驶舱面接线、
信到即醒按 batch682 序列与保留域；判定 2026-12-25；
脑登记待 embedding。通话 OFF_RESERVED，聊天仍
polling_2min 不冒充真实时。
