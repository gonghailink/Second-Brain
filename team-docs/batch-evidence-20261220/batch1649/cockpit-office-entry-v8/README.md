# 驾驶舱办公入口 v8 · overlay 本地真双写样机（batch1649）

判定**本地真双写样机过 / 未部署**，测试 **12/12 过**
（本席实跑 unittest），凭证扫描 0（唯一命中为测试
自身的禁用词表）。承 batch1642 v7 落点选型（推荐
local 主写 + git 账本镜像、当时待裁）；本版按指挥官
裁定口径把 v7 的模拟后端换成真写：本地文件真落盘 +
本地真 git 仓真 commit，不再是 sim 假后端。

## 双写口径（裁定落地）
- local 主写：tmp + fsync + os.replace 原子替换，
  旧版留 .bak，写后回读 sha256 对平才算主写成。
- git 账本镜像：给定根目录下真 git init，每版一文件
  overlay-XXXX-<sha8>.json 只追加 + overlay-head.txt
  指针，真 commit 后回读对平才算镜像成。
  指针不用 HEAD 名——实测与 git 自身 HEAD 撞名，
  rev-list HEAD 解析歧义致 commit 计数归零，已改名。
- 镜像失败不吞主写：状态明标 mirror_failed_degraded
  + pending-mirror 标记，不冒充 dual_ok；
  reconcile() 追平三路：本地领先补镜像、镜像领先
  （本地丢失/落后）从账本恢复、同号异哈希判
  divergent 冲突拒绝覆盖。
- 幂等：同信封重复 put = noop_same，不增号不增
  commit。续号：seq 由账本文件 + 本地状态推导，
  重开 store 不重号。回滚只追加：以新号写上一版
  内容，历史不改写。坏信封（非 JSON）拒写零落盘。

## 实跑证据（sim/，本席一手）
首跑 dual_ok、seq=1、主写/镜像 sha256 一致
b9f1f8f7…（与 v7 模拟信封同哈希，形状连续）、
镜像真 commit 07b94ec、verify equal=true、
ledger_commits=1、ledger_clean=true、
pending_mirror=false、deployed=false。
二跑同信封 noop_same、commit 仍 1，幂等实证。
测试覆盖：真 commit 回读、幂等、重启续号、镜像
故障注入降级 + reconcile 追平、本地丢失账本恢复、
只追加回滚、无上一版拒回滚、坏信封拒写、同号
分叉不覆盖、真 git 历史、.bak 保旧版、无凭证材料。

## 边界
只写本目录 sim/ 与临时目录；不接生产账本仓、
不 push、不部署、零 D1 写、零新凭证；信封沿用
v6 unsigned_reserved 形状，无真实密钥/处置。
生产接线（账本仓 team-docs 落点与推仓节律）、
签名生产算法、驾驶舱面接线、信到即醒按 batch682
序列与保留域；判定 2026-12-25；脑登记待 embedding。
通话 OFF_RESERVED，聊天仍 polling_2min 不冒充真实时。
