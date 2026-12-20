# batch591 嵌入探活 2（2026-12-20 19:35–19:37 CST）

判定：**仍 DEGRADED，未恢复**。承 batch562（19:18）每小时小流量复探；按掌舵人 16:57 令等 NVIDIA、不用 CF、不切临时模型污染 1536 维索引。

## 实测（一手，custom.nvidia 注册连接器直探 integrate.api.nvidia.com，凭证值不落盘）
- 第 1 次（19:35 起）：embeddings 调用读超时 60s 无响应（TimeoutError），脚本当时未捕获异常、无结果文件——如实记，不冒充。
- 第 2 次（19:37:12，脚本补异常捕获、超时 45s 后复探一次）：
  - models：HTTP 200，0.412s，共 33 个模型，`nvidia/nemotron-3.5-embed-8b` 仍在目录（embed 类 7 个）。
  - embeddings（input=["probe"]）：HTTP 400，0.457s，`Function id '74e6ba8f-affb-4847-80e5-1d0a79d3b834': DEGRADED function cannot be invoked`——与 16:47 定案、19:18 batch562 同一 function id、同一错误。
- 两次合看：目录读正常、钥匙/配置无恙（非 401/429）；embed 函数仍降级，偶发挂起后回 400，非恢复信号。恢复判据不变：HTTP 200 且 dim=1536，本次未达。

## 影响面（不变）
- 脑 append/update/recall 继续阻断：四篇原文删除重写、《数据炼金方式》91b7698e 售卖全套、台账 5356d4c6/生态 ffaeb44a 指针、绿条、采集 4/3 轮登记、目录卡、毛姆登记，备稿待恢复后指挥官亲写回读，不冒充入脑。

## 下一步
- 每小时小流量复探 1 次 embeddings（models 可省）；恢复即按序：四篇原文 → 炼金 91b7698e → 台账/生态指针 → 其余备稿，逐件回读。

实物：probe.py 2,204B（承 batch562 探针 + 异常捕获）、probe-result.json 745B（第 2 次实测）、test_probe.py 557B（4/4 过，含凭证串扫描 0 命中）。
