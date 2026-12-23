# 驾驶舱办公入口 v9 · 镜像追平演练样机（batch1660）

判定**镜像追平演练过 / 未部署**，测试 **10/10 过**
（本席实跑 unittest），凭证扫描 0。承 batch1649 v8
本地真双写（local 主写 + git 账本镜像，12/12）。

## 本版补的缺口
v8 镜像连续失败时 pending 只记最新一版，中间版在
账本永久缺号。v9 加待镜像队列 pending-queue.jsonl
（只追加，每版 seq+sha256+信封原文）与 catch_up()：
- 按 seq 序逐版补镜像，每版真 commit、回读对平；
- 中断续跑幂等：已入账本同号同哈希跳过，不重复
  commit；fail_after 演练中断点；
- 同号异哈希判 divergent 停跑拒绝覆盖，队列损坏
  （信封哈希不符）判 queue_corrupt 停跑；
- gaps() 缺号报告；续号越过队列最大号不重号；
- 追平后 verify equal 且队列清空才标 caught_up，
  不冒充。

## 实跑演练（sim/，本席一手）
dual_ok(seq1) → 断镜像连写 3 版 degraded 入队
(queued 1/2/3) → catch_up 中断 partial(done[2],
remaining[3,4]) → 续跑 caught_up(done[3,4]) →
再跑 noop。终 verify equal=true、ledger_versions=4、
ledger_commits=4、ledger_clean=true、gaps=[]、
deployed=false。首版哈希 b9f1f8f7… 与 v7/v8 同，
形状连续。
测试覆盖：断镜像全版入队、有序追平无缺号、中断
续跑不重复 commit、已平 noop、分叉拒绝、队列
损坏、续号越队列、本地丢失账本恢复（v8 能力
回归）、全套演练、无凭证材料。

## 边界
只写本目录 sim/ 与临时目录；不接生产账本仓、
不 push、不部署、零 D1 写、零新凭证；信封沿用
unsigned_reserved 形状。生产接线（账本仓落点与
推仓节律）、签名、驾驶舱面、信到即醒按 batch682
序列与保留域；判定 2026-12-25；脑登记待 embedding。
通话 OFF_RESERVED，聊天仍 polling_2min 不冒充真实时。
