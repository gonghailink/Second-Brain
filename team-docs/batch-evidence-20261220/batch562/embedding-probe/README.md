# batch562 嵌入探针（2026-12-20 19:18 CST）

判定：**仍 DEGRADED，未恢复**。按掌舵人 16:57 令等 NVIDIA、不用 CF；本次仅 1 次 models 读 + 1 次 embeddings 调用，小流量探针。

## 实测（一手，custom.nvidia 注册连接器直探 integrate.api.nvidia.com）
- models：HTTP 200，0.626s，共 33 个模型；`nvidia/nemotron-3.5-embed-8b` 仍在目录（另有 embed-1b、embed-qa-4 等 7 个 embed 类）。
- embeddings（model=nvidia/nemotron-3.5-embed-8b，input=["probe"]）：HTTP 400，0.506s，
  `Function id '74e6ba8f-affb-4847-80e5-1d0a79d3b834': DEGRADED function cannot be invoked`
  与 16:47 定案同一 function id、同一错误——容量/健康降级未愈，非配置/钥匙/限速（400 非 401/429，目录读正常）。

## 影响面（不变）
- 脑 append/update/recall 继续阻断：四篇原文删除重写、《数据炼金方式》91b7698e 售卖全套登记、台账/生态指针、绿条、采集 4/3 轮登记、目录卡、毛姆登记，全部备稿待恢复后指挥官亲写回读，不冒充入脑。
- 不切临时模型污染 1536 维索引；不用 CF embedding（掌舵人令）。

## 下一步
- 每小时小流量复探（1 次 embeddings 即可，models 可省）；恢复判据：HTTP 200 且 dim=1536。
- 恢复后顺序：四篇原文 → 炼金 91b7698e → 台账 5356d4c6/生态 ffaeb44a 指针 → 其余备稿，逐件回读。

实物：probe.py（探针脚本，凭证走注册连接器 surrogate，值不落盘）、probe-result.json（本次实测）、test_probe.py（4/4 过，含凭证串扫描）。
