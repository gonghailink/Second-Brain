# batch631 嵌入探活 3（2026-12-20 20:08 CST）

判定：**仍 DEGRADED，未恢复**。承 batch562（19:18）、batch591（19:37）每小时小流量复探；按掌舵人 16:57 令等 NVIDIA、不用 CF、不切临时模型污染 1536 维索引。

## 实测（一手，custom.nvidia 注册连接器直探 integrate.api.nvidia.com，凭证值不落盘）
- 探活时刻：2026-12-20T20:08:06+08:00，一次 models 读 + 一次 embeddings 调用，无重试。
- models：HTTP 200，0.527s，共 33 个模型，`nvidia/nemotron-3.5-embed-8b` 仍在目录（embed 类 7 个，与 19:37 同表）。
- embeddings（input=["probe"]）：HTTP 400，0.629s，`Function id '74e6ba8f-affb-4847-80e5-1d0a79d3b834': DEGRADED function cannot be invoked`——与 16:47 定案、19:18、19:37 同一 function id、同一错误。
- 本次无挂起/超时（19:35 首探曾读超时 60s，本次 0.629s 直接回 400），非恢复信号。恢复判据不变：HTTP 200 且 dim=1536，本次未达。
- 故障时长：自 2026-12-20 09:00 CST 起约 11 小时 08 分仍未恢复；目录读正常、钥匙/配置无恙（非 401/429）。

## 影响面（不变）
- 脑 append/update/recall 继续阻断：四篇原文删除重写（6+1 线程数口径）、《数据炼金方式》91b7698e 售卖全套、台账 5356d4c6/生态 ffaeb44a 指针、绿条、采集 4/3 轮登记、目录卡、毛姆登记、ERP 融合登记，备稿待恢复后指挥官亲写回读，不冒充入脑。
- ERP 模型健康面板（batch619）embedding 黄灯口径不变：degraded_capacity。

## 下一步
- 每小时小流量复探 1 次 embeddings（models 可省）；恢复即按序：四篇原文 → 炼金 91b7698e → 台账/生态指针 → 其余备稿，逐件回读。

实物：probe.py（承 batch591 探针原样复用）、probe-result.json（本次实测）、test_probe.py（4/4 过，含凭证串扫描 0 命中）。
