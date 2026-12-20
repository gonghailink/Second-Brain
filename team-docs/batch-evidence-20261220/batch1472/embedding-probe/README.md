# batch1472 embedding 探活（2026-12-20 23:43 CST）

判定：**仍 DEGRADED，未恢复**。承 batch687（20:34）每小时小流量复探；按掌舵人 16:57 令等 NVIDIA、不用 CF embedding、不切临时模型污染 1536 维索引。只探不写脑。

## 实测（一手，经 gw 总线 /v1，凭证值不落盘）
- 探活时刻：2026-12-20T23:43:30+08:00，一次 models 读 + 一次 embeddings 调用，无重试。
- models：HTTP 200，0.915s，gw 目录 2 个模型（embed 类 0 个，目录口径与 NVIDIA 直连 33 个不同，不冒充对平）。
- embeddings（model=`nvidia/nemotron-3.5-embed-8b`，input=["probe"]）：HTTP 400，0.936s，`Function id '74e6ba8f-affb-4847-80e5-1d0a79d3b834': DEGRADED function cannot be invoked`——与 16:47 定案及 19:18/19:37/20:08/20:34 各探同一 function id、同一错误。
- 恢复判据 HTTP 200 且 dim=1536，本次未达。故障自 2026-12-20 09:00 CST 起约 14 小时 43 分仍未恢复；非 401/429，钥匙/配置无恙。

## 影响面（不变）
- 脑 append/update/recall 继续阻断：工作模式四篇原文、数据炼金、台账/生态指针、Skill 导航登记、毛姆登记等备稿待恢复后指挥官亲写回读，不冒充入脑。书办 152 闭合 0。

## 下一步
- 每小时小流量复探 1 次 embeddings；恢复即按序亲写回读备稿。

实物：probe.py 2,416B、probe-result.json 483B、test_probe.py（4/4 过，凭证扫描 0 命中）。
